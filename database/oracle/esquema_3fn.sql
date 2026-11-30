-- Esquema en 3FN para Oracle XE 11g Release 2.
-- Ejecutar como script en un esquema sin estas tablas.
WHENEVER SQLERROR EXIT SQL.SQLCODE

CREATE TABLE rol (
    id_rol NUMBER(10),
    nombre VARCHAR2(50 CHAR) NOT NULL,
    descripcion VARCHAR2(255 CHAR),
    PRIMARY KEY (id_rol),
    UNIQUE (nombre)
);

CREATE TABLE grupo (
    id_grupo NUMBER(10),
    nombre VARCHAR2(100 CHAR) NOT NULL,
    periodo VARCHAR2(30 CHAR) NOT NULL,
    activo NUMBER(1) DEFAULT 1 NOT NULL,
    PRIMARY KEY (id_grupo),
    CHECK (activo IN (0, 1)),
    UNIQUE (nombre, periodo)
);

CREATE TABLE usuario (
    id_usuario NUMBER(10),
    id_rol NUMBER(10) NOT NULL,
    id_grupo NUMBER(10),
    nombre VARCHAR2(150 CHAR) NOT NULL,
    correo VARCHAR2(254 CHAR) NOT NULL,
    password_hash CLOB NOT NULL,
    activo NUMBER(1) DEFAULT 1 NOT NULL,
    PRIMARY KEY (id_usuario),
    UNIQUE (correo),
    CHECK (activo IN (0, 1)),
    FOREIGN KEY (id_rol) REFERENCES rol (id_rol),
    FOREIGN KEY (id_grupo) REFERENCES grupo (id_grupo)
);

CREATE TABLE paciente (
    id_paciente NUMBER(10),
    folio VARCHAR2(50 CHAR) NOT NULL,
    nombre VARCHAR2(150 CHAR) NOT NULL,
    fecha_nacimiento DATE NOT NULL,
    sexo VARCHAR2(20 CHAR) NOT NULL,
    domicilio CLOB,
    zona VARCHAR2(100 CHAR),
    PRIMARY KEY (id_paciente),
    UNIQUE (folio)
);

CREATE TABLE tutor (
    id_tutor NUMBER(10),
    nombre VARCHAR2(150 CHAR) NOT NULL,
    telefono VARCHAR2(20 CHAR),
    PRIMARY KEY (id_tutor)
);

CREATE TABLE paciente_tutor (
    id_paciente NUMBER(10),
    id_tutor NUMBER(10),
    tutor_principal NUMBER(1) DEFAULT 0 NOT NULL,
    parentesco VARCHAR2(50 CHAR),
    PRIMARY KEY (id_paciente, id_tutor),
    CHECK (tutor_principal IN (0, 1)),
    FOREIGN KEY (id_paciente) REFERENCES paciente (id_paciente) ON DELETE CASCADE,
    FOREIGN KEY (id_tutor) REFERENCES tutor (id_tutor) ON DELETE CASCADE
);

CREATE TABLE valoracion (
    id_valoracion NUMBER(10),
    id_paciente NUMBER(10) NOT NULL,
    id_usuario NUMBER(10) NOT NULL,
    validado_por NUMBER(10),
    fecha_valoracion DATE DEFAULT TRUNC(SYSDATE) NOT NULL,
    estado VARCHAR2(50 CHAR) DEFAULT 'completado' NOT NULL,
    nivel_riesgo VARCHAR2(30 CHAR),
    observaciones_supervisor CLOB,
    calificacion NUMBER,
    PRIMARY KEY (id_valoracion),
    CHECK (calificacion BETWEEN 0 AND 10),
    FOREIGN KEY (id_paciente) REFERENCES paciente (id_paciente),
    FOREIGN KEY (id_usuario) REFERENCES usuario (id_usuario),
    FOREIGN KEY (validado_por) REFERENCES usuario (id_usuario) ON DELETE SET NULL
);

CREATE TABLE consentimiento (
    id_consentimiento NUMBER(10),
    id_valoracion NUMBER(10) NOT NULL,
    id_tutor NUMBER(10) NOT NULL,
    fecha DATE DEFAULT TRUNC(SYSDATE) NOT NULL,
    estado VARCHAR2(50 CHAR) NOT NULL,
    ruta_firma VARCHAR2(255 CHAR),
    PRIMARY KEY (id_consentimiento),
    FOREIGN KEY (id_valoracion) REFERENCES valoracion (id_valoracion) ON DELETE CASCADE,
    FOREIGN KEY (id_tutor) REFERENCES tutor (id_tutor)
);

CREATE TABLE seccion (
    id_seccion NUMBER(10),
    nombre VARCHAR2(150 CHAR) NOT NULL,
    orden NUMBER(10) NOT NULL,
    PRIMARY KEY (id_seccion),
    UNIQUE (nombre)
);

CREATE TABLE pregunta (
    id_pregunta NUMBER(10),
    id_seccion NUMBER(10) NOT NULL,
    enunciado VARCHAR2(1000 BYTE) NOT NULL,
    tipo_respuesta VARCHAR2(50 CHAR) NOT NULL,
    obligatoria NUMBER(1) DEFAULT 0 NOT NULL,
    orden NUMBER(10) NOT NULL,
    PRIMARY KEY (id_pregunta),
    CHECK (obligatoria IN (0, 1)),
    UNIQUE (id_seccion, enunciado),
    FOREIGN KEY (id_seccion) REFERENCES seccion (id_seccion) ON DELETE CASCADE
);

CREATE TABLE opcion_respuesta (
    id_opcion NUMBER(10),
    id_pregunta NUMBER(10) NOT NULL,
    texto VARCHAR2(1000 BYTE) NOT NULL,
    orden NUMBER(10) NOT NULL,
    PRIMARY KEY (id_opcion),
    UNIQUE (id_pregunta, texto),
    FOREIGN KEY (id_pregunta) REFERENCES pregunta (id_pregunta) ON DELETE CASCADE
);

CREATE TABLE respuesta_valor (
    id_respuesta NUMBER(10),
    id_valoracion NUMBER(10) NOT NULL,
    id_pregunta NUMBER(10) NOT NULL,
    valor VARCHAR2(4000 BYTE),
    PRIMARY KEY (id_respuesta),
    FOREIGN KEY (id_valoracion) REFERENCES valoracion (id_valoracion) ON DELETE CASCADE,
    FOREIGN KEY (id_pregunta) REFERENCES pregunta (id_pregunta)
);

CREATE TABLE respuesta_opcion (
    id_respuesta NUMBER(10),
    id_valoracion NUMBER(10) NOT NULL,
    id_opcion NUMBER(10) NOT NULL,
    PRIMARY KEY (id_respuesta),
    FOREIGN KEY (id_valoracion) REFERENCES valoracion (id_valoracion) ON DELETE CASCADE,
    FOREIGN KEY (id_opcion) REFERENCES opcion_respuesta (id_opcion)
);

CREATE SEQUENCE seq_rol START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE seq_grupo START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE seq_usuario START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE seq_paciente START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE seq_tutor START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE seq_valoracion START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE seq_consentimiento START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE seq_seccion START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE seq_pregunta START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE seq_opcion_respuesta START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE seq_respuesta START WITH 1 INCREMENT BY 1;

CREATE TRIGGER bi_rol
BEFORE INSERT ON rol
FOR EACH ROW
BEGIN
    IF :NEW.id_rol IS NULL THEN
        SELECT seq_rol.NEXTVAL INTO :NEW.id_rol FROM dual;
    END IF;
END;
/

CREATE TRIGGER bi_grupo
BEFORE INSERT ON grupo
FOR EACH ROW
BEGIN
    IF :NEW.id_grupo IS NULL THEN
        SELECT seq_grupo.NEXTVAL INTO :NEW.id_grupo FROM dual;
    END IF;
END;
/

CREATE TRIGGER bi_usuario
BEFORE INSERT ON usuario
FOR EACH ROW
BEGIN
    IF :NEW.id_usuario IS NULL THEN
        SELECT seq_usuario.NEXTVAL INTO :NEW.id_usuario FROM dual;
    END IF;
END;
/

CREATE TRIGGER bi_paciente
BEFORE INSERT ON paciente
FOR EACH ROW
BEGIN
    IF :NEW.id_paciente IS NULL THEN
        SELECT seq_paciente.NEXTVAL INTO :NEW.id_paciente FROM dual;
    END IF;
END;
/

CREATE TRIGGER bi_tutor
BEFORE INSERT ON tutor
FOR EACH ROW
BEGIN
    IF :NEW.id_tutor IS NULL THEN
        SELECT seq_tutor.NEXTVAL INTO :NEW.id_tutor FROM dual;
    END IF;
END;
/

CREATE TRIGGER bi_valoracion
BEFORE INSERT ON valoracion
FOR EACH ROW
BEGIN
    IF :NEW.id_valoracion IS NULL THEN
        SELECT seq_valoracion.NEXTVAL INTO :NEW.id_valoracion FROM dual;
    END IF;
END;
/

CREATE TRIGGER bi_consentimiento
BEFORE INSERT ON consentimiento
FOR EACH ROW
BEGIN
    IF :NEW.id_consentimiento IS NULL THEN
        SELECT seq_consentimiento.NEXTVAL INTO :NEW.id_consentimiento FROM dual;
    END IF;
END;
/

CREATE TRIGGER bi_seccion
BEFORE INSERT ON seccion
FOR EACH ROW
BEGIN
    IF :NEW.id_seccion IS NULL THEN
        SELECT seq_seccion.NEXTVAL INTO :NEW.id_seccion FROM dual;
    END IF;
END;
/

CREATE TRIGGER bi_pregunta
BEFORE INSERT ON pregunta
FOR EACH ROW
BEGIN
    IF :NEW.id_pregunta IS NULL THEN
        SELECT seq_pregunta.NEXTVAL INTO :NEW.id_pregunta FROM dual;
    END IF;
END;
/

CREATE TRIGGER bi_opcion_respuesta
BEFORE INSERT ON opcion_respuesta
FOR EACH ROW
BEGIN
    IF :NEW.id_opcion IS NULL THEN
        SELECT seq_opcion_respuesta.NEXTVAL INTO :NEW.id_opcion FROM dual;
    END IF;
END;
/

CREATE TRIGGER bi_respuesta_valor
BEFORE INSERT ON respuesta_valor
FOR EACH ROW
BEGIN
    IF :NEW.id_respuesta IS NULL THEN
        SELECT seq_respuesta.NEXTVAL INTO :NEW.id_respuesta FROM dual;
    END IF;
END;
/

CREATE TRIGGER bi_respuesta_opcion
BEFORE INSERT ON respuesta_opcion
FOR EACH ROW
BEGIN
    IF :NEW.id_respuesta IS NULL THEN
        SELECT seq_respuesta.NEXTVAL INTO :NEW.id_respuesta FROM dual;
    END IF;
END;
/

CREATE VIEW respuesta_detalle AS
SELECT id_respuesta, id_valoracion, id_pregunta, valor
FROM respuesta_valor
UNION ALL
SELECT r.id_respuesta, r.id_valoracion, o.id_pregunta, o.texto AS valor
FROM respuesta_opcion r
JOIN opcion_respuesta o ON o.id_opcion = r.id_opcion;
