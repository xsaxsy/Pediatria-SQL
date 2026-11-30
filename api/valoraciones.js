import { randomUUID } from "node:crypto";
import { enTransaccion } from "../src/backend/config/database.js";
import { guardarRespuestas } from "../src/backend/repositories/expedienteRepository.js";
import { autorizarRoles } from "../src/backend/validators/authMiddleware.js";
import { obtenerIdAlumno } from "../src/backend/validators/alumnoSesionValidator.js";

// Los índices únicos de Oracle arbitran altas simultáneas del mismo catálogo.
async function encontrarOCrear(buscar, insertar) {
    const [existente] = await buscar();
    if (existente) return existente;
    try {
        await insertar();
    } catch (error) {
        if (error.errorNum !== 1) throw error;
        const [creado] = await buscar();
        if (!creado) throw error;
        return creado;
    }
    const [creado] = await buscar();
    return creado;
}

function prepararSecciones(secciones, etiquetas, tipos) {
    return Object.keys(secciones).sort().map((nombre) => ({
        nombre,
        preguntas: Object.keys(secciones[nombre]).sort().map((clave) => {
            const enunciado = typeof etiquetas[clave] === "string" ? etiquetas[clave] : clave;
            const tipo = typeof tipos[clave] === "string" && tipos[clave] ? tipos[clave] : "text";
            const entrada = secciones[nombre][clave];
            const seleccion = tipo === "select" && typeof entrada === "string" ? [entrada]
                : tipo === "multiple" && Array.isArray(entrada) ? entrada : [];
            const opciones = [...new Set(seleccion.filter((opcion) => typeof opcion === "string" && opcion !== ""))];
            const valor = typeof entrada === "string" ? entrada : JSON.stringify(entrada);
            return { enunciado, tipo, valor, opciones };
        })
    }));
}

async function catalogarRespuestas(sql, secciones) {
    const filas = [];
    for (const [indiceSeccion, { nombre, preguntas }] of secciones.entries()) {
        const { id_seccion } = await encontrarOCrear(
            () => sql`SELECT id_seccion FROM seccion WHERE nombre = ${nombre}`,
            () => sql`INSERT INTO seccion (nombre, orden) VALUES (${nombre}, ${indiceSeccion + 1})`
        );
        for (const [indicePregunta, { enunciado, tipo, valor, opciones }] of preguntas.entries()) {
            const { id_pregunta, tipo_respuesta } = await encontrarOCrear(
                () => sql`SELECT id_pregunta, tipo_respuesta FROM pregunta
                    WHERE id_seccion = ${id_seccion} AND enunciado = ${enunciado}`,
                () => sql`INSERT INTO pregunta (id_seccion, enunciado, tipo_respuesta, orden)
                    VALUES (${id_seccion}, ${enunciado}, ${tipo}, ${indicePregunta + 1})`
            );
            if (tipo_respuesta !== tipo) {
                await sql`UPDATE pregunta SET tipo_respuesta = ${tipo} WHERE id_pregunta = ${id_pregunta}`;
            }
            if (tipo !== "select" && tipo !== "multiple") {
                filas.push({ id_pregunta, valor });
            }
            for (const [indiceOpcion, texto] of opciones.entries()) {
                const orden = indiceOpcion + 1;
                const { id_opcion, orden: ordenActual } = await encontrarOCrear(
                    () => sql`SELECT id_opcion, orden FROM opcion_respuesta
                        WHERE id_pregunta = ${id_pregunta} AND texto = ${texto}`,
                    () => sql`INSERT INTO opcion_respuesta (id_pregunta, texto, orden)
                        VALUES (${id_pregunta}, ${texto}, ${orden})`
                );
                if (orden !== ordenActual) {
                    await sql`UPDATE opcion_respuesta SET orden = ${orden} WHERE id_opcion = ${id_opcion}`;
                }
                filas.push({ id_opcion });
            }
        }
    }
    return filas;
}

export function crearHandlerValoraciones(autorizar = autorizarRoles, transaccion = enTransaccion) {
    return async function handler(req, res) {
        res.setHeader("Cache-Control", "private, no-store");
        res.setHeader("Vary", "Cookie");
        if (req.method !== "POST") {
            res.setHeader("Allow", "POST");
            return res.status(405).json({ success: false, message: "Método no permitido" });
        }

        try {
            const sesion = await autorizar(req, res, ["Alumno"]);
            if (!sesion) return;
            const idUsuario = obtenerIdAlumno(sesion);

            const {
                pacienteNombre,
                tutorNombre,
                tutorParentesco,
                tutorTelefono,
                fechaValoracion,
                fechaNacimiento,
                sexo,
                domicilio,
                respuestasPorSeccion,
                etiquetas = {},
                tiposRespuesta = {}
            } = req.body ?? {};

            const seccionesValidas = respuestasPorSeccion &&
                typeof respuestasPorSeccion === "object" &&
                !Array.isArray(respuestasPorSeccion) &&
                Object.keys(respuestasPorSeccion).length > 0 &&
                Object.values(respuestasPorSeccion).every((respuestas) =>
                    respuestas && typeof respuestas === "object" && !Array.isArray(respuestas)
                );

            if (typeof pacienteNombre !== "string" || !pacienteNombre.trim() || pacienteNombre.trim().length > 150 ||
                typeof tutorNombre !== "string" || !tutorNombre.trim() || tutorNombre.trim().length > 150 ||
                typeof tutorParentesco !== "string" || !tutorParentesco.trim() || tutorParentesco.length > 50 ||
                typeof tutorTelefono !== "string" || !tutorTelefono.trim() || tutorTelefono.length > 20 ||
                typeof fechaValoracion !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(fechaValoracion) ||
                typeof fechaNacimiento !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(fechaNacimiento) ||
                typeof sexo !== "string" || !sexo.trim() || sexo.length > 20 ||
                !seccionesValidas || !etiquetas || typeof etiquetas !== "object" || Array.isArray(etiquetas) ||
                !tiposRespuesta || typeof tiposRespuesta !== "object" || Array.isArray(tiposRespuesta)) {
                return res.status(400).json({
                    success: false,
                    message: "Completa los datos del tutor, nombre del paciente, fecha de nacimiento, sexo y fecha de valoración antes de guardar."
                });
            }

            const folio = `VAL-${randomUUID().replaceAll("-", "").slice(0, 16).toUpperCase()}`;
            const secciones = prepararSecciones(respuestasPorSeccion, etiquetas, tiposRespuesta);
            if (secciones.some(({ nombre, preguntas }) => !nombre.trim() || nombre.length > 150 ||
                preguntas.some(({ enunciado, tipo, valor, opciones }) =>
                    !enunciado.trim() || Buffer.byteLength(enunciado) > 1000 || tipo.length > 50 ||
                    (tipo !== "select" && tipo !== "multiple" && Buffer.byteLength(valor ?? "") > 4000) ||
                    opciones.some((opcion) => Buffer.byteLength(opcion) > 1000)))) {
                return res.status(400).json({ success: false, message: "Una sección, pregunta o respuesta supera el tamaño permitido." });
            }

            const guardado = await transaccion(async (sql) => {
                const [ids] = await sql`SELECT seq_paciente.NEXTVAL AS id_paciente,
                    seq_valoracion.NEXTVAL AS id_valoracion, seq_tutor.NEXTVAL AS id_tutor FROM dual`;
                const { id_paciente, id_valoracion, id_tutor } = ids;
                await sql`INSERT INTO paciente (id_paciente, folio, nombre, fecha_nacimiento, sexo, domicilio)
                    VALUES (${id_paciente}, ${folio}, ${pacienteNombre.trim()}, TO_DATE(${fechaNacimiento}, 'YYYY-MM-DD'), ${sexo},
                        ${typeof domicilio === "string" ? domicilio.trim() : null})`;
                const creada = await sql`INSERT INTO valoracion (id_valoracion, id_paciente, id_usuario, fecha_valoracion)
                    SELECT ${id_valoracion}, ${id_paciente}, u.id_usuario, TO_DATE(${fechaValoracion}, 'YYYY-MM-DD')
                    FROM usuario u JOIN rol r ON r.id_rol = u.id_rol
                    WHERE u.id_usuario = ${idUsuario} AND u.activo = 1 AND r.nombre = 'Alumno'`;
                if (!creada.length) throw Object.assign(new Error("Tu cuenta ya no puede registrar valoraciones."), { status: 403 });

                await sql`INSERT INTO tutor (id_tutor, nombre, telefono)
                    VALUES (${id_tutor}, ${tutorNombre.trim()}, ${tutorTelefono.trim()})`;
                await sql`INSERT INTO paciente_tutor (id_paciente, id_tutor, tutor_principal, parentesco)
                    VALUES (${id_paciente}, ${id_tutor}, 1, ${tutorParentesco.trim()})`;

                const filas = await catalogarRespuestas(sql, secciones);
                return { id_paciente, id_valoracion, respuestas_guardadas: await guardarRespuestas(sql, id_valoracion, filas) };
            });

            return res.status(201).json({
                success: true,
                message: "Valoración guardada correctamente.",
                paciente: { id_paciente: guardado.id_paciente, folio },
                id_valoracion: guardado.id_valoracion,
                respuestas_guardadas: guardado.respuestas_guardadas
            });
        } catch (error) {
            if ([401, 403].includes(error.status)) {
                return res.status(error.status).json({ success: false, message: error.message });
            }
            console.error("Error al guardar valoración:", error.code ?? "Error de servidor");
            const esquemaPendiente = [904, 942, 2289].includes(error.errorNum);
            return res.status(esquemaPendiente ? 503 : 500).json({
                success: false,
                message: esquemaPendiente
                    ? "Falta instalar el esquema de Oracle en 3FN y activar el backend."
                    : "No se pudo guardar la valoración. Inténtalo de nuevo y, si persiste, contacta al administrador."
            });
        }
    };
}

export default crearHandlerValoraciones();
