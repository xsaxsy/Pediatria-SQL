-- Ejecutar tras esquema_3fn.sql para habilitar el control de concurrencia.
-- El bloque permite reintentar la instalación si algún DDL ya se aplicó.
WHENEVER SQLERROR EXIT SQL.SQLCODE

BEGIN
    FOR tabla IN (
        SELECT 'GRUPO' AS nombre FROM dual
        UNION ALL SELECT 'USUARIO' FROM dual
        UNION ALL SELECT 'VALORACION' FROM dual
    ) LOOP
        DECLARE
            existe NUMBER;
        BEGIN
            SELECT COUNT(*) INTO existe
            FROM user_tab_columns
            WHERE table_name = tabla.nombre AND column_name = 'VERSION_FILA';

            IF existe = 0 THEN
                EXECUTE IMMEDIATE 'ALTER TABLE ' || tabla.nombre ||
                    ' ADD (version_fila NUMBER(20) DEFAULT 1 NOT NULL)';
            END IF;
        END;
    END LOOP;
END;
/

CREATE OR REPLACE TRIGGER bu_grupo_version
BEFORE UPDATE ON grupo
FOR EACH ROW
BEGIN
    :NEW.version_fila := :OLD.version_fila + 1;
END;
/

CREATE OR REPLACE TRIGGER bu_usuario_version
BEFORE UPDATE ON usuario
FOR EACH ROW
BEGIN
    :NEW.version_fila := :OLD.version_fila + 1;
END;
/

CREATE OR REPLACE TRIGGER bu_valoracion_version
BEFORE UPDATE ON valoracion
FOR EACH ROW
BEGIN
    :NEW.version_fila := :OLD.version_fila + 1;
END;
/
