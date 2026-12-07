/**
 * Autenticación y emisión de tokens: el único punto del sistema que verifica
 * credenciales contra la tabla de usuarios y firma el JWT que consumen después
 * `authenticateToken` (cabecera `Authorization`) y `requirePermission` (RBAC).
 * No conoce HTTP ni TypeORM; los repositorios entran por constructor.
 */
import jwt, { type JwtPayload, type Secret } from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { randomBytes } from "crypto";
import envs from "../../../config/environment-vars";
import { IUserRepository } from "../infrastructure/persistence/user.repository";
import { IRoleRepository } from "../../roles/infrastructure/persistence/role.repository";
import { ADMIN_ROLE_NAME, WORKER_ROLE_NAME } from "../../../config/permissions";

/**
 * Claims que se firman dentro del token en el login. El JWT se firma pero NO se
 * cifra, así que cualquiera con el token puede leerlos: solo van identificadores
 * y permisos, nunca secretos.
 *
 * - `id`: `user.id_user`, con el que se resuelve la sesión en `GET /api/me`.
 * - `email`: correo del usuario (solo informativo para el cliente).
 * - `id_role`: FK a `role.id_role`; `null` si el usuario no tiene rol asignado.
 * - `idArea`: FK a `area.id_area`; `null` si el usuario no pertenece a un área.
 * - `role`: nombre del rol; lo usa `requireRole` y la UI para decidir menús.
 * - `permissions`: nombres de permiso. El comodín `["*"]` significa administrador.
 *
 * Se solapa con `AuthUserPayload` de `types/auth.ts`; aquel es el tipo con el que
 * el middleware hace *narrowing* sobre `req.user`.
 */
export interface JwtAuthPayload extends JwtPayload {
    id: number;
    email: string;
    id_role: number | null;
    idArea: number | null;
    role: string | null;
    permissions: string[];
}

/**
 * Servicio de autenticación. Lo consume `AuthController.login` y, de forma
 * estática (sin instancia), el middleware `authenticateToken` para verificar el
 * token de cada petición protegida.
 */
export class AuthService {
    /** Persistencia de usuarios: resuelve el email a un `UserRecord` con rol y área ya cargados. */
    private userRepo: IUserRepository;
    /** Persistencia de roles: traduce `id_role` a los nombres de permiso que viajan en el token. */
    private roleRepo: IRoleRepository;

    /**
     * @param userRepo - Repositorio de usuarios (busca por email/id).
     * @param roleRepo - Repositorio de roles (solo para listar permisos del rol).
     */
    constructor(userRepo: IUserRepository, roleRepo: IRoleRepository) {
        this.userRepo = userRepo;
        this.roleRepo = roleRepo;
    }

    /**
     * Login completo: localiza la cuenta por email, descarta las inactivas,
     * compara la contraseña con bcrypt y devuelve un JWT ya firmado.
     *
     * Seguridad:
     * - Usuario inexistente y contraseña incorrecta lanzan EXACTAMENTE el mismo
     *   mensaje ("Credenciales Inválidas"), para no permitir enumerar cuentas
     *   comparando respuestas.
     * - bcrypt es una función de derivación lenta y con sal por hash: comparar
     *   contra el hash es lo único seguro; la contraseña en claro nunca se guarda
     *   ni se registra.
     *
     * Rarza documentada (no corregida): no se valida `status_role`. Un usuario
     * cuyo rol esté desactivado (`status_role = 0`) entra igual y recibe los
     * permisos de ese rol, porque `resolvePermissions` no mira el estado del rol.
     *
     * @param email - Correo con el que se dio de alta el usuario.
     * @param password - Contraseña en texto plano, tal y como llega del body.
     * @returns Token JWT (string) con los claims de `JwtAuthPayload` y expiración `JWT_EXPIRES_IN` (1h por defecto).
     * @throws Error("Credenciales Inválidas") - Si el email no existe, la cuenta está inactiva (`status_user != 1`) o la contraseña no coincide.
     */
    async login(email: string, password: string): Promise<string> {
        const user = await this.userRepo.findByEmail(email);
        if (!user || user.status !== 1) {
            throw new Error("Credenciales Inválidas");
        }

        // bcrypt nunca lanza por hash inválido, solo devuelve false: el genérico
        // "Credenciales Inválidas" cubre los tres casos de fallo.
        const passMatch = await bcrypt.compare(password, user.password);
        if (!passMatch) {
            throw new Error("Credenciales Inválidas");
        }

        return this.issueToken(user.id, user.email, user.idRole, user.idArea, user.roleName);
    }

    /**
     * Emite el JWT de la aplicación para un usuario cuya identidad ya fue
     * verificada por un proveedor externo (Firebase Authentication).
     *
     * Si el correo no existe, se da de alta en el momento con el rol
     * Trabajador y sin área. La cuenta queda sin contraseña utilizable: se
     * guarda el hash de un valor aleatorio que nadie conoce, así que solo se
     * puede entrar por Firebase.
     *
     * @param email - Correo ya verificado criptográficamente por el llamador.
     * @param displayName - Nombre que informa el proveedor (opcional).
     * @throws Error("Credenciales Inválidas") si el usuario existe pero está inactivo.
     */
    async loginWithVerifiedEmail(email: string, displayName: string | null = null): Promise<string> {
        const user = (await this.userRepo.findByEmail(email)) ?? (await this.provision(email, displayName));

        if (user.status !== 1) {
            throw new Error("Credenciales Inválidas");
        }

        return this.issueToken(user.id, user.email, user.idRole, user.idArea, user.roleName);
    }

    /**
     * Alta automática de un usuario que llega por un proveedor externo.
     * El rol es siempre Trabajador: un desconocido nunca entra como administrador.
     */
    private async provision(email: string, displayName: string | null) {
        const workerRole = await this.roleRepo.findByName(WORKER_ROLE_NAME);
        if (!workerRole) {
            throw new Error("El rol Trabajador no existe");
        }

        // Contraseña imposible de adivinar: la cuenta solo se usa vía Firebase.
        const unusablePassword = await bcrypt.hash(randomBytes(32).toString("hex"), envs.BCRYPT_ROUNDS);

        try {
            await this.userRepo.create({
                name: displayName?.trim() || email.split("@")[0] || email,
                email,
                password: unusablePassword,
                status: 1,
                idRole: workerRole.id,
                roleName: workerRole.name,
                idArea: null,
                areaName: null,
                photo: null,
            });
        } catch {
            // Dos primeros logins simultáneos pueden chocar con el UNIQUE del email:
            // si otro ya lo creó, se sigue con esa fila.
        }

        const created = await this.userRepo.findByEmail(email);
        if (!created) {
            throw new Error("No se pudo crear el usuario");
        }
        return created;
    }

    /**
     * Firma el token con los claims del usuario y sus permisos actuales.
     * Los permisos se "congelan" en el token: si luego se editan en la base,
     * el cambio solo surte efecto cuando el usuario vuelve a iniciar sesión.
     */
    private async issueToken(
        id: number,
        email: string,
        idRole: number | null,
        idArea: number | null,
        roleName: string | null
    ): Promise<string> {
        const permissions = await this.resolvePermissions(idRole, roleName);
        return AuthService.sign({
            id,
            email,
            id_role: idRole,
            idArea,
            role: roleName,
            permissions,
        });
    }

    /**
     * Resuelve el arreglo de permisos que se mete en el token.
     *
     * El administrador (`ADMIN_ROLE_NAME`) recibe el comodín `["*"]`, que
     * `requirePermission` interpreta como "pasa todo": por eso no hace falta
     * mantenerle permisos asignados en la tabla pivote `role_permission`.
     *
     * @param idRole - `user.id_role`; `null` significa usuario sin rol.
     * @param roleName - Nombre del rol, para detectar al administrador por nombre.
     * @returns `["*"]` para el administrador, `[]` si no tiene rol, o los nombres de permiso asignados al rol.
     */
    private async resolvePermissions(idRole: number | null, roleName: string | null): Promise<string[]> {
        if (roleName === ADMIN_ROLE_NAME) {
            return ["*"];
        }
        if (idRole == null) {
            return [];
        }
        return this.roleRepo.findPermissionNamesByRole(idRole);
    }

    /**
     * Firma un JWT con `JWT_SECRET` y la caducidad de `JWT_EXPIRES_IN` (por
     * defecto `1h`; se renueva haciendo login de nuevo, no hay refresh token).
     * Es `static` porque se usa también fuera del flujo de login.
     *
     * `expiresIn` llega como string de variable de entorno ("1h", "7d") y la
     * sobrecarga de `jwt.sign` que lo describe bien espera un tipo literal
     * concreto; por eso se castea el objeto de opciones entero.
     *
     * @param payload - Claims a firmar; `iat` y `exp` los añade la librería.
     * @returns El token firmado, listo para enviar en `Authorization: Bearer <token>`.
     */
    static sign(payload: object): string {
        return jwt.sign(payload, envs.JWT_SECRET as Secret, {
            expiresIn: envs.JWT_EXPIRES_IN,
        } as jwt.SignOptions);
    }

    /**
     * Verifica firma y caducidad. La invoca `authenticateToken` en cada petición
     * protegida; si el token venció o la firma no cuadra, `jsonwebtoken` lanza y
     * el middleware responde 403 sin llegar al controller.
     *
     * @param token - Token pelado, sin el prefijo "Bearer ".
     * @returns El payload del token; el tipo declara `string` porque `jwt.verify` puede devolver una cadena si el payload no es un objeto.
     * @throws jsonwebtoken.JsonWebTokenError - Si el token está mal formado o la firma no valida.
     * @throws jsonwebtoken.TokenExpiredError - Si `exp` ya pasó (lo normal: más de `JWT_EXPIRES_IN` desde el login).
     */
    static verifyToken(token: string): string | JwtPayload {
        return jwt.verify(token, envs.JWT_SECRET as Secret);
    }
}
