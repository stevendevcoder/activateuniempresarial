/**
 * Pruebas E2E del canje de tokens de Firebase.
 *
 * Solo cubren los casos deterministas sin red: falta el token (400) y falta la
 * configuración del proyecto (503). La verificación criptográfica real la cubre
 * el frontend en uso, y la política de usuarios `firebase-login.spec.ts`.
 */
import { describe, it, expect } from "vitest";
import request from "supertest";

const BASE = "http://localhost:3999";

describe("Login con Firebase", () => {
    it("sin idToken responde 400", async () => {
        const res = await request(BASE).post("/api/login/firebase").send({});
        expect(res.status).toBe(400);
    });

    it("sin FIREBASE_PROJECT_ID configurado responde 503", async () => {
        const res = await request(BASE)
            .post("/api/login/firebase")
            .send({ idToken: "token-de-prueba" });
        expect(res.status).toBe(503);
        expect(res.body.code).toBe("FIREBASE_NOT_CONFIGURED");
    });
});
