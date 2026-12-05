/**
 * Cliente de recomendaciones con Gemini.
 *
 * Es el único archivo del backend que conoce el SDK de Google. El resto del
 * módulo depende de la interfaz `RecommendationClient`, lo que permite testear
 * la lógica de negocio con un doble que no hace llamadas de red.
 *
 * Decisiones:
 *   - El cliente se construye dentro de `recommend()` y no al importar el
 *     módulo: si falta la API key, la aplicación debe arrancar igual y fallar
 *     solo cuando alguien pida una recomendación (503), no al iniciar.
 *   - La respuesta se pide como JSON con `responseSchema`, y el enum de tipos
 *     de rutina se arma por petición para que el modelo no pueda inventar uno
 *     que no exista en la base.
 */
import { GoogleGenAI, Type } from "@google/genai";
import joi from "joi";
import envs from "../../../../config/environment-vars";
import { AppError } from "../../../../middlewares/error.middleware";

/** Contexto que se le entrega al modelo para personalizar la recomendación. */
export interface RecommendationContext {
    /** Nombre del área del trabajador, o `null` si es administrador. */
    areaName: string | null;
    /** Minutos de los que dispone el trabajador para la pausa. */
    availableMinutes: number;
    /** Pausas completadas en los últimos 7 días. */
    completedLast7Days: number;
    /** Pausas completadas en total. */
    totalCompleted: number;
    /** Nombres de los tipos de rutina activos: el modelo debe elegir uno de estos. */
    availableRoutineTypes: string[];
}

/** Recomendación ya validada y lista para responder al cliente. */
export interface Recommendation {
    routineType: string;
    durationMinutes: number;
    reason: string;
}

/** Puerto de salida del módulo: lo que el servicio necesita de cualquier proveedor de IA. */
export interface RecommendationClient {
    recommend(context: RecommendationContext): Promise<Recommendation>;
}

/**
 * Instrucción de sistema: fija el rol, el tono y las restricciones del modelo.
 * Se mantiene en español porque el usuario final del sistema es hispanohablante
 * y la justificación se muestra tal cual en la interfaz.
 */
const SYSTEM_INSTRUCTION = `Eres un asistente de bienestar laboral especializado en pausas activas.
Tu tarea es recomendar UNA pausa activa concreta para un trabajador de oficina.
Reglas:
- Elige el tipo de rutina EXACTAMENTE de la lista de tipos disponibles que recibes.
- Ajusta la duración a los minutos disponibles del trabajador (entre 3 y 30).
- Si el trabajador completó pocas pausas en los últimos días, prioriza rutinas de baja exigencia física.
- La justificación debe ser breve (máximo dos oraciones), cercana y en español neutro.
- No inventes datos clínicos ni des consejos médicos.`;

/** Valida la forma de la respuesta del modelo antes de devolverla al servicio. */
const recommendationSchema = joi.object({
    routineType: joi.string().required(),
    durationMinutes: joi.number().integer().min(1).max(60).required(),
    reason: joi.string().min(1).max(500).required(),
});

/**
 * Arma el esquema de respuesta que se le exige al modelo.
 * El `enum` de `routineType` se construye con los tipos reales de la base: si
 * el catálogo está vacío, se degrada a texto libre para no enviar un enum vacío.
 */
function buildResponseSchema(routineTypes: string[]) {
    const routineTypeProperty =
        routineTypes.length > 0
            ? { type: Type.STRING, enum: routineTypes }
            : { type: Type.STRING };

    return {
        type: Type.OBJECT,
        properties: {
            routineType: routineTypeProperty,
            durationMinutes: { type: Type.INTEGER, minimum: 1, maximum: 60 },
            reason: { type: Type.STRING },
        },
        required: ["routineType", "durationMinutes", "reason"],
        propertyOrdering: ["routineType", "durationMinutes", "reason"],
    };
}

/** Construye el mensaje de usuario con el contexto del trabajador en JSON. */
function buildPrompt(context: RecommendationContext): string {
    return `Contexto del trabajador:
${JSON.stringify(
    {
        area: context.areaName,
        minutosDisponibles: context.availableMinutes,
        pausasCompletadasUltimos7Dias: context.completedLast7Days,
        pausasCompletadasTotales: context.totalCompleted,
        tiposDeRutinaDisponibles: context.availableRoutineTypes,
    },
    null,
    2
)}

Devuelve la recomendación con el JSON solicitado.`;
}

/**
 * Parsea y valida el texto que devolvió el modelo.
 * Un modelo puede responder texto vacío o JSON malformado aunque se le pida
 * `application/json`; en ese caso se responde 502 y no se propaga basura.
 */
function parseRecommendation(raw: string | undefined, routineTypes: string[]): Recommendation {
    if (!raw) {
        throw new AppError(502, "AI_INVALID_RESPONSE", "El proveedor de IA devolvió una respuesta vacía");
    }

    let parsed: unknown;
    try {
        parsed = JSON.parse(raw);
    } catch {
        throw new AppError(502, "AI_INVALID_RESPONSE", "El proveedor de IA devolvió una respuesta ilegible");
    }

    const { error, value } = recommendationSchema.validate(parsed);
    if (error) {
        throw new AppError(502, "AI_INVALID_RESPONSE", "El proveedor de IA devolvió una recomendación incompleta");
    }

    // Refuerzo: aunque el esquema del modelo ya restringe el enum, se comprueba
    // que el tipo elegido exista para no guardar ni mostrar un nombre inventado.
    if (routineTypes.length > 0 && !routineTypes.includes(value.routineType)) {
        throw new AppError(502, "AI_INVALID_RESPONSE", "El proveedor de IA eligió un tipo de rutina inexistente");
    }

    return {
        routineType: value.routineType,
        durationMinutes: value.durationMinutes,
        reason: value.reason,
    };
}

/** Implementación real contra la API de Gemini. */
export class GeminiRecommendationClient implements RecommendationClient {
    async recommend(context: RecommendationContext): Promise<Recommendation> {
        const apiKey = envs.GEMINI_API_KEY;
        if (!apiKey) {
            throw new AppError(
                503,
                "AI_NOT_CONFIGURED",
                "El servicio de IA no está configurado. Falta la variable GEMINI_API_KEY."
            );
        }

        const ai = new GoogleGenAI({ apiKey });

        let raw: string | undefined;
        try {
            const response = await ai.models.generateContent({
                model: envs.GEMINI_MODEL,
                contents: buildPrompt(context),
                config: {
                    systemInstruction: SYSTEM_INSTRUCTION,
                    responseMimeType: "application/json",
                    responseSchema: buildResponseSchema(context.availableRoutineTypes),
                    temperature: 0.4,
                },
            });
            raw = response.text;
        } catch (error) {
            // Se registra el detalle para diagnóstico, pero al cliente no se le
            // expone el error del proveedor (puede contener datos de la cuenta).
            console.error("[ai] error al consultar Gemini", error);
            throw new AppError(502, "AI_PROVIDER_ERROR", "El proveedor de IA no respondió correctamente");
        }

        return parseRecommendation(raw, context.availableRoutineTypes);
    }
}
