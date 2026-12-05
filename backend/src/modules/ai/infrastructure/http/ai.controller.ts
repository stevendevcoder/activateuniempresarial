/**
 * Controlador HTTP del módulo de IA.
 *
 * No contiene lógica de negocio: valida la entrada, delega en el servicio y
 * responde. Los errores se lanzan como `AppError` y los traduce el manejador
 * global de Express 5, que sí propaga las promesas rechazadas.
 */
import { Response } from "express";
import joi from "joi";
import {
    DEFAULT_AVAILABLE_MINUTES,
    MAX_AVAILABLE_MINUTES,
    MIN_AVAILABLE_MINUTES,
    RecommendationService,
} from "../../application/recommendation.service";
import { AppError } from "../../../../middlewares/error.middleware";
import type { AuthenticatedRequest } from "../../../../types/auth";

/**
 * Cuerpo aceptado. `availableMinutes` es opcional; si viene, debe ser un entero
 * dentro del rango soportado. Cualquier otra clave se ignora.
 */
const bodySchema = joi
    .object({
        availableMinutes: joi
            .number()
            .integer()
            .min(MIN_AVAILABLE_MINUTES)
            .max(MAX_AVAILABLE_MINUTES)
            .default(DEFAULT_AVAILABLE_MINUTES),
    })
    .unknown(true);

export class AiController {
    constructor(private readonly recommendationService: RecommendationService) {}

    /** POST /api/ai/recommendation */
    async recommend(req: AuthenticatedRequest, res: Response): Promise<void> {
        const user = req.user;
        if (!user) {
            // Defensivo: `authenticateToken` ya garantiza el usuario.
            throw new AppError(401, "NO_AUTENTICADO", "Se requiere autenticación");
        }

        const { error, value } = bodySchema.validate(req.body ?? {});
        if (error) {
            throw new AppError(400, "DATOS_INVALIDOS", error.message);
        }

        const result = await this.recommendationService.recommend(user, value.availableMinutes);
        res.status(200).json(result);
    }
}
