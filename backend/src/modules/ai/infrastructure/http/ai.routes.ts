/**
 * Rutas del módulo de IA.
 *
 * El permiso `ai:recommend` lo tienen tanto el Administrador como el
 * Trabajador: la recomendación es una función del usuario final, no de gestión.
 */
import { Router } from "express";
import { AreaRepository } from "../../../areas/infrastructure/persistence/area.repository";
import { PausaRepository } from "../../../pausas/infrastructure/persistence/pausa.repository";
import { RoutineTypeRepository } from "../../../routine-types/infrastructure/persistence/routine-type.repository";
import { RecommendationService, RecommendationCache } from "../../application/recommendation.service";
import { GeminiRecommendationClient } from "../external/gemini.client";
import { AiController } from "./ai.controller";
import { authenticateToken } from "../../../../middlewares/auth.middleware";
import { requirePermission } from "../../../../middlewares/rbac.middleware";
import { PERMISSIONS } from "../../../../config/permissions";
import { cacheGet, cacheSet } from "../../../../config/redis";

const router = Router();

/** Caché de recomendaciones sobre Redis (si Redis no está, degrada a sin caché). */
const recommendationCache: RecommendationCache = { get: cacheGet, set: cacheSet };

const recommendationService = new RecommendationService(
    new GeminiRecommendationClient(),
    new PausaRepository(),
    new RoutineTypeRepository(),
    new AreaRepository(),
    recommendationCache
);
const aiController = new AiController(recommendationService);

router.post("/recommendation", authenticateToken, requirePermission(PERMISSIONS.ai.recommend), (req, res) =>
    aiController.recommend(req, res)
);

export default router;
