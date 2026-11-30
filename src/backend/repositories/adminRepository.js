import { enTransaccion, obtenerSql } from "../config/database.js";

export async function esAdministradorActivo(id) {
    const filas = await obtenerSql()`SELECT u.id_usuario FROM usuario u JOIN rol r ON r.id_rol = u.id_rol
        WHERE u.id_usuario = ${id} AND u.activo = 1 AND r.nombre = 'Administrativo'`;
    return filas.length === 1;
}

export function guardarDocenteAdmin(actor, datos, hash, sql = obtenerSql()) {
    return sql`INSERT INTO usuario (id_rol, nombre, correo, password_hash, activo)
        SELECT r.id_rol, ${datos.nombre}, ${datos.correo}, ${hash}, ${datos.activo}
        FROM rol r WHERE r.nombre = 'Docente'
        AND EXISTS (SELECT 1 FROM usuario a JOIN rol ar ON ar.id_rol = a.id_rol
            WHERE a.id_usuario = ${actor} AND a.activo = 1 AND ar.nombre = 'Administrativo')`;
}

export async function cambiarEstadoAdmin(actor, recurso, id, datos, sql = obtenerSql()) {
    if (recurso === "grupos") return sql`UPDATE grupo SET activo = ${datos.activo}
        WHERE id_grupo = ${id} AND TO_CHAR(version_fila) = ${datos.version}
        AND EXISTS (SELECT 1 FROM usuario a JOIN rol ar ON ar.id_rol = a.id_rol
            WHERE a.id_usuario = ${actor} AND a.activo = 1 AND ar.nombre = 'Administrativo')`;
    if (recurso !== "alumnos") throw Object.assign(new Error("Apartado inválido."), { status: 400 });
    return sql`UPDATE usuario u SET activo = ${datos.activo}
        WHERE u.id_usuario = ${id} AND TO_CHAR(u.version_fila) = ${datos.version}
        AND EXISTS (SELECT 1 FROM rol r WHERE r.id_rol = u.id_rol AND r.nombre = 'Alumno')
        AND EXISTS (SELECT 1 FROM usuario a JOIN rol ar ON ar.id_rol = a.id_rol
            WHERE a.id_usuario = ${actor} AND a.activo = 1 AND ar.nombre = 'Administrativo')`;
}

export async function listarGruposAdmin() {
    const filas = await obtenerSql()`SELECT g.id_grupo, g.nombre, g.periodo, g.activo, TO_CHAR(g.version_fila) AS version,
        (SELECT COUNT(*) FROM usuario u JOIN rol r ON r.id_rol = u.id_rol
         WHERE u.id_grupo = g.id_grupo AND r.nombre = 'Alumno') AS alumnos
        FROM grupo g ORDER BY g.periodo DESC, g.nombre, g.id_grupo`;
    return filas.map((fila) => ({ ...fila, activo: Boolean(fila.activo) }));
}

export async function listarAlumnosAdmin({ buscar, grupo, estado, pagina }) {
    const patron = `%${buscar.replace(/[\\%_]/g, "\\$&")}%`;
    const offset = (pagina - 1) * 20;
    const filas = await obtenerSql()`
        WITH filtrados AS (
            SELECT u.id_usuario, u.nombre, u.correo, u.activo, u.id_grupo,
                TO_CHAR(u.version_fila) AS version, g.nombre AS grupo, g.periodo,
                ROW_NUMBER() OVER (ORDER BY u.nombre, u.id_usuario) AS posicion
            FROM usuario u JOIN rol r ON r.id_rol = u.id_rol LEFT JOIN grupo g ON g.id_grupo = u.id_grupo
            WHERE r.nombre = 'Alumno'
                AND (${buscar} IS NULL OR LOWER(u.nombre) LIKE LOWER(${patron}) ESCAPE '\\'
                    OR LOWER(u.correo) LIKE LOWER(${patron}) ESCAPE '\\')
                AND (${grupo} IS NULL OR u.id_grupo = ${grupo})
                AND (${estado} IS NULL OR u.activo = ${estado})
        )
        SELECT conteo.total, f.* FROM (SELECT COUNT(*) AS total FROM filtrados) conteo
        LEFT JOIN filtrados f ON f.posicion > ${offset} AND f.posicion <= ${offset + 20}
        ORDER BY f.posicion`;
    return {
        total: filas[0].total,
        pagina,
        registros: filas.filter((fila) => fila.id_usuario != null)
            .map(({ total, posicion, activo, ...registro }) => ({ ...registro, activo: Boolean(activo) }))
    };
}

export async function guardarGrupoAdmin(actor, id, datos) {
    const sql = obtenerSql();
    if (id === null) return sql`INSERT INTO grupo (nombre, periodo, activo)
        SELECT ${datos.nombre}, ${datos.periodo}, ${datos.activo} FROM dual
        WHERE EXISTS (SELECT 1 FROM usuario u JOIN rol r ON r.id_rol = u.id_rol
            WHERE u.id_usuario = ${actor} AND u.activo = 1 AND r.nombre = 'Administrativo')`;
    return sql`UPDATE grupo SET nombre = ${datos.nombre}, periodo = ${datos.periodo}, activo = ${datos.activo}
        WHERE id_grupo = ${id} AND TO_CHAR(version_fila) = ${datos.version}
        AND EXISTS (SELECT 1 FROM usuario u JOIN rol r ON r.id_rol = u.id_rol
            WHERE u.id_usuario = ${actor} AND u.activo = 1 AND r.nombre = 'Administrativo')`;
}

export async function guardarAlumnoAdmin(actor, id, datos, hash = null) {
    return enTransaccion(async (sql) => {
        let grupoValido = datos.id_grupo == null;
        if (!grupoValido) {
            const [grupo] = await sql`SELECT activo FROM grupo WHERE id_grupo = ${datos.id_grupo} FOR UPDATE`;
            grupoValido = grupo?.activo === 1;
        }
        if (id === null) {
            if (!grupoValido) return [];
            return sql`INSERT INTO usuario (id_rol, id_grupo, nombre, correo, password_hash, activo)
                SELECT r.id_rol, ${datos.id_grupo}, ${datos.nombre}, ${datos.correo}, ${hash}, ${datos.activo}
                FROM rol r WHERE r.nombre = 'Alumno'
                AND EXISTS (SELECT 1 FROM usuario a JOIN rol ar ON ar.id_rol = a.id_rol
                    WHERE a.id_usuario = ${actor} AND a.activo = 1 AND ar.nombre = 'Administrativo')`;
        }
        return sql`UPDATE usuario u SET nombre = ${datos.nombre}, correo = ${datos.correo},
            id_grupo = ${datos.id_grupo}, activo = ${datos.activo}
            WHERE u.id_usuario = ${id} AND TO_CHAR(u.version_fila) = ${datos.version}
            AND EXISTS (SELECT 1 FROM rol r WHERE r.id_rol = u.id_rol AND r.nombre = 'Alumno')
            AND (${grupoValido} = 1 OR u.id_grupo = ${datos.id_grupo})
            AND EXISTS (SELECT 1 FROM usuario a JOIN rol ar ON ar.id_rol = a.id_rol
                WHERE a.id_usuario = ${actor} AND a.activo = 1 AND ar.nombre = 'Administrativo')`;
    });
}
