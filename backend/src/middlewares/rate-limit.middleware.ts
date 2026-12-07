import rateLimit from "express-rate-limit";
import envs from "../config/environment-vars";

const isTest = envs.NODE_ENV === "test";

export const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: isTest ? 1000 : 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Demasiados intentos. Intenta de nuevo en 15 minutos." },
});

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

export const globalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: isTest ? 10000 : 200,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Demasiadas peticiones. Intenta de nuevo más tarde." },
    // Una reconexión SSE no debe consumir el cupo de una persona trabajadora.
    skip: (req) => req.path === "/api/me/stream",
});
