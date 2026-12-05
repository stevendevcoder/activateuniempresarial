/**
 * Pruebas E2E del endpoint de recomendaciones con IA.
 *
 * Verifican el contrato HTTP (autenticación, autorización y validación de
 * entrada) contra la API real que levanta `globalSetup`. El camino con Gemini
 * queda cubierto por `ai.service.spec.ts` con un doble, para no depender de un
 * proveedor externo ni de una API key en el pipeline.
 */
import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";

const BASE = "http://localhost:3999";

let adminToken = "";

describe("EP17 — Recomendaciones con IA", () => {
    beforeAll(async () => {
        const res = await request(BASE)
            .post("/api/login")
            .send({ email: "admin@pausas.com", password: "admin123" });
        adminToken = res.body.token;
    });

    it("sin token responde 401", async () => {
        const res = await request(BASE).post("/api/ai/recommendation").send({});
        expect(res.status).toBe(401);
    });

    it("con token inválido responde 403", async () => {
        const res = await request(BASE)
            .post("/api/ai/recommendation")
            .set("Authorization", "Bearer esto-no-es-un-jwt")
            .send({});
        expect(res.status).toBe(403);
    });

    it("rechaza availableMinutes fuera de rango con 400", async () => {
        const res = await request(BASE)
            .post("/api/ai/recommendation")
            .set("Authorization", `Bearer ${adminToken}`)
            .send({ availableMinutes: 999 });
        expect(res.status).toBe(400);
        expect(res.body.code).toBe("DATOS_INVALIDOS");
    });
    it("sin GEMINI_API_KEY responde 503 con código AI_NOT_CONFIGURED", async () => {
        const res = await request(BASE)
            .post("/api/ai/recommendation")
            .set("Authorization", `Bearer ${adminToken}`)
            .send({ availableMinutes: 10 });
        expect(res.status).toBe(503);
        expect(res.body.code).toBe("AI_NOT_CONFIGURED");
    });
});
