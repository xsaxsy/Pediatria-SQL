import { obtenerIdAlumno } from "../validators/alumnoSesionValidator.js";
import { semaforoConsultaService } from "../services/semaforoConsultaService.js";

export function crearControladorSemaforo({ autorizar, service = semaforoConsultaService } = {}) {
    return async function consultarSemaforo(req, res) {
        res.setHeader("Cache-Control", "private, no-store");
        res.setHeader("Vary", "Cookie");
        if (req.method !== "GET") {
            res.setHeader("Allow", "GET");
            return res.status(405).json({ success: false, message: "Método no permitido." });
        }
        try {
            const verificarPermiso = autorizar ?? (await import("../validators/authMiddleware.js")).autorizarRoles;
            const sesion = await verificarPermiso(req, res, ["Alumno"]);
            if (!sesion) return;
            const idUsuario = obtenerIdAlumno(sesion);
            const id = req.query?.idValoracion;
            if (typeof id !== "string" || !/^[1-9]\d*$/.test(id) || Number(id) > 2147483647) {
                return res.status(400).json({ success: false, message: "Identificador de valoración inválido." });
            }
            const resultado = await service.consultar(idUsuario, Number(id));
            return res.status(200).json({ success: true, ...resultado });
        } catch (error) {
            const status = [400, 401, 403, 404].includes(error.status) ? error.status
                : error.code === "DATABASE_NOT_CONFIGURED" ? 503 : 500;
            const message = [400, 401, 403, 404].includes(status) ? error.message
                : status === 503 ? "La conexión de base de datos aún no está configurada."
                    : "No se pudo recuperar el resultado del semáforo.";
            return res.status(status).json({ success: false, message });
        }
    };
}

export const consultarSemaforo = crearControladorSemaforo();
