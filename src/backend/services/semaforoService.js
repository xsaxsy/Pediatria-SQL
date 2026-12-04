import {
    CRITERIOS_ALERTA_INICIALES,
    NOTA_SEMAFORO,
    PREGUNTAS_SEMAFORO,
    VALORES_VACUNACION_PENDIENTES
} from "../config/criteriosSemaforo.js";

const GRAVEDAD = { rojo: 3, amarillo: 2, verde: 1, gris: 0 };

export function normalizarValorSemaforo(valor) {
    return String(valor ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
        .toLocaleLowerCase("es-MX").replace(/[¿?¡!.,:;]/g, "").trim().replace(/\s+/g, " ");
}

export function clasificarAlertas(alertas, datosPendientes = [], problemasConfiguracion = [], conflictosDatos = []) {
    const totalAlertas = alertas.length;
    const nivel = totalAlertas === 0 ? "verde" : totalAlertas <= 3 ? "amarillo" : "rojo";
    const etiquetaNivel = nivel === "verde" ? "Verde" : nivel === "amarillo" ? "Amarillo" : "Rojo";
    const resumen = totalAlertas === 0
        ? "No se identificaron alertas con los datos disponibles."
        : `Se identificaron ${totalAlertas} ${totalAlertas === 1 ? "situación" : "situaciones"} que requieren seguimiento.`;
    return {
        nivel, etiquetaNivel, totalAlertas, resumen, alertas, datosPendientes,
        problemasConfiguracion, conflictosDatos, nota: NOTA_SEMAFORO,
        estadoReglas: "provisional_pendiente_revision_clinica",
        versionReglas: "alertas-iniciales-v1"
    };
}

function registrarProblema(campo, razon, preguntas, datosPendientes, problemasConfiguracion) {
    const esperado = PREGUNTAS_SEMAFORO[campo];
    const titulo = campo === "evacuacionCaracteristicas" ? "Escala de Bristol sin dato confiable"
        : `${esperado.pregunta} sin identificación confiable`;
    const problema = {
        campo, seccion: esperado.seccion, pregunta: esperado.pregunta, razon,
        coincidencias: preguntas.length
    };
    problemasConfiguracion.push(problema);
    datosPendientes.push({
        id: `${campo}-configuracion-pendiente`, titulo,
        explicacion: razon,
        recomendacion: "Revisar la etiqueta y sección de la pregunta en el catálogo antes de interpretar este dato."
    });
}

function obtenerPregunta(guardadas, campo, datosPendientes, problemasConfiguracion) {
    const pregunta = guardadas?.[campo];
    const coincidencias = pregunta?.preguntas ?? [];
    if (coincidencias.length !== 1) {
        registrarProblema(campo, coincidencias.length === 0
            ? "No se encontró una pregunta única para la sección y etiqueta esperadas."
            : "Hay varias preguntas que coinciden con la sección y etiqueta esperadas.",
        coincidencias, datosPendientes, problemasConfiguracion);
        return null;
    }
    const [unica] = coincidencias;
    if (unica.tipo !== pregunta.tipoEsperado) {
        registrarProblema(campo, `El tipo guardado (${unica.tipo ?? "sin tipo"}) no coincide con el tipo esperado (${pregunta.tipoEsperado}).`,
            coincidencias, datosPendientes, problemasConfiguracion);
        return null;
    }
    if (unica.tipo === "select" && unica.valores.length > 1) {
        registrarProblema(campo, "La pregunta de selección única tiene varias respuestas guardadas y no puede interpretarse con certeza.",
            coincidencias, datosPendientes, problemasConfiguracion);
        return null;
    }
    return unica;
}

function agregarPendiente(datosPendientes, id, titulo, explicacion) {
    datosPendientes.push({ id, titulo, explicacion, recomendacion: "Completar o verificar el dato con el personal de salud." });
}

function evaluarSeleccionMultiple(pregunta, campo, valorEsperado, datosPendientes, problemasConfiguracion) {
    if (!pregunta) return { evaluable: false, seleccionada: false };
    const valores = pregunta.valores.map(normalizarValorSemaforo);
    const esperado = normalizarValorSemaforo(valorEsperado);
    if (!valores.length) {
        agregarPendiente(datosPendientes, `${campo}-sin-seleccion`, `${pregunta.etiqueta} sin selección`,
            "La pregunta existe, pero no tiene una opción seleccionada; no se infiere una respuesta negativa.");
        return { evaluable: true, seleccionada: false };
    }
    if (valores.length !== 1 || valores[0] !== esperado) {
        registrarProblema(campo, valores.length > 1
            ? "La pregunta múltiple contiene varias filas seleccionadas y no puede interpretarse con certeza."
            : `El valor seleccionado (${pregunta.valores[0]}) no coincide con la opción esperada (${valorEsperado}).`,
        [pregunta], datosPendientes, problemasConfiguracion);
        return { evaluable: false, seleccionada: false };
    }
    return { evaluable: true, seleccionada: true };
}

export function evaluarSemaforoPersistido(respuestasGuardadas) {
    const alertas = [];
    const datosPendientes = [];
    const problemasConfiguracion = [];
    const conflictosDatos = [];
    const preguntas = {};

    for (const campo of Object.keys(PREGUNTAS_SEMAFORO)) {
        preguntas[campo] = obtenerPregunta(respuestasGuardadas, campo, datosPendientes, problemasConfiguracion);
    }

    const vacuna = preguntas.vacunacion?.valores.map(normalizarValorSemaforo) ?? [];
    if (!preguntas.vacunacion) {
        // La ausencia de configuración ya se reportó como pendiente explícita.
    } else if (vacuna.includes("incompleto")) {
        alertas.push({ ...CRITERIOS_ALERTA_INICIALES[0] });
    } else if (!vacuna.length) {
        agregarPendiente(datosPendientes, "vacunacion-sin-dato", "Esquema de vacunación sin dato",
            "No se encontró una respuesta guardada; no se cuenta como alerta.");
    } else if (vacuna.some((valor) => VALORES_VACUNACION_PENDIENTES.includes(valor)) ||
        vacuna.some((valor) => !["completo", "incompleto"].includes(valor))) {
        agregarPendiente(datosPendientes, "vacunacion-por-verificar", "Esquema de vacunación por verificar",
            "La respuesta guardada es desconocida o no reconocida; no se cuenta como incompleto.");
    }

    const caries = preguntas.caries?.valores.map(normalizarValorSemaforo) ?? [];
    if (preguntas.caries) {
        if (caries.some((valor) => ["si", "verdadero", "true"].includes(valor))) {
            alertas.push({ ...CRITERIOS_ALERTA_INICIALES[1] });
        }
        if (!caries.length) {
            agregarPendiente(datosPendientes, "caries-sin-dato", "Salud bucal sin dato",
                "No se encontró una respuesta guardada; no se asume una respuesta negativa.");
        } else if (caries.some((valor) => !["si", "no", "verdadero", "true", "falso", "false"].includes(valor))) {
            agregarPendiente(datosPendientes, "caries-por-verificar", "Respuesta sobre caries por verificar",
                "La respuesta guardada no corresponde a una opción reconocida.");
        }
    }

    const preguntaEstrenimiento = preguntas.datosIntestinalesEstrenimiento;
    const preguntaNoHallazgos = preguntas.datosIntestinalesNoHallazgos;
    if (preguntaEstrenimiento && preguntaNoHallazgos) {
        const estrenimiento = evaluarSeleccionMultiple(
            preguntaEstrenimiento, "datosIntestinalesEstrenimiento",
            PREGUNTAS_SEMAFORO.datosIntestinalesEstrenimiento.valorSeleccionado, datosPendientes, problemasConfiguracion
        );
        const noHallazgos = evaluarSeleccionMultiple(
            preguntaNoHallazgos, "datosIntestinalesNoHallazgos",
            PREGUNTAS_SEMAFORO.datosIntestinalesNoHallazgos.valorSeleccionado, datosPendientes, problemasConfiguracion
        );
        if (estrenimiento.evaluable && noHallazgos.evaluable && estrenimiento.seleccionada && noHallazgos.seleccionada) {
            const conflicto = {
                id: "eliminacion-selecciones-contradictorias",
                titulo: "Datos intestinales en conflicto",
                explicacion: "La valoración selecciona simultáneamente estreñimiento y No hallazgos. No se genera una alerta hasta revisar las respuestas."
            };
            conflictosDatos.push(conflicto);
            datosPendientes.push({
                ...conflicto,
                recomendacion: "Revisar y corregir las respuestas guardadas de la valoración."
            });
        } else if (estrenimiento.evaluable && noHallazgos.evaluable && estrenimiento.seleccionada) {
            const alerta = { ...CRITERIOS_ALERTA_INICIALES[2] };
            const bristol = preguntas.evacuacionCaracteristicas?.valores.map(normalizarValorSemaforo) ?? [];
            const bajo = bristol.find((valor) => /^(?:tipo\s*)?[12](?:\b|$)/.test(valor));
            if (bajo) alerta.informacionComplementaria = `También se registró ${bajo.startsWith("tipo") ? bajo : `Bristol tipo ${bajo}`}; es información complementaria de esta misma alerta.`;
            alertas.push(alerta);
        }
    }

    const bristol = preguntas.evacuacionCaracteristicas?.valores.map(normalizarValorSemaforo) ?? [];
    if (preguntas.evacuacionCaracteristicas && !bristol.length) {
        agregarPendiente(datosPendientes, "bristol-sin-dato", "Escala de Bristol sin dato",
            "No se encontró una respuesta guardada; la escala no genera una alerta independiente.");
    } else if (preguntas.evacuacionCaracteristicas && bristol.some((valor) => !/^(?:tipo\s*)?[1-7](?:\b|$)/.test(valor))) {
        agregarPendiente(datosPendientes, "bristol-por-verificar", "Escala de Bristol por verificar",
            "La respuesta guardada no corresponde a un valor reconocible de la escala.");
    }

    return clasificarAlertas(alertas, datosPendientes, problemasConfiguracion, conflictosDatos);
}
