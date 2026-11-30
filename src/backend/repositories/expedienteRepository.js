import { enTransaccion, obtenerSql } from "../config/database.js";

export async function listarExpedientes(idUsuario, filtros, sql = obtenerSql(), rol = "Alumno") {
    const { buscar, sexo, estado, estadoCalificacion = "", desde, hasta, limite, offset, alumno = "", idAlumno = "" } = filtros;
    const patronAlumno = `%${alumno.replace(/[\\%_]/g, "\\$&")}%`;
    const patron = `%${buscar.replace(/[\\%_]/g, "\\$&")}%`;
    const filas = await sql`
        WITH filtradas AS (
            SELECT v.id_valoracion, p.id_paciente, p.folio, p.nombre,
                TO_CHAR(p.fecha_nacimiento, 'YYYY-MM-DD') AS fecha_nacimiento, p.sexo,
                TO_CHAR(v.fecha_valoracion, 'YYYY-MM-DD') AS fecha_valoracion, v.estado, v.calificacion,
                (SELECT AVG(v2.calificacion) FROM valoracion v2 WHERE v2.id_usuario = v.id_usuario) AS promedio_alumno,
                alumno.id_usuario AS id_alumno, alumno.nombre AS alumno, alumno.correo AS correo_alumno,
                ROW_NUMBER() OVER (ORDER BY v.fecha_valoracion DESC, v.id_valoracion DESC) AS posicion
            FROM valoracion v
            JOIN paciente p ON p.id_paciente = v.id_paciente
            JOIN usuario alumno ON alumno.id_usuario = v.id_usuario
            WHERE (${rol} = 'Docente' OR v.id_usuario = ${idUsuario})
                AND EXISTS (SELECT 1 FROM usuario u JOIN rol r ON r.id_rol = u.id_rol
                    WHERE u.id_usuario = ${idUsuario} AND u.activo = 1
                        AND r.nombre = ${rol} AND r.nombre IN ('Alumno', 'Docente'))
                AND (${idAlumno} IS NULL OR v.id_usuario = TO_NUMBER(${idAlumno}))
                AND (${alumno} IS NULL OR LOWER(alumno.nombre) LIKE LOWER(${patronAlumno}) ESCAPE '\\'
                    OR LOWER(alumno.correo) LIKE LOWER(${patronAlumno}) ESCAPE '\\')
                AND (${buscar} IS NULL OR LOWER(p.nombre) LIKE LOWER(${patron}) ESCAPE '\\'
                    OR LOWER(p.folio) LIKE LOWER(${patron}) ESCAPE '\\')
                AND (${sexo} IS NULL OR p.sexo = ${sexo})
                AND (${estado} IS NULL OR v.estado = ${estado})
                AND (${estadoCalificacion} IS NULL OR (${estadoCalificacion} = 'calificado' AND v.calificacion IS NOT NULL)
                    OR (${estadoCalificacion} = 'pendiente' AND v.calificacion IS NULL))
                AND (${desde} IS NULL OR v.fecha_valoracion >= TO_DATE(${desde}, 'YYYY-MM-DD'))
                AND (${hasta} IS NULL OR TRUNC(v.fecha_valoracion) <= TO_DATE(${hasta}, 'YYYY-MM-DD'))
        )
        SELECT conteo.total, f.* FROM (SELECT COUNT(*) AS total FROM filtradas) conteo
        LEFT JOIN filtradas f ON f.posicion > ${offset} AND f.posicion <= ${offset + limite}
        ORDER BY f.posicion
    `;
    return {
        total: filas[0].total,
        registros: filas.filter((fila) => fila.id_valoracion != null)
            .map(({ total, posicion, ...registro }) => registro)
    };
}

export async function consultarValoracion(idUsuario, idValoracion, sql, rol = "Alumno") {
    if (!sql) {
        return enTransaccion((tx) => consultarValoracion(idUsuario, idValoracion, tx, rol), { soloLectura: true });
    }

    const [expediente] = await sql`
        SELECT v.id_valoracion, TO_CHAR(v.version_fila) AS version,
            TO_CHAR(v.fecha_valoracion, 'YYYY-MM-DD') AS fecha_valoracion, v.estado, v.nivel_riesgo,
            v.observaciones_supervisor, v.calificacion,
            (SELECT AVG(v2.calificacion) FROM valoracion v2 WHERE v2.id_usuario = v.id_usuario) AS promedio_alumno,
            alumno.nombre AS alumno, alumno.correo AS correo_alumno,
            p.id_paciente, p.folio, p.nombre,
            TO_CHAR(p.fecha_nacimiento, 'YYYY-MM-DD') AS fecha_nacimiento, p.sexo, p.domicilio
        FROM valoracion v JOIN paciente p ON p.id_paciente = v.id_paciente
        JOIN usuario alumno ON alumno.id_usuario = v.id_usuario
        WHERE v.id_valoracion = ${idValoracion} AND (${rol} = 'Docente' OR v.id_usuario = ${idUsuario})
            AND EXISTS (SELECT 1 FROM usuario u JOIN rol r ON r.id_rol = u.id_rol
                WHERE u.id_usuario = ${idUsuario} AND u.activo = 1
                    AND r.nombre = ${rol} AND r.nombre IN ('Alumno', 'Docente'))
    `;
    if (expediente?.id_paciente == null) return null;

    const tutores = await sql`
        SELECT t.nombre, pt.parentesco, t.telefono, pt.tutor_principal AS principal
        FROM paciente_tutor pt JOIN tutor t ON t.id_tutor = pt.id_tutor
        WHERE pt.id_paciente = ${expediente.id_paciente}
        ORDER BY pt.tutor_principal DESC, t.id_tutor
    `;
    const respuestas = await sql`
        SELECT s.nombre AS seccion, q.enunciado AS pregunta, q.id_pregunta, q.tipo_respuesta AS tipo, rp.valor
        FROM respuesta_detalle rp JOIN pregunta q ON q.id_pregunta = rp.id_pregunta
        JOIN seccion s ON s.id_seccion = q.id_seccion
        WHERE rp.id_valoracion = ${idValoracion}
        ORDER BY s.orden, s.id_seccion, q.orden, q.id_pregunta, rp.id_respuesta
    `;
    const opciones = await sql`
        SELECT op.id_pregunta, op.id_opcion, op.texto FROM opcion_respuesta op
        WHERE EXISTS (SELECT 1 FROM respuesta_detalle rp
            WHERE rp.id_valoracion = ${idValoracion} AND rp.id_pregunta = op.id_pregunta)
        ORDER BY op.orden, op.id_opcion
    `;
    const opcionesPorPregunta = new Map();
    for (const { id_pregunta, ...opcion } of opciones) {
        if (!opcionesPorPregunta.has(id_pregunta)) opcionesPorPregunta.set(id_pregunta, []);
        opcionesPorPregunta.get(id_pregunta).push(opcion);
    }
    return {
        ...expediente,
        tutores: tutores.map((tutor) => ({ ...tutor, principal: Boolean(tutor.principal) })),
        respuestas: respuestas.map((respuesta) => ({
            ...respuesta,
            opciones: opcionesPorPregunta.get(respuesta.id_pregunta) ?? []
        }))
    };
}

export async function guardarRespuestas(sql, idValoracion, filas) {
    for (const fila of filas) {
        if (fila.id_opcion == null) {
            await sql`INSERT INTO respuesta_valor (id_valoracion, id_pregunta, valor)
                VALUES (${idValoracion}, ${fila.id_pregunta}, ${fila.valor})`;
        } else {
            await sql`INSERT INTO respuesta_opcion (id_valoracion, id_opcion)
                VALUES (${idValoracion}, ${fila.id_opcion})`;
        }
    }
    return filas.length;
}

export async function modificarValoracion(idUsuario, idValoracion, datos, sql, rol = "Alumno") {
    if (!sql) return enTransaccion((tx) => modificarValoracion(idUsuario, idValoracion, datos, tx, rol));

    const filas = await sql`
        UPDATE valoracion v SET fecha_valoracion = TO_DATE(${datos.fecha}, 'YYYY-MM-DD')
        WHERE v.id_valoracion = ${idValoracion} AND (${rol} = 'Docente' OR v.id_usuario = ${idUsuario})
            AND TO_CHAR(v.version_fila) = ${datos.version}
            AND EXISTS (SELECT 1 FROM usuario u JOIN rol r ON r.id_rol = u.id_rol
                WHERE u.id_usuario = ${idUsuario} AND u.activo = 1
                    AND r.nombre = ${rol} AND r.nombre IN ('Alumno', 'Docente'))
    `;
    if (!filas.length) return null;

    await sql`DELETE FROM respuesta_valor WHERE id_valoracion = ${idValoracion}`;
    await sql`DELETE FROM respuesta_opcion WHERE id_valoracion = ${idValoracion}`;
    const respuestas = datos.filas.map((fila) => ({
        ...fila,
        valor: fila.respuesta_numero == null ? fila.respuesta_texto : String(fila.respuesta_numero)
    }));
    return { id_valoracion: idValoracion, respuestas_guardadas: await guardarRespuestas(sql, idValoracion, respuestas) };
}

export async function eliminarValoracion(idUsuario, idValoracion, version, sql = obtenerSql(), rol = "Alumno") {
    const filas = await sql`
        DELETE FROM valoracion v
        WHERE v.id_valoracion = ${idValoracion} AND (${rol} = 'Docente' OR v.id_usuario = ${idUsuario})
            AND TO_CHAR(v.version_fila) = ${version}
            AND EXISTS (SELECT 1 FROM usuario u JOIN rol r ON r.id_rol = u.id_rol
                WHERE u.id_usuario = ${idUsuario} AND u.activo = 1
                    AND r.nombre = ${rol} AND r.nombre IN ('Alumno', 'Docente'))
    `;
    return filas.length ? { id_valoracion: idValoracion } : null;
}
