/**
 * Servicio de recomendaciones de pausas con IA.
 *
 * El servicio NO habla con Gemini: recolecta el contexto real del trabajador
 * (área, historial de pausas, catálogo de rutinas activas) y delega en un
 * `RecommendationClient`. Esa separación permite testear la orquestación con un
 * doble que responde al instante y sin red.
 */
import { AreaRepository } from "../../areas/infrastructure/persistence/area.repository";
import { PausaRepository } from "../../pausas/infrastructure/persistence/pausa.repository";
import { RoutineTypeRepository } from "../../routine-types/infrastructure/persistence/routine-type.repository";
import { AppError } from "../../../middlewares/error.middleware";
import type { AuthUserPayload } from "../../../types/auth";
import type { Recommendation, RecommendationClient } from "../infrastructure/external/gemini.client";

/** Minutos que se asumen cuando el cliente no los envía. */
export const DEFAULT_AVAILABLE_MINUTES = 10;
/** Límites aceptados para los minutos disponibles. */
export const MIN_AVAILABLE_MINUTES = 3;
export const MAX_AVAILABLE_MINUTES = 30;

/** Recomendación enriquecida con el origen, para que el cliente sepa de dónde salió. */
export interface RecommendationResult extends Recommendation {
    source: "gemini";
    /** `true` si se sirvió desde Redis en lugar de llamar al modelo. */
    cached: boolean;
    /** Contexto usado, útil para mostrar "por qué" en la interfaz y en la defensa. */
    context: {
        areaName: string | null;
        availableMinutes: number;
        completedLast7Days: number;
        totalCompleted: number;
    };
}

/**
 * Puerto de caché. La implementación real vive en `config/redis.ts`; en los
 * tests se inyecta un doble en memoria. Opcional: sin caché todo sigue igual.
 */
export interface RecommendationCache {
    get(key: string): Promise<string | null>;
    set(key: string, value: string, ttlSeconds: number): Promise<void>;
}

/** Tiempo de vida de una recomendación cacheada, en segundos. */
export const RECOMMENDATION_CACHE_TTL = 300;

export class RecommendationService {
    constructor(
        private readonly client: RecommendationClient,
        private readonly pausas: PausaRepository,
        private readonly routineTypes: RoutineTypeRepository,
        private readonly areas: AreaRepository,
        private readonly cache?: RecommendationCache
    ) {}

    /**
     * Genera una recomendación para el usuario autenticado.
     * @param user - Claims del JWT: de ahí salen el id y el área.
     * @param availableMinutes - Minutos que el trabajador tiene para la pausa.
     */
    async recommend(user: AuthUserPayload, availableMinutes: number = DEFAULT_AVAILABLE_MINUTES): Promise<RecommendationResult> {
        const minutes = this.clampMinutes(availableMinutes);
        const cacheKey = `ai:recommendation:${user.id}:${minutes}`;

        // Un acierto de caché evita la llamada al modelo (cuota y latencia).
        const cached = await this.cache?.get(cacheKey);
        if (cached) {
            try {
                return { ...(JSON.parse(cached) as RecommendationResult), cached: true };
            } catch {
                // Dato corrupto: se ignora y se regenera.
            }
        }

        // Solo se ofrecen rutinas activas: recomendar una inactiva sería un
        // enlace roto en la interfaz.
        const types = (await this.routineTypes.findAll()).filter((type) => type.status === 1);
        if (types.length === 0) {
            throw new AppError(
                409,
                "SIN_TIPOS_DE_RUTINA",
                "No hay tipos de rutina activos para recomendar"
            );
        }

        const [stats, completedLast7Days, area] = await Promise.all([
            this.pausas.userStats(user.id),
            this.pausas.completedInLastDays(user.id, 7),
            user.idArea ? this.areas.findById(user.idArea) : Promise.resolve(null),
        ]);

        const areaName = area?.name ?? null;

        const recommendation = await this.client.recommend({
            areaName,
            availableMinutes: minutes,
            completedLast7Days,
            totalCompleted: stats.completadas,
            availableRoutineTypes: types.map((type) => type.name),
        });

        const result: RecommendationResult = {
            ...recommendation,
            source: "gemini",
            cached: false,
            context: {
                areaName,
                availableMinutes: minutes,
                completedLast7Days,
                totalCompleted: stats.completadas,
            },
        };

        await this.cache?.set(cacheKey, JSON.stringify(result), RECOMMENDATION_CACHE_TTL);
        return result;
    }

    /** Normaliza los minutos al rango soportado para que el modelo no reciba valores absurdos. */
    private clampMinutes(value: number): number {
        if (!Number.isFinite(value)) {
            return DEFAULT_AVAILABLE_MINUTES;
        }
        return Math.min(MAX_AVAILABLE_MINUTES, Math.max(MIN_AVAILABLE_MINUTES, Math.round(value)));
    }
}
