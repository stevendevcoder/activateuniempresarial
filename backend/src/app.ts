/**
 * Monta la aplicación Express: middlewares globales, tabla de rutas y
 * manejadores de error. Este archivo es el "mapa" de la API: cualquier
 * pregunta sobre qué endpoint existe y con qué permiso se responde aquí.
 *
 * El orden de montaje es significativo:
 *
 *   1. Middlewares globales (CORS, parser JSON, límite de peticiones, estáticos).
 *   2. Rutas. Un 404 implícito no existe todavía, así que un error de parseo
 *      JSON lo captura `errorHandler` al final.
 *   3. `notFoundHandler` + `errorHandler`, que deben ser los últimos.
 *
 * Nota sobre DI: no hay contenedor de inyección. Cada `*.routes.ts` instancia
 * sus propios repositorios y servicios. Eso significa que hay más de una
 * instancia de cada repositorio en memoria, lo cual es inocuo porque son
 * Stateless salvo por el pool de TypeORM (que es un singleton global).
 */
import express, { type Request, type Response } from "express";
import cors from "cors";
import envs from "./config/environment-vars";
import { AppDataSource } from "./config/data-base";
import { redisStatus } from "./config/redis";
import { ensureUploadDir, ensureAvatarUploadDir, AVATAR_UPLOAD_DIR } from "./config/media";
import { globalLimiter } from "./middlewares/rate-limit.middleware";
import { notFoundHandler, errorHandler } from "./middlewares/error.middleware";
import authRoutes from "./modules/auth/infrastructure/http/auth.routes";
import rolesRoutes from "./modules/roles/infrastructure/http/roles.routes";
import areasRoutes from "./modules/areas/infrastructure/http/areas.routes";
import mediaRoutes from "./modules/media/infrastructure/http/media.routes";
import routineTypeRoutes from "./modules/routine-types/infrastructure/http/routine-type.routes";
import routineRoutes from "./modules/routines/infrastructure/http/routine.routes";
import analyticsRoutes from "./modules/analytics/infrastructure/http/analytics.routes";
import portalRoutes from "./modules/portal/infrastructure/http/portal.routes";
import meStreamRoutes from "./modules/portal/infrastructure/http/me-stream.routes";
import configRoutes from "./modules/config/infrastructure/http/config.routes";
import scheduleRoutes from "./modules/schedules/infrastructure/http/schedule.routes";
import telemetryRoutes from "./modules/telemetry/infrastructure/http/telemetry.routes";
import privacyRoutes from "./modules/privacy/infrastructure/http/privacy.routes";
import mePrivacyRoutes from "./modules/privacy/infrastructure/http/me-privacy.routes";
import aiRoutes from "./modules/ai/infrastructure/http/ai.routes";
import qrRoutes from "./modules/qr/infrastructure/http/qr.routes";

/**
 * Envoltura de la configuración de Express. Existe para separar en métodos
 * legibles lo que de otro modo sería un constructor de 30 líneas.
 */
class App {
    /** Instancia de Express que se exporta al final del archivo. */
    private app: express.Application;

    constructor() {
        // Crea `uploads/` y `uploads/avatars/` si no existen. Debe hacerse
        // ANTES de montar `express.static` sobre esos directorios.
        ensureUploadDir();
        ensureAvatarUploadDir();
        this.app = express();
        this.middlewares();
        this.routes();
        this.errorHandlers();
    }

    /**
     * Middlewares que se aplican a TODAS las peticiones, antes de cualquier
     * ruta.
     */
    private middlewares(): void {
        /**
         * CORS: acepta `"*"` o una lista separada por comas
         * (`CORS_ORIGIN=http://localhost:4200,http://localhost:3000`).
         * Se hace trim porque un espacio tras la coma rompería la comparación.
         */
        const origins = envs.CORS_ORIGIN === "*" ? "*" : envs.CORS_ORIGIN.split(",").map((o) => o.trim());
        this.app.use(cors({ origin: origins }));

        // Parsea el cuerpo JSON de las peticiones. El límite por defecto de
        // 100 kb es suficiente: las subidas de video van por `multipart`.
        this.app.use(express.json());

        // Límite global anti-abuso (200 peticiones / 15 min por IP).
        this.app.use(globalLimiter);

        /**
         * Sirve los avatares como archivos estáticos.
         *
         * Los dos headers importan por seguridad:
         *  - `X-Content-Type-Options: nosniff` impide que el navegador
         *    interprete un avatar como un tipo de contenido distinto del real.
         *  - `Content-Disposition: inline` fuerza a mostrarlo en el navegador
         *    en vez de descargarlo.
         */
        this.app.use(
            "/api/uploads/avatars",
            express.static(AVATAR_UPLOAD_DIR, {
                setHeaders(res) {
                    res.setHeader("X-Content-Type-Options", "nosniff");
                    res.setHeader("Content-Disposition", "inline");
                },
            })
        );
    }

    /**
     * Tabla de rutas. Cada `app.use` monta un router de módulo bajo un prefijo.
     * Ojo con los dos que se montan en `"/api"` sin sub-prefijo: `authRoutes`
     * aporta `/login`, `portalRoutes` aporta `/me/*` y `mePrivacyRoutes`
     * aporta `/me/consent`. Express los distingue por la ruta completa, así
     * que el orden entre ellos es irrelevante.
     */
    private routes(): void {
        /**
         * Sonda de salud. Ejecuta un `SELECT 1` real contra la base: por eso
         * devuelve 503 y no 200 cuando la base se cae. Es lo que usan los
         * despliegues para decidir si el proceso está vivo de verdad.
         */
        this.app.get("/api/health", async (_req: Request, res: Response) => {
            try {
                await AppDataSource.query("SELECT 1");
                // `redis` es informativo: la caché puede estar caída sin que la API lo esté.
                res.status(200).json({ status: "ok", db: "connected", redis: redisStatus() });
            } catch {
                res.status(503).json({ status: "error", db: "unreachable", redis: redisStatus() });
            }
        });

        // Autenticación y sesión del trabajador (`/login`, `/me/...`).
        this.app.use("/api", authRoutes);
        this.app.use("/api", portalRoutes);
        // Canal SSE de notificaciones en vivo (`/me/stream`).
        this.app.use("/api", meStreamRoutes);
        // Administración: gestión de catálogos y analítica.
        this.app.use("/api/roles", rolesRoutes);
        this.app.use("/api/areas", areasRoutes);
        this.app.use("/api/media", mediaRoutes);
        this.app.use("/api/routine-types", routineTypeRoutes);
        this.app.use("/api/routines", routineRoutes);
        this.app.use("/api/analytics", analyticsRoutes);
        this.app.use("/api/config", configRoutes);
        this.app.use("/api/schedules", scheduleRoutes);
        this.app.use("/api/telemetry", telemetryRoutes);
        this.app.use("/api", mePrivacyRoutes);
        this.app.use("/api/privacy", privacyRoutes);
        // Recomendaciones de pausas con IA (`/recommendation`).
        this.app.use("/api/ai", aiRoutes);
        // Códigos QR de recursos compartibles (`/routine/:id`).
        this.app.use("/api/qr", qrRoutes);
    }

    /**
     * Manejadores de error. Deben montarse DESPUÉS de todas las rutas: Express
     * solo los ejecuta si ninguna ruta anterior respondió.
     */
    private errorHandlers(): void {
        // Ninguna ruta coincidió con la petición.
        this.app.use(notFoundHandler);
        // Excepción lanzada por cualquier manejador anterior (incluye `express.json`).
        this.app.use(errorHandler);
    }

    /** Expone la instancia de Express para que `index.ts` la envuelva en un servidor. */
    getApp() {
        return this.app;
    }
}

// Se exporta la app ya construida (patrón singleton): `index.ts` solo la consume.
export default new App().getApp();