-- Cuentas de ejemplo de Fuentes de pruebas.pdf para el esquema Oracle en 3FN.
-- Ejecutar en el esquema de la aplicación. Las cuentas existentes se conservan.
WHENEVER SQLERROR EXIT SQL.SQLCODE ROLLBACK

DECLARE
    PROCEDURE insertar_cuenta(
        p_rol IN rol.nombre%TYPE,
        p_nombre IN usuario.nombre%TYPE,
        p_correo IN usuario.correo%TYPE,
        p_hash IN VARCHAR2
    ) IS
        v_id_rol rol.id_rol%TYPE;
    BEGIN
        BEGIN
            INSERT INTO rol (nombre) VALUES (p_rol);
        EXCEPTION
            WHEN DUP_VAL_ON_INDEX THEN NULL;
        END;

        SELECT id_rol INTO v_id_rol FROM rol WHERE nombre = p_rol;

        INSERT INTO usuario (id_rol, nombre, correo, password_hash, activo)
        SELECT v_id_rol, p_nombre, p_correo, p_hash, 1 FROM dual
        WHERE NOT EXISTS (SELECT 1 FROM usuario WHERE correo = p_correo);
    END;
BEGIN
    insertar_cuenta('Administrativo', 'Administrador de prueba', 'admin@gmail.com',
        '$2b$12$GemnsonLFpqcBbAk./E1VuOJLIXJFA9C.PV6Gklyjx0oPE6tf9L7S');
    insertar_cuenta('Docente', 'Docente de prueba', 'docente@gmail.com',
        '$2b$12$f2b80jcKNgkhlD3dLc6RheKcbq3x7hw6iOvHIGnUnSLu8q5enGaGi');
    insertar_cuenta('Alumno', 'Alumno de prueba', 'alumno@gmail.com',
        '$2b$12$c7LqNZaXI.oGnx8f55QJzesD3CJasMZ5lUxBD9U1uIUCtPM/aHSwe');
END;
/

COMMIT;

SELECT u.correo, r.nombre AS rol, u.activo
FROM usuario u JOIN rol r ON r.id_rol = u.id_rol
WHERE u.correo IN ('admin@gmail.com', 'docente@gmail.com', 'alumno@gmail.com')
ORDER BY r.nombre;
