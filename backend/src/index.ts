/**
 * Punto de entrada del proceso backend.
 *
 * Aquí NO se define ninguna ruta ni regla de negocio: solo se orquesta el
 * arranque. El orden importa y es el siguiente:
 *
 *   1. `connectDB()`   abre el pool de PostgreSQL (TypeORM).
 *   2. `bootstrapData()` inserta los datos mínimos (roles, permisos, áreas,
 *      configuración global) si la base está vacía. Es idempotente.
 *   3. Se construye el `SchedulerService` y, si `SCHEDULER_ENABLED=true`,
 *      se pone a correr: es el proceso que cada minuto decide si toca
 *      emitir una pausa y avisa al canal SSE.
 *   4. Se levanta el servidor HTTP con la app de `app.ts`.
 *
 * El orden de los pasos 1 y 2 es obligatorio: el scheduler consulta
 * configuración global (horario de almuerzo, días festivos) y sin base de
 * datos no puede arrancar.
 */
import http from "http";
import app from "./app";
import envs from "./config/environment-vars";
import { connectDB, AppDataSource } from "./config/data-base";
import { connectRedis, closeRedis } from "./config/redis";
import { bootstrapData } from "./config/bootstrap";
import { ScheduleRepository } from "./modules/schedules/infrastructure/persistence/schedule.repository";
import { ConfigRepository } from "./modules/config/infrastructure/persistence/config.repository";
import { ConfigService } from "./modules/config/application/config.service";
import { SchedulerService } from "./modules/schedules/application/scheduler.service";
import { PushService, isPushEnabled } from "./modules/push/application/push.service";
import { PAUSA_DUE, PausaDueEvent, schedulerEvents } from "./events/scheduler.events";

/** Puerto de escucha, leído de `PORT` en el `.env` y validado como número. */
const PORT = Number(envs.PORT);

/**
 * Secuencia de arranque. Se envuelve en una IIFE asíncrona porque el arranque
 * depende de `await connectDB()`: si la base no responde, el proceso no debe
 * escuchar peticiones, debe morir.
 */
(async (): Promise<void> => {
    try {
        // 1. Conexión a la base de datos. Lanza si no puede conectarse.
        await connectDB();

        // 1b. Caché. No bloquea el arranque: si Redis no está, se sigue sin caché.
        await connectRedis();

        // 2. Datos iniciales (roles, permisos, áreas, config). Idempotente:
        //    se puede ejecutar en cada arranque sin duplicar nada.
        await bootstrapData();

        /**
         * El scheduler se instancia "a mano" (no hay contenedor de
         * inyección de dependencias en este proyecto). Recibe el repositorio
         * de cronogramas y un ConfigService para poder leer la configuración
         * global y comprobar los días festivos.
         */
        const scheduler = new SchedulerService(
            new ScheduleRepository(),
            new ConfigService(new ConfigRepository())
        );

        // El interruptor permite desactivarlo en pruebas sin tocar código.
        if (envs.SCHEDULER_ENABLED) {
            scheduler.start();
        }

        // Cada pausa que emite el motor se avisa por Web Push a los trabajadores del área.
        if (isPushEnabled()) {
            const push = new PushService();
            schedulerEvents.on(PAUSA_DUE, (event: PausaDueEvent) => {
                push.notifyPausaDue(event).catch((error) => console.error("[push] error al notificar pausa:", error));
            });
        } else {
            console.warn("[push] VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY no configuradas: notificaciones push desactivadas");
        }

        // 3. Servidor HTTP. Se usa el `http` nativo en lugar de `app.listen()`
        // para poder interceptar la señal de cierre y cerrar el pool de la BD.
        const server = http.createServer(app);
        server.listen(PORT, () => {
            console.log(`Server running at http://localhost:${PORT}`);
        });

        /**
         * Cierre ordenado (graceful shutdown).
         *
         * Detiene el scheduler para que no emita eventos mientras todo se
         * apaga, cierra el servidor para dejar de aceptar conexiones,
         * destruye el pool de TypeORM y solo entonces mata el proceso.
         * Si algo se queda colgado, el temporizador de 10 s fuerza la salida
         * para que el proceso no quede huérfano ocupando el puerto.
         */
        const shutdown = async (signal: string) => {
            console.log(`\n${signal} received — shutting down gracefully`);
            scheduler.stop();
            server.close(async () => {
                await closeRedis();
                await AppDataSource.destroy();
                process.exit(0);
            });
            setTimeout(() => process.exit(1), 10000);
        };

        // Ctrl+C en la terminal y cierre del sistema operativo.
        process.on("SIGTERM", () => shutdown("SIGTERM"));
        process.on("SIGINT", () => shutdown("SIGINT"));
    } catch (error) {
        // Fallo en cualquiera de los pasos de arranque: no hay nada que
        // servir, así que se registra y se termina el proceso con código 1.
        console.log("Error al iniciar la aplicación", error);
        process.exit(1);
    }
})();