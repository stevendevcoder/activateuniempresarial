/**
 * Servicio de generación de códigos QR.
 *
 * El QR es el puente entre el escritorio y el celular: un trabajador que ve una
 * rutina en la pantalla grande la escanea y la abre en su teléfono. Por eso el
 * contenido es siempre un enlace del frontend, nunca texto libre.
 *
 * La generación es local (librería `qrcode`): no se envía ningún dato del
 * trabajador a un servicio externo.
 */
import QRCode from "qrcode";
import { AppError } from "../../../middlewares/error.middleware";
import { RoutineRepository } from "../../routines/infrastructure/persistence/routine.repository";

/** QR listo para el cliente: el texto codificado y la imagen como data URL. */
export interface QrResult {
    /** Contenido exacto codificado en el QR. */
    text: string;
    /** Imagen PNG en base64, lista para un `<img [src]>`. */
    dataUrl: string;
}

/** Ancho de la imagen en píxeles. 320 se ve nítido en móvil sin pesar de más. */
const QR_WIDTH = 320;

export class QrService {
    /**
     * @param routines - Repositorio para validar que la rutina exista.
     * @param frontendUrl - Origen público del frontend; lo inyecta la ruta desde la configuración.
     */
    constructor(
        private readonly routines: RoutineRepository,
        private readonly frontendUrl: string
    ) {}

    /**
     * Genera el QR que abre una rutina en el frontend.
     * @param id - Identificador de la rutina.
     * @throws AppError 404 si la rutina no existe.
     */
    async routineQr(id: number): Promise<QrResult> {
        const routine = await this.routines.findById(id);
        if (!routine) {
            throw new AppError(404, "RUTINA_NO_ENCONTRADA", "La rutina no existe");
        }

        // Se quita la barra final para no generar "//app/rutinas/1".
        const base = this.frontendUrl.replace(/\/+$/, "");
        const text = `${base}/app/rutinas/${id}`;

        const dataUrl = await QRCode.toDataURL(text, {
            errorCorrectionLevel: "M",
            width: QR_WIDTH,
            margin: 2,
        });

        return { text, dataUrl };
    }
}
