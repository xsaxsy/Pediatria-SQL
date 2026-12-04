// Reglas provisionales trasladadas al formulario Oracle por sección y etiqueta.
// No interpreta peso, talla ni otros indicadores antropométricos.
export const PREGUNTAS_SEMAFORO = Object.freeze({
    vacunacion: Object.freeze({
        seccion: "I. Factores condicionantes básicos",
        pregunta: "Esquema de vacunación",
        tipo: "select"
    }),
    caries: Object.freeze({
        seccion: "II. Requisitos de autocuidado",
        pregunta: "¿Presenta caries?",
        tipo: "select"
    }),
    datosIntestinalesEstrenimiento: Object.freeze({
        seccion: "II. Requisitos de autocuidado",
        pregunta: "Datos intestinales · estrenimiento",
        valorSeleccionado: "Estreñimiento",
        tipo: "multiple"
    }),
    datosIntestinalesNoHallazgos: Object.freeze({
        seccion: "II. Requisitos de autocuidado",
        pregunta: "Datos intestinales · no hallazgos",
        valorSeleccionado: "No hallazgos",
        tipo: "multiple"
    }),
    evacuacionCaracteristicas: Object.freeze({
        seccion: "II. Requisitos de autocuidado",
        pregunta: "Escala de Bristol",
        tipo: "select"
    })
});

export const CRITERIOS_ALERTA_INICIALES = Object.freeze([
    Object.freeze({
        id: "vacunacion-incompleta",
        campo: "vacunacion",
        pregunta: PREGUNTAS_SEMAFORO.vacunacion.pregunta,
        titulo: "Esquema de vacunación incompleto",
        explicacion: "La valoración guardada registra el esquema de vacunación como incompleto.",
        recomendacion: "Revisar la Cartilla Nacional de Salud y verificar las vacunas pendientes con el personal de salud."
    }),
    Object.freeze({
        id: "salud-bucal-caries",
        campo: "caries",
        pregunta: PREGUNTAS_SEMAFORO.caries.pregunta,
        titulo: "Registro de caries dental",
        explicacion: "La valoración guardada registra una respuesta afirmativa a la pregunta sobre caries.",
        recomendacion: "Solicitar valoración odontológica y reforzar los hábitos de higiene bucal."
    }),
    Object.freeze({
        id: "eliminacion-estrenimiento",
        campo: "datosIntestinalesEstrenimiento",
        pregunta: PREGUNTAS_SEMAFORO.datosIntestinalesEstrenimiento.pregunta,
        titulo: "Registro de estreñimiento",
        explicacion: "La valoración guardada incluye estreñimiento entre los datos intestinales.",
        recomendacion: "Revisar los hábitos de alimentación, hidratación y eliminación, y solicitar valoración si el problema persiste."
    })
]);

export const VALORES_VACUNACION_PENDIENTES = Object.freeze([
    "desconocido", "desconocido / no verificado", "no sabe", "no se sabe", "ignorado", "no verificado", "pendiente de verificar"
]);

export const NOTA_SEMAFORO = "Las reglas actuales son provisionales y están pendientes de revisión clínica. Este semáforo es una herramienta de apoyo; no emite diagnósticos ni sustituye la valoración de la Dra. Mariely o del personal de salud.";
