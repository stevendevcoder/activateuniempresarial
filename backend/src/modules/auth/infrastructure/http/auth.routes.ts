/**
 * Rutas del módulo de autenticación y gestión de usuarios.
 *
 * Cableado de dependencias: cada `new XRepository()` crea una instancia
 * independiente. No hay contenedor DI; el patrón es "instancia y pasa".
 *
 * Seguridad por ruta:
 *   - `/login` es pública (no requiere token). Tiene `loginLimiter` (10 intentos/15min).
 *   - `/me` solo requiere autenticación (cualquier rol).
 *   - El CRUD de usuarios requiere permisos específicos del módulo `users`.
 */
import { Router } from "express";
import { UserRepository } from "../persistence/user.repository";
import { RoleRepository } from "../../../roles/infrastructure/persistence/role.repository";
import { AreaRepository } from "../../../areas/infrastructure/persistence/area.repository";
import { AuthService } from "../../application/auth.service";
import { UserService } from "../../application/user.service";
import { AuthController } from "./auth.controller";
import { GoogleFirebaseTokenVerifier } from "../external/firebase-token.verifier";
import { authenticateToken } from "../../../../middlewares/auth.middleware";
import { requirePermission } from "../../../../middlewares/rbac.middleware";
import { forgotPasswordLimiter, loginLimiter, resetPasswordLimiter } from "../../../../middlewares/rate-limit.middleware";
import { PERMISSIONS } from "../../../../config/permissions";
import { PasswordResetService } from "../../application/password-reset.service";
import { PasswordResetController } from "./password-reset.controller";

const router = Router();

// Cableado manual de dependencias
const userRepository = new UserRepository();
const roleRepository = new RoleRepository();
const areaRepository = new AreaRepository();
const authService = new AuthService(userRepository, roleRepository);
const userService = new UserService(userRepository, roleRepository, areaRepository);
const authController = new AuthController(authService, userService, new GoogleFirebaseTokenVerifier());
const passwordResetController = new PasswordResetController(new PasswordResetService(userRepository));

// Login público con límite anti-fuerza-bruta
router.post("/login", loginLimiter, (req, res) => authController.login(req, res));

// Canje de un ID token de Firebase por el JWT de la app (otra via de entrada, mismo limite).
router.post("/login/firebase", loginLimiter, (req, res) => authController.firebaseLogin(req, res));

// Recuperación de contraseña (pública).
router.post("/password/forgot", forgotPasswordLimiter, (req, res) => passwordResetController.forgot(req, res));
router.get("/password/reset/:token", resetPasswordLimiter, (req, res) => passwordResetController.validate(req, res));
router.post("/password/reset", resetPasswordLimiter, (req, res) => passwordResetController.reset(req, res));

// Perfil del usuario autenticado (cualquier rol)
router.get("/me", authenticateToken, (req, res) => authController.getMe(req, res));

// CRUD de usuarios (requiere permisos de admin)
router.post("/users", authenticateToken, requirePermission(PERMISSIONS.users.create), (req, res) =>
    authController.createUser(req, res)
);
router.get("/users", authenticateToken, requirePermission(PERMISSIONS.users.read), (req, res) =>
    authController.getAllUsers(req, res)
);
router.get("/users/email/:email", authenticateToken, requirePermission(PERMISSIONS.users.read), (req, res) =>
    authController.getUserByEmail(req, res)
);
router.get("/users/:id", authenticateToken, requirePermission(PERMISSIONS.users.read), (req, res) =>
    authController.getUserById(req, res)
);
router.put("/users/:id", authenticateToken, requirePermission(PERMISSIONS.users.update), (req, res) =>
    authController.updateUser(req, res)
);
router.delete("/users/:id", authenticateToken, requirePermission(PERMISSIONS.users.delete), (req, res) =>
    authController.deleteUser(req, res)
);

export default router;