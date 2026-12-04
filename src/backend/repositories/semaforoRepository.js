import { PREGUNTAS_SEMAFORO } from "../config/criteriosSemaforo.js";

/**
 * Lee una valoración únicamente para su alumno propietario. Las preguntas se
 * resuelven por sección y etiqueta; los IDs Oracle solo sirven dentro del JOIN.
 */
export async function consultarRespuestasParaSemaforo(idUsuario, idValoracion, sql) {
    const ejecutarSql = sql ?? (await import("../config/database.js")).obtenerSql();
    const filas = await ejecutarSql`
        WITH criterios AS (
            SELECT ${"vacunacion"} AS campo, ${PREGUNTAS_SEMAFORO.vacunacion.seccion} AS seccion,
                ${PREGUNTAS_SEMAFORO.vacunacion.pregunta} AS pregunta,
                ${PREGUNTAS_SEMAFORO.vacunacion.tipo} AS tipo FROM dual
            UNION ALL
            SELECT ${"caries"}, ${PREGUNTAS_SEMAFORO.caries.seccion},
                ${PREGUNTAS_SEMAFORO.caries.pregunta}, ${PREGUNTAS_SEMAFORO.caries.tipo} FROM dual
            UNION ALL
            SELECT ${"datosIntestinalesEstrenimiento"}, ${PREGUNTAS_SEMAFORO.datosIntestinalesEstrenimiento.seccion},
                ${PREGUNTAS_SEMAFORO.datosIntestinalesEstrenimiento.pregunta},
                ${PREGUNTAS_SEMAFORO.datosIntestinalesEstrenimiento.tipo} FROM dual
            UNION ALL
            SELECT ${"datosIntestinalesNoHallazgos"}, ${PREGUNTAS_SEMAFORO.datosIntestinalesNoHallazgos.seccion},
                ${PREGUNTAS_SEMAFORO.datosIntestinalesNoHallazgos.pregunta},
                ${PREGUNTAS_SEMAFORO.datosIntestinalesNoHallazgos.tipo} FROM dual
            UNION ALL
            SELECT ${"evacuacionCaracteristicas"}, ${PREGUNTAS_SEMAFORO.evacuacionCaracteristicas.seccion},
                ${PREGUNTAS_SEMAFORO.evacuacionCaracteristicas.pregunta},
                ${PREGUNTAS_SEMAFORO.evacuacionCaracteristicas.tipo} FROM dual
        )
        SELECT v.id_valoracion, c.campo, c.seccion AS seccion_esperada,
            c.pregunta AS pregunta_esperada, c.tipo AS tipo_esperado,
            q.id_pregunta, q.enunciado AS pregunta, q.tipo_respuesta AS tipo, rd.valor
        FROM valoracion v
        CROSS JOIN criterios c
        LEFT JOIN seccion s ON s.nombre = c.seccion
        LEFT JOIN pregunta q ON q.id_seccion = s.id_seccion AND q.enunciado = c.pregunta
        LEFT JOIN respuesta_detalle rd
            ON rd.id_valoracion = v.id_valoracion AND rd.id_pregunta = q.id_pregunta
        WHERE v.id_valoracion = ${idValoracion} AND v.id_usuario = ${idUsuario}
        ORDER BY c.campo, q.id_pregunta, rd.id_respuesta
    `;
    if (!filas.length) return null;

    const respuestas = Object.fromEntries(Object.keys(PREGUNTAS_SEMAFORO).map((campo) => [campo, {
        preguntaEsperada: PREGUNTAS_SEMAFORO[campo].pregunta,
        seccionEsperada: PREGUNTAS_SEMAFORO[campo].seccion,
        tipoEsperado: PREGUNTAS_SEMAFORO[campo].tipo,
        preguntas: []
    }]));

    for (const fila of filas) {
        if (fila.id_pregunta == null) continue;
        const conjunto = respuestas[fila.campo];
        let pregunta = conjunto.preguntas.find((item) => item.id === fila.id_pregunta);
        if (!pregunta) {
            pregunta = { id: fila.id_pregunta, etiqueta: fila.pregunta, tipo: fila.tipo, valores: [] };
            conjunto.preguntas.push(pregunta);
        }
        if (fila.valor != null && String(fila.valor).trim() !== "") pregunta.valores.push(String(fila.valor).trim());
    }

    return { id_valoracion: filas[0].id_valoracion, respuestas };
}
