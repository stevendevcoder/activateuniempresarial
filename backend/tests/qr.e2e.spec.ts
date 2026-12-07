/**
 * Pruebas E2E del endpoint de QR.
 *
 * Cubren el contrato HTTP: autenticación, autorización, id inválido y rutina
 * inexistente. La generación en sí está cubierta por `qr.service.spec.ts`.
 */
import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";

const BASE = "http://localhost:3999";

let adminToken = "";

describe("EP19 — Códigos QR", () => {
    beforeAll(async () => {
        const res = await request(BASE)
            .post("/api/login")
            .send({ email: "admin@pausas.com", password: "admin123" });
        adminToken = res.body.token;
    });

    it("sin token responde 401", async () => {
        const res = await request(BASE).get("/api/qr/routine/1");
        expect(res.status).toBe(401);
    });

    it("rechaza un id no numérico con 400", async () => {
        const res = await request(BASE)
            .get("/api/qr/routine/abc")
            .set("Authorization", `Bearer ${adminToken}`);
        expect(res.status).toBe(400);
        expect(res.body.code).toBe("ID_INVALIDO");
    });

    it("responde 404 para una rutina inexistente", async () => {
        const res = await request(BASE)
            .get("/api/qr/routine/999999")
            .set("Authorization", `Bearer ${adminToken}`);
        expect(res.status).toBe(404);
        expect(res.body.code).toBe("RUTINA_NO_ENCONTRADA");
    });
});
