import joi from "joi";
import "dotenv/config";

export type ReturnEnvironmentVars = {
    PORT: number;
    NODE_ENV: "development" | "production" | "test";
    DATABASE_URL: string;
    JWT_SECRET: string;
    JWT_EXPIRES_IN: string;
    BCRYPT_ROUNDS: number;
    CORS_ORIGIN: string;
    TRUST_PROXY: number;
    MEDIA_UPLOAD_DIR: string;
    MEDIA_MAX_FILE_SIZE_MB: number;
    MEDIA_ALLOWED_MIME: string;
    APP_TIMEZONE: string;
    SCHEDULER_ENABLED: boolean;
    CONSENT_REQUIRED: boolean;
    FRONTEND_URL: string;
    PASSWORD_RESET_TTL_MINUTES: number;
    SMTP_HOST: string;
    SMTP_PORT: number;
    SMTP_SECURE: boolean;
    SMTP_USER: string;
    SMTP_PASS: string;
    SMTP_FROM: string;
    VAPID_PUBLIC_KEY: string;
    VAPID_PRIVATE_KEY: string;
    VAPID_SUBJECT: string;
    GEMINI_API_KEY: string;
    GEMINI_MODEL: string;
    REDIS_URL: string;
    FIREBASE_PROJECT_ID: string;
};

type ValidationEnvironmentVars = {
    error: joi.ValidationError | undefined;
    value: ReturnEnvironmentVars;
};

function validateEnvVars(vars: NodeJS.ProcessEnv): ValidationEnvironmentVars {
    const envSchema = joi.object({
        PORT: joi.number().default(3000),
        NODE_ENV: joi.string().valid("development", "production", "test").default("development"),
        DATABASE_URL: joi.string().required(),
        JWT_SECRET: joi.string().required(),
        JWT_EXPIRES_IN: joi.string().default("1h"),
        BCRYPT_ROUNDS: joi.number().default(12),
        CORS_ORIGIN: joi.string().default("*"),
        TRUST_PROXY: joi.number().integer().min(0).default(0),
        MEDIA_UPLOAD_DIR: joi.string().default("./uploads"),
        MEDIA_MAX_FILE_SIZE_MB: joi.number().default(200),
        MEDIA_ALLOWED_MIME: joi.string().default("video/mp4,video/webm,video/ogg,video/quicktime"),
        APP_TIMEZONE: joi.string().default("America/Bogota"),
        SCHEDULER_ENABLED: joi.boolean().truthy("true").falsy("false").default(true),
        CONSENT_REQUIRED: joi.boolean().truthy("true").falsy("false").default(false),
        FRONTEND_URL: joi.string().uri().default("http://localhost:4200"),
        PASSWORD_RESET_TTL_MINUTES: joi.number().integer().min(5).max(1440).default(30),
        SMTP_HOST: joi.string().allow("").default(""),
        SMTP_PORT: joi.number().default(587),
        SMTP_SECURE: joi.boolean().truthy("true").falsy("false").default(false),
        SMTP_USER: joi.string().allow("").default(""),
        SMTP_PASS: joi.string().allow("").default(""),
        SMTP_FROM: joi.string().allow("").default("ACTIVATE Pausas Saludables <no-reply@pausas.com>"),
        VAPID_PUBLIC_KEY: joi.string().allow("").default(""),
        VAPID_PRIVATE_KEY: joi.string().allow("").default(""),
        VAPID_SUBJECT: joi.string().allow("").default("mailto:admin@pausas.com"),
        // Opcional: el endpoint de IA responde 503 si no se ha configurado.
        GEMINI_API_KEY: joi.string().allow("").default(""),
        GEMINI_MODEL: joi.string().default("gemini-3.8-flash"),
        // Redis (EP18). Opcional: sin URL la aplicación funciona igual, sin caché.
        REDIS_URL: joi.string().allow("").default(""),
        // Proyecto de Firebase que emite los ID tokens de autenticación.
        // Vacío = el login con Firebase responde 503.
        FIREBASE_PROJECT_ID: joi.string().allow("").default(""),
    }).unknown(true);

    const { error, value } = envSchema.validate(vars);
    return { error, value };
}

const loadEnvVars = (): ReturnEnvironmentVars => {
    const result = validateEnvVars(process.env);
    if (result.error) {
        throw new Error(result.error.message);
    }
    const value = result.value;
    return {
        PORT: value.PORT,
        NODE_ENV: value.NODE_ENV,
        DATABASE_URL: value.DATABASE_URL,
        JWT_SECRET: value.JWT_SECRET,
        JWT_EXPIRES_IN: value.JWT_EXPIRES_IN,
        BCRYPT_ROUNDS: value.BCRYPT_ROUNDS,
        CORS_ORIGIN: value.CORS_ORIGIN,
        TRUST_PROXY: value.TRUST_PROXY,
        MEDIA_UPLOAD_DIR: value.MEDIA_UPLOAD_DIR,
        MEDIA_MAX_FILE_SIZE_MB: value.MEDIA_MAX_FILE_SIZE_MB,
        MEDIA_ALLOWED_MIME: value.MEDIA_ALLOWED_MIME,
        APP_TIMEZONE: value.APP_TIMEZONE,
        SCHEDULER_ENABLED: value.SCHEDULER_ENABLED,
        CONSENT_REQUIRED: value.CONSENT_REQUIRED,
        FRONTEND_URL: value.FRONTEND_URL.replace(/\/+$/, ""),
        PASSWORD_RESET_TTL_MINUTES: value.PASSWORD_RESET_TTL_MINUTES,
        SMTP_HOST: value.SMTP_HOST,
        SMTP_PORT: value.SMTP_PORT,
        SMTP_SECURE: value.SMTP_SECURE,
        SMTP_USER: value.SMTP_USER,
        SMTP_PASS: value.SMTP_PASS,
        SMTP_FROM: value.SMTP_FROM,
        VAPID_PUBLIC_KEY: value.VAPID_PUBLIC_KEY,
        VAPID_PRIVATE_KEY: value.VAPID_PRIVATE_KEY,
        VAPID_SUBJECT: value.VAPID_SUBJECT,
        GEMINI_API_KEY: value.GEMINI_API_KEY,
        GEMINI_MODEL: value.GEMINI_MODEL,
        REDIS_URL: value.REDIS_URL,
        FIREBASE_PROJECT_ID: value.FIREBASE_PROJECT_ID,
    };
};

const envs = loadEnvVars();
export default envs;
