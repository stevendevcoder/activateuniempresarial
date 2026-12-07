/**
 * Verificación de ID tokens de Firebase Authentication.
 *
 * El frontend autentica con Firebase (Google, email/password) y recibe un ID
 * token. Ese token NO se confía: el backend lo verifica criptográficamente
 * contra las claves públicas que Google publica antes de emitir su propio JWT.
 *
 * Decisiones:
 *   - No se usa `firebase-admin`: la verificación solo necesita las claves
 *     públicas (JWKS) y el project id, así que no hace falta una cuenta de
 *     servicio ni credenciales privadas en el servidor.
 *   - La URL del JWKS es fija y las claves se cachean en memoria (`jose`), por
 *     eso no se consulta a Google en cada petición.
 */
import { createRemoteJWKSet, jwtVerify } from "jose";
import envs from "../../../../config/environment-vars";
import { AppError } from "../../../../middlewares/error.middleware";

/** Datos mínimos y ya confiables de la identidad de Firebase. */
export interface FirebaseIdentity {
    uid: string;
    email: string;
    emailVerified: boolean;
    /** Nombre visible de la cuenta (puede faltar). */
    displayName: string | null;
}

/** Puerto de salida: lo que el resto del módulo necesita del verificador. */
export interface FirebaseTokenVerifier {
    verify(idToken: string): Promise<FirebaseIdentity>;
}

/** Claves públicas de Google para los tokens de Firebase (rotan, `jose` las cachea). */
const GOOGLE_JWKS_URL =
    "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";

export class GoogleFirebaseTokenVerifier implements FirebaseTokenVerifier {
    private readonly jwks = createRemoteJWKSet(new URL(GOOGLE_JWKS_URL));

    /**
     * Valida firma, emisor y audiencia del ID token.
     * @param idToken - Token crudo enviado por el frontend.
     * @throws AppError 503 si el proyecto no está configurado, 401 si el token no es válido.
     */
    async verify(idToken: string): Promise<FirebaseIdentity> {
        if (!envs.FIREBASE_PROJECT_ID) {
            throw new AppError(
                503,
                "FIREBASE_NOT_CONFIGURED",
                "El inicio de sesión con Firebase no está configurado"
            );
        }

        try {
            const { payload } = await jwtVerify(idToken, this.jwks, {
                // Un token de otro proyecto de Firebase pasaría la firma de Google
                // pero no estas dos comprobaciones.
                issuer: `https://securetoken.google.com/${envs.FIREBASE_PROJECT_ID}`,
                audience: envs.FIREBASE_PROJECT_ID,
            });

            const email = typeof payload.email === "string" ? payload.email.toLowerCase().trim() : "";
            if (!email) {
                throw new Error("El token de Firebase no incluye email");
            }

            return {
                uid: String(payload.sub ?? ""),
                email,
                emailVerified: payload.email_verified === true,
                displayName: typeof payload.name === "string" && payload.name.trim() ? payload.name.trim() : null,
            };
        } catch (error) {
            if (error instanceof AppError) throw error;
            throw new AppError(
                401,
                "TOKEN_FIREBASE_INVALIDO",
                "El token de Firebase no es válido o expiró"
            );
        }
    }
}
