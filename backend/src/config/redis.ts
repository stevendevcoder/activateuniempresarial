/**
 * Conexión a Redis y helpers de caché.
 *
 * Redis es infraestructura complementaria, no una dependencia dura: si no está
 * disponible la aplicación debe arrancar igual y funcionar sin caché. Por eso
 * todas las operaciones degradan a "no hay dato" en lugar de lanzar.
 *
 * Se usa para cachear las recomendaciones de IA: cada recomendación cuesta una
 * llamada a Gemini (cuota y latencia), y el mismo trabajador pidiendo la misma
 * pausa en el mismo día puede reutilizar el resultado durante unos minutos.
 */
import { createClient } from "redis";
import envs from "./environment-vars";

type RedisClient = ReturnType<typeof createClient>;

/** Cliente compartido. `null` mientras no haya conexión. */
let client: RedisClient | null = null;

/** Indica si se intentó conectar al menos una vez (para distinguir estados). */
let attempted = false;

/**
 * Abre la conexión a Redis si `REDIS_URL` está definida.
 * Nunca lanza: un Redis caído no debe impedir que arranque el backend.
 */
export const connectRedis = async (): Promise<void> => {
    if (!envs.REDIS_URL) {
        console.log("[redis] REDIS_URL no definida: se sigue sin caché");
        return;
    }

    attempted = true;
    const c = createClient({
        url: envs.REDIS_URL,
        socket: {
            connectTimeout: 3000,
            // Reintentos acotados: si Redis no aparece, se deja de insistir en
            // lugar de llenar la consola de errores.
            reconnectStrategy: (retries: number) => (retries > 5 ? false : Math.min(retries * 250, 2000)),
        },
    });

    // Obligatorio: sin listener, un error de socket se convierte en excepción no capturada.
    c.on("error", (error: Error) => {
        if (c.isReady) {
            console.error("[redis] error", error.message);
        }
    });

    try {
        await c.connect();
        client = c;
        console.log("[redis] conectado");
    } catch {
        console.warn("[redis] no disponible: se sigue sin caché");
        await c.disconnect().catch(() => undefined);
    }
};

/** Estado para /api/health: `disabled` (sin URL), `connected` o `unavailable`. */
export const redisStatus = (): "connected" | "disabled" | "unavailable" => {
    if (!envs.REDIS_URL) return "disabled";
    return client?.isReady ? "connected" : "unavailable";
};

/** Lee una clave. Devuelve `null` si no hay conexión, no existe o falla. */
export const cacheGet = async (key: string): Promise<string | null> => {
    if (!client?.isReady) return null;
    try {
        return await client.get(key);
    } catch {
        return null;
    }
};

/** Guarda una clave con TTL en segundos. Falla en silencio si no hay conexión. */
export const cacheSet = async (key: string, value: string, ttlSeconds: number): Promise<void> => {
    if (!client?.isReady) return;
    try {
        await client.set(key, value, { expiration: { type: "EX", value: ttlSeconds } });
    } catch {
        // La caché es best-effort: un fallo no debe afectar la respuesta.
    }
};

/** Cierra la conexión en el apagado ordenado. */
export const closeRedis = async (): Promise<void> => {
    if (client?.isOpen) {
        await client.quit().catch(() => undefined);
    }
};
