import rateLimit from "express-rate-limit";
import envs from "../config/environment-vars";

/**
 * En la suite E2E cada `describe` inicia sesión y la suite entera supera
 * holgadamente los 10 intentos. El límite sigue activo en test (para que un
 * error en el middleware se note), pero con un techo que no hace fallar a los
 * tests por agotamiento del cupo.
 */
const isTest = envs.NODE_ENV === "test";

/**
 * Límite de intentos de inicio de sesión.
 *
 * Es deliberadamente agresivo (10 por 15 minutos) porque es la única vía de
 * entrada con contraseña. Se aplica en `POST /api/login`.
 *
 * Nota de operación: el contador es por IP, no por usuario. Con varias personas
 * detrás de la misma IP (una red de oficina, una NAT, o pruebas automatizadas)
 * el límite se agota de forma compartida. Durante el desarrollo es normal que
 * aparezca el mensaje "Demasiados intentos" tras varias pruebas seguidas.
 */
export const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: isTest ? 1000 : 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Demasiados intentos. Intenta de nuevo en 15 minutos." },
});

<<<<<<< HEAD
/** Limita el envío de correos de recuperación (evita usar el endpoint para spam). */
export const forgotPasswordLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 5,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Demasiadas solicitudes de recuperación. Intenta de nuevo en 15 minutos." },
});

/** Limita los intentos de restablecer (el token es de 256 bits, pero se evita el abuso). */
export const resetPasswordLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Demasiados intentos. Intenta de nuevo en 15 minutos." },
});

=======
/**
 * Límite global de peticiones, montado en `app.ts` antes de las rutas.
 *
 * Cubre toda la API menos el canal SSE, con margen suficiente para el uso real
 * de la aplicación (un trabajador que salta entre pantallas).
 *
 * La exclusión del canal SSE es importante: la conexión SSE permanece abierta
 * durante horas y el frontend la reconecta sola ante cualquier caída de red. Si
 * se contara, un usuario que re-conectara unas pocas veces agotaría su cupo y
 * se quedaría sin poder usar el resto de la API.
 */
>>>>>>> 0f64f79e3c0646cdd3d284777bb27de0e1284db1
export const globalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: isTest ? 10000 : 200,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Demasiadas peticiones. Intenta de nuevo más tarde." },
    // El canal SSE se reconecta solo; contar cada reconexión agotaría el cupo
    // del usuario y le rompería el resto de la API.
    skip: (req) => req.path === "/api/me/stream",
});