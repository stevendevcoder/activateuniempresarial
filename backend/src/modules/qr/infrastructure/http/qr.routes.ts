/**
 * Rutas del módulo de QR.
 *
 * Solo requiere `routines:read`: si podés ver la rutina, podés compartirla.
 * El trabajador tiene ese permiso, así que el QR está disponible para él.
 */
import { Router } from "express";
import { RoutineRepository } from "../../../routines/infrastructure/persistence/routine.repository";
import { QrService } from "../../application/qr.service";
import { QrController } from "./qr.controller";
import { authenticateToken } from "../../../../middlewares/auth.middleware";
import { requirePermission } from "../../../../middlewares/rbac.middleware";
import { PERMISSIONS } from "../../../../config/permissions";
import envs from "../../../../config/environment-vars";

const router = Router();

const qrService = new QrService(new RoutineRepository(), envs.FRONTEND_URL);
const qrController = new QrController(qrService);

router.get("/routine/:id", authenticateToken, requirePermission(PERMISSIONS.routines.read), (req, res) =>
    qrController.getRoutineQr(req, res)
);

export default router;
