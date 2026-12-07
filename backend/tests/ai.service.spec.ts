/**
 * Pruebas unitarias del servicio de recomendaciones.
 *
 * No tocan la base ni la red: se inyectan dobles de los repositorios y del
 * cliente de IA. Así se verifica la orquestación (qué contexto se arma, cómo se
 * filtran los tipos inactivos y cómo se normalizan los minutos) sin depender de
 * Gemini ni de Postgres.
 */
import { describe, it, expect } from "vitest";
import {
    RecommendationService,
    RecommendationCache,
    DEFAULT_AVAILABLE_MINUTES,
    MAX_AVAILABLE_MINUTES,
    MIN_AVAILABLE_MINUTES,
} from "../src/modules/ai/application/recommendation.service";
import type {
    RecommendationClient,
    RecommendationContext,
} from "../src/modules/ai/infrastructure/external/gemini.client";
import type { PausaRepository } from "../src/modules/pausas/infrastructure/persistence/pausa.repository";
import type { RoutineTypeRepository } from "../src/modules/routine-types/infrastructure/persistence/routine-type.repository";
import type { AreaRepository } from "../src/modules/areas/infrastructure/persistence/area.repository";
import type { AuthUserPayload } from "../src/types/auth";

/** Usuario de prueba con área asignada. */
const user: AuthUserPayload = {
    id: 42,
    email: "worker@test.com",
    id_role: 2,
    idArea: 7,
    role: "Trabajador",
    permissions: ["ai:recommend"],
};

/** Captura el contexto que el servicio le pasa al cliente de IA. */
function fakeClient(captured: RecommendationContext[]): RecommendationClient {
    return {
        async recommend(context: RecommendationContext) {
            captured.push(context);
            return {
                routineType: context.availableRoutineTypes[0],
                durationMinutes: context.availableMinutes,
                reason: "Recomendación de prueba",
            };
        },
    };
}

/** Repositorio de pausas con historial fijo. */
const pausasStub = {
    userStats: async () => ({ programadas: 10, completadas: 7, aplazadas: 2, canceladas: 1 }),
    completedInLastDays: async () => 3,
} as unknown as PausaRepository;

/** Catálogo con un tipo activo y uno inactivo: el inactivo no debe ofrecerse. */
const routineTypesStub = {
    findAll: async () => [
        { id: 1, name: "Estiramiento", description: "", icon: "", color: "", status: 1 },
        { id: 2, name: "Cognitiva", description: "", icon: "", color: "", status: 0 },
    ],
} as unknown as RoutineTypeRepository;

/** Área del usuario. */
const areasStub = {
    findById: async (id: number) => ({
        id,
        name: "Tecnología",
        description: "",
        idResponsible: null,
        responsibleName: null,
        status: 1,
        workerCount: 4,
    }),
} as unknown as AreaRepository;

function buildService(captured: RecommendationContext[], cache?: RecommendationCache) {
    return new RecommendationService(fakeClient(captured), pausasStub, routineTypesStub, areasStub, cache);
}

/** Caché en memoria que imita el contrato de Redis (get/set con TTL ignorado). */
function memoryCache(): RecommendationCache & { store: Map<string, string> } {
    const store = new Map<string, string>();
    return {
        store,
        get: async (key: string) => store.get(key) ?? null,
        set: async (key: string, value: string) => {
            store.set(key, value);
        },
    };
}

describe("RecommendationService", () => {
    it("arma el contexto con área, historial y solo rutinas activas", async () => {
        const captured: RecommendationContext[] = [];
        const result = await buildService(captured).recommend(user, 8);

        expect(captured).toHaveLength(1);
        expect(captured[0]).toEqual({
            areaName: "Tecnología",
            availableMinutes: 8,
            completedLast7Days: 3,
            totalCompleted: 7,
            availableRoutineTypes: ["Estiramiento"],
        });
        expect(result.source).toBe("gemini");
        expect(result.routineType).toBe("Estiramiento");
        expect(result.context.areaName).toBe("Tecnología");
    });

    it("usa 10 minutos cuando no se especifican", async () => {
        const captured: RecommendationContext[] = [];
        await buildService(captured).recommend(user);
        expect(captured[0].availableMinutes).toBe(DEFAULT_AVAILABLE_MINUTES);
    });

    it("normaliza los minutos al rango soportado", async () => {
        const captured: RecommendationContext[] = [];
        const service = buildService(captured);

        await service.recommend(user, 999);
        expect(captured[0].availableMinutes).toBe(MAX_AVAILABLE_MINUTES);

        await service.recommend(user, 1);
        expect(captured[1].availableMinutes).toBe(MIN_AVAILABLE_MINUTES);
    });

    it("no consulta el área cuando el usuario no tiene una asignada", async () => {
        const captured: RecommendationContext[] = [];
        await buildService(captured).recommend({ ...user, idArea: null }, 5);
        expect(captured[0].areaName).toBeNull();
    });

    it("falla con 409 si no hay tipos de rutina activos", async () => {
        const emptyTypes = {
            findAll: async () => [
                { id: 2, name: "Cognitiva", description: "", icon: "", color: "", status: 0 },
            ],
        } as unknown as RoutineTypeRepository;

        const service = new RecommendationService(fakeClient([]), pausasStub, emptyTypes, areasStub);
        await expect(service.recommend(user, 5)).rejects.toMatchObject({
            statusCode: 409,
            code: "SIN_TIPOS_DE_RUTINA",
        });
    });

    it("reutiliza la recomendación cacheada sin volver a llamar al modelo", async () => {
        const captured: RecommendationContext[] = [];
        const cache = memoryCache();
        const service = buildService(captured, cache);

        const first = await service.recommend(user, 8);
        const second = await service.recommend(user, 8);

        // El modelo se consultó una sola vez: la segunda salió de la caché.
        expect(captured).toHaveLength(1);
        expect(first.cached).toBe(false);
        expect(second.cached).toBe(true);
        expect(second.routineType).toBe(first.routineType);
        expect(cache.store.size).toBe(1);
    });

    it("no comparte caché entre duraciones distintas", async () => {
        const captured: RecommendationContext[] = [];
        const service = buildService(captured, memoryCache());

        await service.recommend(user, 5);
        await service.recommend(user, 10);

        expect(captured).toHaveLength(2);
        expect(captured[0].availableMinutes).toBe(5);
        expect(captured[1].availableMinutes).toBe(10);
    });
});
