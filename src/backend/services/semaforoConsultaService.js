import { consultarRespuestasParaSemaforo } from "../repositories/semaforoRepository.js";
import { evaluarSemaforoPersistido } from "./semaforoService.js";

export function crearSemaforoConsultaService(repository = consultarRespuestasParaSemaforo) {
    return {
        async consultar(idUsuario, idValoracion) {
            const guardada = await repository(idUsuario, idValoracion);
            if (!guardada) throw Object.assign(new Error("Valoración no encontrada."), { status: 404 });
            return {
                idValoracion: guardada.id_valoracion,
                semaforo: evaluarSemaforoPersistido(guardada.respuestas)
            };
        }
    };
}

export const semaforoConsultaService = crearSemaforoConsultaService();
