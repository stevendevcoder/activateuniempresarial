/**
 * Catálogo de autorización del sistema: nombres de roles base y el mapa de permisos
 * granulares `modulo:accion` que consumen las rutas con `requirePermission(PERMISSIONS.x.y)`
 * y que `bootstrap.ts` inserta en la tabla de permisos para poder asignarlos a los roles.
 * `as const` mantiene los valores como literales, de modo que el permiso comprobado en la ruta
 * y el esperado por el middleware no puedan divergir por typo.
 */

/** Nombre del rol con acceso total; `bootstrap.ts` lo crea si no existe y le asigna todos los permisos. */
export const ADMIN_ROLE_NAME = "Administrador";

/** Nombre del rol del usuario final que solo consume pausas; recibe el subconjunto `WORKER_PERMISSIONS`. */
export const WORKER_ROLE_NAME = "Trabajador";

/**
 * Permisos soportados, agrupados por módulo. Cada grupo declara las acciones CRUD necesarias
 * para ese módulo (más `assign`, `export` o `manage` cuando aplica); un permiso que no esté
 * aquí tampoco existe en la base, porque el catálogo se puebla desde `bootstrap.ts`.
 */
export const PERMISSIONS = {
    users: {
        create: "users:create",
        read: "users:read",
        update: "users:update",
        delete: "users:delete",
    },
    roles: {
        create: "roles:create",
        read: "roles:read",
        update: "roles:update",
        delete: "roles:delete",
        // No es CRUD: habilita mover permisos entre roles.
        assign: "roles:assign",
    },
    areas: {
        create: "areas:create",
        read: "areas:read",
        update: "areas:update",
        delete: "areas:delete",
    },
    media: {
        create: "media:create",
        read: "media:read",
        update: "media:update",
        delete: "media:delete",
    },
    routineTypes: {
        create: "routine-types:create",
        read: "routine-types:read",
        update: "routine-types:update",
        delete: "routine-types:delete",
    },
    routines: {
        create: "routines:create",
        read: "routines:read",
        update: "routines:update",
        delete: "routines:delete",
    },
    analytics: {
        read: "analytics:read",
        // Descarga de informes en PDF/Excel, separada de la consulta del dashboard.
        export: "analytics:export",
    },
    config: {
        read: "config:read",
        update: "config:update",
    },
    schedules: {
        create: "schedules:create",
        read: "schedules:read",
        update: "schedules:update",
        delete: "schedules:delete",
    },
    telemetry: {
        create: "telemetry:create",
        read: "telemetry:read",
    },
    privacy: {
        read: "privacy:read",
        // Aplicar retención/anonymización: operación destructiva, por eso no comparte permiso con la lectura.
        manage: "privacy:manage",
    },
    ai: {
        // Pedir una recomendación de pausa con IA. Lo tienen Administrador y Trabajador.
        recommend: "ai:recommend",
    },
} as const;