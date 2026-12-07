/**
 * Arranque y cierre del entorno de pruebas E2E.
 *
 * Los tests de `tests/e2e.spec.ts` hablan HTTP contra `http://localhost:3999`,
 * igual que lo haría un cliente real. Eso exige que, antes de correrlos, existan
 * la base migrada, los datos mínimos (roles, permisos, áreas, configuración y el
 * usuario administrador) y el servidor escuchando.
 *
 * Antes esto se resolvía a mano: `npm run dev` en una terminal y la base ya
 * sembrada. En CI no había nada escuchando y los 63 tests fallaban con
 * `ECONNREFUSED`. Este `globalSetup` reproduce ese arranque de forma automática
 * para que la suite sea autónoma en local y en el pipeline.
 *
 * Orden obligatorio (el mismo de `src/index.ts`):
 *   1. Migraciones (el esquema lo controla la CLI, no la app).
 *   2. Conexión de la app + `bootstrapData()` idempotente (siembra el admin).
 *   3. Servidor HTTP en el puerto que esperan los tests.
 */
import { execSync } from "node:child_process";
import type { Server } from "node:http";
import { Client } from "pg";

/** Puerto fijo: `tests/e2e.spec.ts` tiene `http://localhost:3999` hardcodeado. */
const TEST_PORT = 3999;

export default async function setup(): Promise<() => Promise<void>> {
    // El scheduler emite pausas cada minuto y alteraría los datos que los tests
    // están verificando. Se apaga solo en la suite, no en la aplicación real.
    process.env.SCHEDULER_ENABLED = "false";

    // La suite no debe llamar a un proveedor externo real: se fuerza el camino
    // "no configurado" para que el 503 del endpoint sea determinista y no
    // dependa de si la máquina tiene una GEMINI_API_KEY en el entorno.
    process.env.GEMINI_API_KEY = "";

    // Igual con Firebase: sin project id el canje responde 503 sin tocar la red.
    process.env.FIREBASE_PROJECT_ID = "";

    // El esquema lo aplican las migraciones; la app arranca con `synchronize: false`.
    // Pero TypeORM necesita el esquema ANTES de crear su propia tabla `migrations`
    // dentro de él, y las migraciones son justamente las que lo crean. Ese círculo
    // se rompe creando el esquema vacío acá, igual que hace `db/01_schema.sql`.
    const client = new Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();
    await client.query("CREATE SCHEMA IF NOT EXISTS users");
    await client.end();

    // Se ejecuta el mismo script documentado en `package.json` para no duplicar la
    // configuración del DataSource de la CLI.
    execSync("npm run migration:run", {
        stdio: "inherit",
        env: process.env,
    });

    // Import dinámico: `environment-vars.ts` valida `process.env` al importarse,
    // así que cualquier variable por defecto debe quedar fijada antes.
    const { default: app } = await import("../src/app");
    const { connectDB, AppDataSource } = await import("../src/config/data-base");
    const { bootstrapData } = await import("../src/config/bootstrap");

    await connectDB();
    await bootstrapData();

    const server: Server = app.listen(TEST_PORT);
    await new Promise<void>((resolve, reject) => {
        server.once("listening", resolve);
        server.once("error", reject);
    });

    // Cierre ordenado: primero se deja de aceptar conexiones, después se
    // destruye el pool. Sin esto vitest queda colgado esperando el handle.
    return async () => {
        await new Promise<void>((resolve) => server.close(() => resolve()));
        await AppDataSource.destroy();
    };
}
