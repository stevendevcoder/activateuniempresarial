/**
 * Controlador HTTP del módulo de QR.
 *
 * Valida el parámetro de ruta y delega. Los errores se lanzan como `AppError`
 * y los traduce el manejador global (Express 5 propaga las promesas rechazadas).
 */
import { Request, Response } from "express";
import { QrService } from "../../application/qr.service";
import { AppError } from "../../../../middlewares/error.middleware";

export class QrController {
    constructor(private readonly qrService: QrService) {}

    /** GET /api/qr/routine/:id */
    async getRoutineQr(req: Request, res: Response): Promise<void> {
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id <= 0) {
            throw new AppError(400, "ID_INVALIDO", "El id de la rutina no es válido");
        }

        const result = await this.qrService.routineQr(id);
        res.status(200).json(result);
    }
}
