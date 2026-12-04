import test from "node:test";
import assert from "node:assert/strict";
import { clasificarAlertas, evaluarSemaforoPersistido } from "../src/backend/services/semaforoService.js";
import { crearSemaforoConsultaService } from "../src/backend/services/semaforoConsultaService.js";
import { consultarRespuestasParaSemaforo } from "../src/backend/repositories/semaforoRepository.js";
import { crearControladorSemaforo } from "../src/backend/controllers/semaforoController.js";
import { PREGUNTAS_SEMAFORO } from "../src/backend/config/criteriosSemaforo.js";

function crearGuardadas({ vacuna = "Completo", caries = "No", estrenimiento = [], noHallazgos = [], bristol = "4" } = {}) {
    const respuestas = {};
    for (const [campo, configuracion] of Object.entries(PREGUNTAS_SEMAFORO)) {
        const valor = ({ vacunacion: vacuna, caries, datosIntestinalesEstrenimiento: estrenimiento,
            datosIntestinalesNoHallazgos: noHallazgos, evacuacionCaracteristicas: bristol })[campo];
        respuestas[campo] = {
            preguntaEsperada: configuracion.pregunta,
            seccionEsperada: configuracion.seccion,
            tipoEsperado: configuracion.tipo,
            preguntas: [{
                id: campo,
                etiqueta: configuracion.pregunta,
                tipo: configuracion.tipo,
                valores: valor == null ? [] : Array.isArray(valor) ? valor : [valor]
            }]
        };
    }
    return respuestas;
}

function respuesta() {
    return {
        headers: {}, code: null, body: null,
        setHeader(key, value) { this.headers[key] = value; },
        status(code) { this.code = code; return this; },
        json(body) { this.body = body; return this; }
    };
}

test("reglas provisionales activan solo incompleto, caries afirmativa y estreñimiento", () => {
    const completo = evaluarSemaforoPersistido(crearGuardadas());
    assert.equal(completo.nivel, "verde");
    assert.equal(completo.totalAlertas, 0);

    for (const datos of [
        { vacuna: "Incompleto" }, { caries: "Sí" },
        { estrenimiento: ["Estreñimiento"], noHallazgos: [] }
    ]) {
        const resultado = evaluarSemaforoPersistido(crearGuardadas(datos));
        assert.equal(resultado.nivel, "amarillo");
        assert.equal(resultado.totalAlertas, 1);
    }
});

test("Bristol 1 o 2 complementa estreñimiento y nunca suma otra alerta", () => {
    for (const bristol of ["1", "2", "Tipo 1: bolitas duras", "Tipo 2: grumosa"]) {
        const resultado = evaluarSemaforoPersistido(crearGuardadas({ estrenimiento: ["Estreñimiento"], noHallazgos: [], bristol }));
        assert.equal(resultado.totalAlertas, 1);
        assert.match(resultado.alertas[0].informacionComplementaria, /tipo [12]/);
    }
    const sinEstreñimiento = evaluarSemaforoPersistido(crearGuardadas({ bristol: "1" }));
    assert.equal(sinEstreñimiento.totalAlertas, 0);
});

test("vacíos, desconocidos y valores no reconocidos quedan pendientes, sin inferir respuestas", () => {
    for (const vacuna of [null, "Desconocido / no verificado", "No sabe", "otra respuesta"]) {
        const resultado = evaluarSemaforoPersistido(crearGuardadas({ vacuna }));
        assert.equal(resultado.totalAlertas, 0);
        assert.ok(resultado.datosPendientes.some(({ id }) => id.startsWith("vacunacion-")));
    }
    const caries = evaluarSemaforoPersistido(crearGuardadas({ caries: null }));
    assert.equal(caries.totalAlertas, 0);
    assert.ok(caries.datosPendientes.some(({ id }) => id === "caries-sin-dato"));
    const intestinales = evaluarSemaforoPersistido(crearGuardadas({ estrenimiento: [], noHallazgos: [] }));
    assert.equal(intestinales.totalAlertas, 0);
    assert.ok(intestinales.datosPendientes.some(({ id }) => id === "datosIntestinalesEstrenimiento-sin-seleccion"));
    assert.ok(intestinales.datosPendientes.some(({ id }) => id === "datosIntestinalesNoHallazgos-sin-seleccion"));
    const noHallazgos = evaluarSemaforoPersistido(crearGuardadas({ estrenimiento: [], noHallazgos: ["No hallazgos"] }));
    assert.equal(noHallazgos.totalAlertas, 0);
    assert.ok(!noHallazgos.alertas.some(({ id }) => id === "eliminacion-estrenimiento"));
    assert.ok(noHallazgos.datosPendientes.some(({ id }) => id === "datosIntestinalesEstrenimiento-sin-seleccion"));
});

test("preguntas ausentes, duplicadas o de tipo inesperado se reportan y no se evalúan", () => {
    const ausente = crearGuardadas({ vacuna: "Incompleto" });
    ausente.vacunacion.preguntas = [];
    const sinPregunta = evaluarSemaforoPersistido(ausente);
    assert.equal(sinPregunta.totalAlertas, 0);
    assert.equal(sinPregunta.problemasConfiguracion[0].campo, "vacunacion");

    const duplicada = crearGuardadas({ caries: "Sí" });
    duplicada.caries.preguntas.push({ ...duplicada.caries.preguntas[0], id: "duplicada" });
    const conDuplicado = evaluarSemaforoPersistido(duplicada);
    assert.equal(conDuplicado.totalAlertas, 0);
    assert.ok(conDuplicado.problemasConfiguracion.some(({ campo }) => campo === "caries"));

    const ausenteIntestinal = crearGuardadas({ estrenimiento: ["Estreñimiento"], noHallazgos: [] });
    ausenteIntestinal.datosIntestinalesEstrenimiento.preguntas = [];
    const sinPreguntaIntestinal = evaluarSemaforoPersistido(ausenteIntestinal);
    assert.equal(sinPreguntaIntestinal.totalAlertas, 0);
    assert.ok(sinPreguntaIntestinal.problemasConfiguracion.some(({ campo }) => campo === "datosIntestinalesEstrenimiento"));

    const duplicadaIntestinal = crearGuardadas({ estrenimiento: ["Estreñimiento"], noHallazgos: [] });
    duplicadaIntestinal.datosIntestinalesEstrenimiento.preguntas.push({
        ...duplicadaIntestinal.datosIntestinalesEstrenimiento.preguntas[0], id: "duplicada"
    });
    const conDuplicadoIntestinal = evaluarSemaforoPersistido(duplicadaIntestinal);
    assert.equal(conDuplicadoIntestinal.totalAlertas, 0);
    assert.ok(conDuplicadoIntestinal.problemasConfiguracion.some(({ campo }) => campo === "datosIntestinalesEstrenimiento"));

    const tipoIncorrecto = crearGuardadas({ estrenimiento: ["Estreñimiento"], noHallazgos: [] });
    tipoIncorrecto.datosIntestinalesEstrenimiento.preguntas[0].tipo = "select";
    const conTipoIncorrecto = evaluarSemaforoPersistido(tipoIncorrecto);
    assert.equal(conTipoIncorrecto.totalAlertas, 0);
    assert.ok(conTipoIncorrecto.problemasConfiguracion.some(({ campo }) => campo === "datosIntestinalesEstrenimiento"));

    const noHallazgosAusente = crearGuardadas({ estrenimiento: ["Estreñimiento"], noHallazgos: [] });
    noHallazgosAusente.datosIntestinalesNoHallazgos.preguntas = [];
    const noHallazgosSinPregunta = evaluarSemaforoPersistido(noHallazgosAusente);
    assert.equal(noHallazgosSinPregunta.totalAlertas, 0);
    assert.ok(noHallazgosSinPregunta.problemasConfiguracion.some(({ campo }) => campo === "datosIntestinalesNoHallazgos"));

    const noHallazgosDuplicado = crearGuardadas({ estrenimiento: ["Estreñimiento"], noHallazgos: [] });
    noHallazgosDuplicado.datosIntestinalesNoHallazgos.preguntas.push({
        ...noHallazgosDuplicado.datosIntestinalesNoHallazgos.preguntas[0], id: "duplicada"
    });
    const noHallazgosConDuplicado = evaluarSemaforoPersistido(noHallazgosDuplicado);
    assert.equal(noHallazgosConDuplicado.totalAlertas, 0);
    assert.ok(noHallazgosConDuplicado.problemasConfiguracion.some(({ campo }) => campo === "datosIntestinalesNoHallazgos"));
});

test("respuestas únicas múltiples o contradictorias no se interpretan silenciosamente", () => {
    const multiples = crearGuardadas({ vacuna: "Incompleto" });
    multiples.vacunacion.preguntas[0].valores.push("Completo");
    const vacunaAmbigua = evaluarSemaforoPersistido(multiples);
    assert.equal(vacunaAmbigua.totalAlertas, 0);
    assert.ok(vacunaAmbigua.problemasConfiguracion.some(({ campo }) => campo === "vacunacion"));

    const variasOpciones = crearGuardadas({ estrenimiento: ["Estreñimiento", "otra opción"], noHallazgos: [] });
    const opcionIntestinalAmbigua = evaluarSemaforoPersistido(variasOpciones);
    assert.equal(opcionIntestinalAmbigua.totalAlertas, 0);
    assert.ok(opcionIntestinalAmbigua.problemasConfiguracion.some(({ campo }) => campo === "datosIntestinalesEstrenimiento"));

    const contradictoria = evaluarSemaforoPersistido(crearGuardadas({
        estrenimiento: ["Estreñimiento"], noHallazgos: ["No hallazgos"]
    }));
    assert.equal(contradictoria.totalAlertas, 0);
    assert.ok(contradictoria.conflictosDatos.some(({ id }) => id === "eliminacion-selecciones-contradictorias"));
});

test("clasificación conserva los límites solicitados", () => {
    assert.equal(clasificarAlertas([]).nivel, "verde");
    assert.equal(clasificarAlertas([{}]).nivel, "amarillo");
    assert.equal(clasificarAlertas([{}, {}, {}]).nivel, "amarillo");
    assert.equal(clasificarAlertas([{}, {}, {}, {}]).nivel, "rojo");
});

test("repositorio Oracle usa respuesta_detalle, sección y etiqueta, con propietario en SQL", async () => {
    let texto, valores;
    const sql = async (fragmentos, ...binds) => {
        texto = fragmentos.join("?");
        valores = binds;
        return [
            { id_valoracion: 12, campo: "vacunacion", id_pregunta: 4, pregunta: "Esquema de vacunación", tipo: "select", valor: "Incompleto" },
            { id_valoracion: 12, campo: "caries", id_pregunta: 5, pregunta: "¿Presenta caries?", tipo: "select", valor: "Sí" },
            { id_valoracion: 12, campo: "datosIntestinalesEstrenimiento", id_pregunta: 6, pregunta: "Datos intestinales · estrenimiento", tipo: "multiple", valor: "Estreñimiento" },
            { id_valoracion: 12, campo: "datosIntestinalesNoHallazgos", id_pregunta: 7, pregunta: "Datos intestinales · no hallazgos", tipo: "multiple", valor: null },
            { id_valoracion: 12, campo: "evacuacionCaracteristicas", id_pregunta: 8, pregunta: "Escala de Bristol", tipo: "select", valor: "2" }
        ];
    };
    const resultado = await consultarRespuestasParaSemaforo(8, 12, sql);
    assert.match(texto, /LEFT JOIN respuesta_detalle rd\s+ON/);
    assert.match(texto, /q\.id_seccion = s\.id_seccion AND q\.enunciado = c\.pregunta/);
    assert.match(texto, /v\.id_valoracion = \? AND v\.id_usuario = \?/);
    assert.ok(valores.includes(8));
    assert.ok(valores.includes(12));
    assert.ok(valores.includes("Datos intestinales · estrenimiento"));
    assert.ok(valores.includes("Datos intestinales · no hallazgos"));
    assert.equal(resultado.respuestas.datosIntestinalesEstrenimiento.preguntas[0].valores[0], "Estreñimiento");
    assert.deepEqual(resultado.respuestas.datosIntestinalesNoHallazgos.preguntas[0].valores, []);
    assert.equal(resultado.respuestas.evacuacionCaracteristicas.preguntas[0].valores[0], "2");
});

test("repositorio devuelve null si la valoración no pertenece al alumno", async () => {
    const sql = async () => [];
    assert.equal(await consultarRespuestasParaSemaforo(8, 12, sql), null);
});

test("servicio convierte valoración inexistente o ajena en 404 y calcula el resultado propio", async () => {
    const service = crearSemaforoConsultaService(async (usuario, id) =>
        usuario === 8 && id === 12
            ? { id_valoracion: 12, respuestas: crearGuardadas({ caries: "Sí" }) }
            : null);
    const resultado = await service.consultar(8, 12);
    assert.equal(resultado.idValoracion, 12);
    assert.equal(resultado.semaforo.totalAlertas, 1);
    await assert.rejects(service.consultar(7, 12), { status: 404 });
});

test("controlador exige alumno, valida ID y aplica control de acceso antes del servicio", async () => {
    let consultas = 0;
    const service = { async consultar(usuario, id) { consultas++; return { idValoracion: id, usuario }; } };
    const handler = crearControladorSemaforo({
        autorizar: async (_req, _res, roles) => {
            assert.deepEqual(roles, ["Alumno"]);
            return { id_usuario: 8, rol: "Alumno" };
        },
        service
    });
    for (const id of [undefined, "0", "1 OR 1=1", "2147483648"]) {
        const res = respuesta();
        await handler({ method: "GET", query: id ? { idValoracion: id } : {} }, res);
        assert.equal(res.code, 400);
    }
    const res = respuesta();
    await handler({ method: "GET", query: { idValoracion: "12" } }, res);
    assert.equal(res.code, 200);
    assert.equal(res.body.usuario, 8);
    assert.equal(consultas, 1);
    assert.equal(res.headers["Cache-Control"], "private, no-store");

    const denegado = crearControladorSemaforo({
        autorizar: async (_req, response) => {
            response.status(403).json({ success: false });
            return null;
        },
        service
    });
    const noAutorizado = respuesta();
    await denegado({ method: "GET", query: { idValoracion: "12" } }, noAutorizado);
    assert.equal(noAutorizado.code, 403);
    assert.equal(consultas, 1);
});

test("controlador rechaza métodos distintos de GET", async () => {
    const handler = crearControladorSemaforo({
        autorizar: async () => null,
        service: { async consultar() { assert.fail("no debe consultar"); } }
    });
    const res = respuesta();
    await handler({ method: "POST" }, res);
    assert.equal(res.code, 405);
    assert.equal(res.headers.Allow, "GET");
});
