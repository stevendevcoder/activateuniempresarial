/**
 * Ejecuta la colección de Postman con Newman dentro de la suite.
 *
 * Ventaja de correrla acá en lugar de un job aparte: reutiliza el servidor y la
 * base que levanta `globalSetup`, así no hay que duplicar migraciones ni esperas.
 * La colección es la fuente de verdad de las pruebas de API y también se puede
 * importar en Postman para correrlas a mano.
 */
import { describe, it, expect } from "vitest";
import newman, { type NewmanSummary } from "newman";

/** Ruta relativa al cwd del proyecto (backend/), válida para ESM. */
const COLLECTION = "tests/postman/pausas-activas.postman_collection.json";

function runCollection() {
    return new Promise<NewmanSummary>((resolve, reject) => {
        newman.run({ collection: COLLECTION, reporters: [] }, (err, summary) => {
            if (err) reject(err);
            else resolve(summary);
        });
    });
}

describe("API con Postman/Newman", () => {
    it("la colección pasa completa", async () => {
        const summary = await runCollection();

        const failures = (summary.run.failures ?? []).map(
            (f) => `${f.source?.name ?? "?"} → ${f.error?.test ?? f.error?.message ?? "falló"}`
        );
        expect(failures).toEqual([]);

        // Guarda mínima: si la colección quedara vacía, "sin fallas" no probaría nada.
        expect(summary.run.stats?.requests?.total ?? 0).toBeGreaterThanOrEqual(13);
    }, 120000);
});
