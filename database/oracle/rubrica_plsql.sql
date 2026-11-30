WHENEVER SQLERROR EXIT SQL.SQLCODE ROLLBACK

CREATE OR REPLACE PACKAGE pediatria_rubrica AS
    FUNCTION promedio_alumno(p_alumno NUMBER) RETURN NUMBER;
    PROCEDURE calificar_valoracion(p_docente NUMBER, p_valoracion NUMBER,
        p_version NUMBER, p_nota NUMBER, p_comentario VARCHAR2);
    PROCEDURE imprimir_respuestas(p_valoracion NUMBER);
    PROCEDURE reporte_detalle(p_valoracion NUMBER, p_filas OUT SYS_REFCURSOR);
    PROCEDURE reporte_division(p_grupo NUMBER, p_desde DATE, p_hasta DATE,
        p_filas OUT SYS_REFCURSOR);
END pediatria_rubrica;
/

CREATE OR REPLACE PACKAGE BODY pediatria_rubrica AS
    FUNCTION promedio_alumno(p_alumno NUMBER) RETURN NUMBER IS
        v_promedio NUMBER;
    BEGIN
        SELECT AVG(calificacion) INTO v_promedio
        FROM valoracion WHERE id_usuario = p_alumno;
        RETURN v_promedio;
    END promedio_alumno;

    PROCEDURE calificar_valoracion(p_docente NUMBER, p_valoracion NUMBER,
        p_version NUMBER, p_nota NUMBER, p_comentario VARCHAR2) IS
    BEGIN
        IF p_nota IS NULL OR p_nota < 0 OR p_nota > 10 THEN
            RAISE_APPLICATION_ERROR(-20001, 'La calificacion debe estar entre 0 y 10.');
        END IF;
        IF LENGTH(p_comentario) > 5000 THEN
            RAISE_APPLICATION_ERROR(-20002, 'El comentario supera 5000 caracteres.');
        END IF;

        UPDATE valoracion
        SET calificacion = p_nota, observaciones_supervisor = p_comentario,
            validado_por = p_docente
        WHERE id_valoracion = p_valoracion AND version_fila = p_version
          AND EXISTS (
              SELECT 1 FROM usuario u JOIN rol r ON r.id_rol = u.id_rol
              WHERE u.id_usuario = p_docente AND u.activo = 1 AND r.nombre = 'Docente'
          );

        IF SQL%ROWCOUNT = 0 THEN
            RAISE_APPLICATION_ERROR(-20003, 'Docente sin acceso, valoracion inexistente o version anterior.');
        END IF;
    END calificar_valoracion;

    PROCEDURE imprimir_respuestas(p_valoracion NUMBER) IS
        CURSOR c_respuestas(p_id NUMBER) IS
            SELECT s.nombre AS seccion, q.enunciado, rd.valor
            FROM respuesta_detalle rd
            JOIN pregunta q ON q.id_pregunta = rd.id_pregunta
            JOIN seccion s ON s.id_seccion = q.id_seccion
            WHERE rd.id_valoracion = p_id
            ORDER BY s.orden, s.id_seccion, q.orden, q.id_pregunta, rd.id_respuesta;
    BEGIN
        FOR fila IN c_respuestas(p_valoracion) LOOP
            -- Cada llamada respeta el limite de linea de DBMS_OUTPUT en Oracle 10g XE.
            DBMS_OUTPUT.PUT_LINE(SUBSTRB(fila.seccion, 1, 200));
            DBMS_OUTPUT.PUT_LINE(SUBSTRB(fila.enunciado, 1, 200));
            DBMS_OUTPUT.PUT_LINE(SUBSTRB(NVL(fila.valor, 'Sin respuesta'), 1, 200));
        END LOOP;
    END imprimir_respuestas;

    PROCEDURE reporte_detalle(p_valoracion NUMBER, p_filas OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN p_filas FOR
            SELECT v.id_valoracion, p.folio, p.nombre AS paciente,
                a.nombre AS alumno, v.fecha_valoracion, v.calificacion,
                pediatria_rubrica.promedio_alumno(a.id_usuario) AS promedio_alumno,
                s.nombre AS seccion, q.enunciado AS pregunta, rd.valor AS respuesta
            FROM valoracion v
            JOIN paciente p ON p.id_paciente = v.id_paciente
            JOIN usuario a ON a.id_usuario = v.id_usuario
            LEFT JOIN respuesta_detalle rd ON rd.id_valoracion = v.id_valoracion
            LEFT JOIN pregunta q ON q.id_pregunta = rd.id_pregunta
            LEFT JOIN seccion s ON s.id_seccion = q.id_seccion
            WHERE v.id_valoracion = p_valoracion
            ORDER BY s.orden, s.id_seccion, q.orden, q.id_pregunta, rd.id_respuesta;
    END reporte_detalle;

    PROCEDURE reporte_division(p_grupo NUMBER, p_desde DATE, p_hasta DATE,
        p_filas OUT SYS_REFCURSOR) IS
    BEGIN
        IF p_grupo IS NULL OR p_desde IS NULL OR p_hasta IS NULL OR TRUNC(p_desde) > TRUNC(p_hasta) THEN
            RAISE_APPLICATION_ERROR(-20004, 'Indica un grupo y un intervalo valido.');
        END IF;
        OPEN p_filas FOR
            WITH requeridas AS (
                SELECT v.id_valoracion
                FROM valoracion v JOIN usuario a ON a.id_usuario = v.id_usuario
                WHERE a.id_grupo = p_grupo AND v.estado IN ('completado', 'validado')
                  AND v.fecha_valoracion >= TRUNC(p_desde)
                  AND TRUNC(v.fecha_valoracion) <= TRUNC(p_hasta)
            )
            SELECT d.id_usuario, d.nombre AS docente, d.correo,
                (SELECT COUNT(*) FROM requeridas) AS total_calificadas
            FROM usuario d JOIN rol r ON r.id_rol = d.id_rol
            WHERE r.nombre = 'Docente' AND d.activo = 1
              AND EXISTS (SELECT 1 FROM requeridas)
              AND NOT EXISTS (
                  SELECT 1 FROM requeridas x
                  WHERE NOT EXISTS (
                      SELECT 1 FROM valoracion v
                      WHERE v.id_valoracion = x.id_valoracion
                        AND v.validado_por = d.id_usuario AND v.calificacion IS NOT NULL
                  )
              )
            ORDER BY d.nombre, d.id_usuario;
    END reporte_division;
END pediatria_rubrica;
/

SHOW ERRORS PACKAGE pediatria_rubrica
SHOW ERRORS PACKAGE BODY pediatria_rubrica

DECLARE
    v_invalidos NUMBER;
BEGIN
    SELECT COUNT(*) INTO v_invalidos FROM user_errors WHERE name = 'PEDIATRIA_RUBRICA';
    IF v_invalidos > 0 THEN
        RAISE_APPLICATION_ERROR(-20005, 'Revisa los errores de compilacion de PEDIATRIA_RUBRICA.');
    END IF;
END;
/
