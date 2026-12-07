/**
 * Pruebas unitarias del servicio de QR.
 *
 * Se usa un repositorio de rutinas falso: no hace falta base para verificar el
 * contrato (enlace generado, imagen PNG y 404 cuando la rutina no existe).
 */
import { describe, it, expect } from "vitest";
import { QrService } from "../src/modules/qr/application/qr.service";
import type { RoutineRepository } from "../src/modules/routines/infrastructure/persistence/routine.repository";

const FRONTEND = "https://pausas.test";

/** Repositorio que responde según el id pedido. */
function routinesStub(existingIds: number[]): RoutineRepository {
    return {
        findById: async (id: number) => (existingIds.includes(id) ? { id } : null),
    } as unknown as RoutineRepository;
}

describe("QrService", () => {
    it("genera un enlace al frontend y una imagen PNG", async () => {
        const service = new QrService(routinesStub([5]), FRONTEND);
        const result = await service.routineQr(5);

        expect(result.text).toBe(`${FRONTEND}/app/rutinas/5`);
        expect(result.dataUrl.startsWith("data:image/png;base64,")).toBe(true);
    });

    it("no duplica la barra cuando la URL base termina en /", async () => {
        const service = new QrService(routinesStub([7]), `${FRONTEND}/`);
        const result = await service.routineQr(7);

        expect(result.text).toBe(`${FRONTEND}/app/rutinas/7`);
    });

    it("responde 404 si la rutina no existe", async () => {
        const service = new QrService(routinesStub([]), FRONTEND);

        await expect(service.routineQr(99)).rejects.toMatchObject({
            statusCode: 404,
            code: "RUTINA_NO_ENCONTRADA",
        });
    });
});
