# Evidencias para la rúbrica de SQL y PL/SQL

## Instalación y consultas en SQL*Plus

Conéctate al esquema de la aplicación. En una base vacía, ejecuta primero `esquema_3fn.sql`, luego `activar_backend_3fn.sql` y, si usarás cuentas de ejemplo, `usuarios_prueba.sql`. Instala el paquete con `@database/oracle/rubrica_plsql.sql` desde la raíz del repositorio. Comprueba que la especificación y el cuerpo queden válidos.

```sql
SELECT object_type, status FROM user_objects WHERE object_name = 'PEDIATRIA_RUBRICA';

SELECT id_usuario, correo, id_grupo FROM usuario ORDER BY id_usuario;

SELECT id_valoracion, id_usuario, version_fila, fecha_valoracion, calificacion
FROM valoracion ORDER BY id_valoracion;
```

Los ejemplos siguientes usan el alumno, docente, valoración, versión y grupo que selecciones. Sustituye los parámetros de SQL*Plus por números cuando te los pida. Usa valoraciones ficticias para la demostración.

| Rutina | Qué demuestra | Tablas y resultado |
| --- | --- | --- |
| `promedio_alumno` | Función almacenada | Calcula el promedio de notas de `VALORACION` y devuelve nulo cuando el alumno todavía no tiene calificaciones. |
| `calificar_valoracion` | Procedimiento y cursor implícito `SQL%ROWCOUNT` | Actualiza `VALORACION` después de comprobar el rol y el estado en `USUARIO` y `ROL`. Rechaza una versión anterior y notas fuera de 0 a 10. El llamador controla el commit. |
| `imprimir_respuestas` | Cursor explícito parametrizado | Recorre `RESPUESTA_DETALLE`, `PREGUNTA` y `SECCION`. La salida de consola presenta hasta 200 bytes por línea. |
| `reporte_detalle` | Variable de cursor `SYS_REFCURSOR` | Devuelve valoración, paciente, alumno, promedio y respuestas. |
| `reporte_division` | División relacional y `SYS_REFCURSOR` | Devuelve docentes activos que calificaron todas las valoraciones completadas o validadas de los alumnos actualmente asignados al grupo, dentro del intervalo inclusive. Un conjunto vacío de valoraciones produce cero filas. |

```sql
SET SERVEROUTPUT ON
SELECT pediatria_rubrica.promedio_alumno(&id_alumno) AS promedio FROM dual;
EXEC pediatria_rubrica.imprimir_respuestas(&id_valoracion)

VARIABLE detalle REFCURSOR
EXEC pediatria_rubrica.reporte_detalle(&id_valoracion, :detalle)
PRINT detalle

VARIABLE division REFCURSOR
EXEC pediatria_rubrica.reporte_division(&id_grupo, DATE '2026-01-01', DATE '2026-12-31', :division)
PRINT division

SELECT nombre, periodo, CASE activo WHEN 1 THEN 'Activo' ELSE 'Inactivo' END AS estado
FROM grupo ORDER BY periodo DESC, nombre;
```

Para probar el cursor implícito con un docente activo y una valoración ficticia, consulta primero su versión. Comprueba el cambio dentro de la sesión y reviértelo al terminar.

```sql
SAVEPOINT antes_de_calificar;
EXEC pediatria_rubrica.calificar_valoracion(&id_docente, &id_valoracion, &version_fila, 8.5, 'Prueba de rubrica')
SELECT id_valoracion, calificacion, validado_por, version_fila
FROM valoracion WHERE id_valoracion = &id_valoracion;
ROLLBACK TO antes_de_calificar;
```

Demuestra la división con dos valoraciones del mismo grupo dentro del periodo. Si un docente calificó ambas, aparece. Si calificó una sola, queda fuera. Prueba también con un intervalo vacío.

## Reportes y demostración web

- **Listado de valoraciones.** Filtra desde Expedientes o Valoraciones y pulsa **Exportar reportes**. Cruza valoración, paciente y alumno.
- **Detalle de valoración.** Abre **Ver detalle → Descargar detalle en Excel**. El libro reúne paciente, tutor, alumno y respuestas. El alumno solo puede exportar sus valoraciones y el docente puede consultar las valoraciones autorizadas por el sistema.
- **Reporte simple y división.** Usa las consultas de SQL*Plus de esta guía. Presenta sus resultados junto con los dos Excel.
- **ABC y validaciones.** Demuestra alta, edición y eliminación con un expediente ficticio. Intenta registrar una calificación fuera de rango. Muestra que un alumno no puede consultar un expediente ajeno.

## Diseño y plus

El [diagrama E-R](diagrama-entidad-relacion-3fn.md) y el [diccionario](diccionario-datos-oracle.md) describen el esquema en 3FN. Para evidenciar cinco tablas conectadas, sigue `USUARIO → VALORACION → PACIENTE → PACIENTE_TUTOR → TUTOR`. El parentesco depende del par paciente–tutor. En las respuestas por opción, la pregunta se obtiene de la opción del catálogo. En el esquema de ejecución, `VERSION_FILA` permite detectar ediciones simultáneas de usuarios, grupos y valoraciones.

El plus es el **cuestionario pediátrico condicional con detalle organizado como el formulario**. Durante la captura, muestra un campo que aparece al seleccionar una respuesta o cambiar la edad. En la consulta de una valoración guardada, abre **Requisitos de autocuidado → Eliminación y excrementos** y muestra la descripción de Bristol correspondiente al tipo registrado. Si hay tiempo, abre la misma valoración en dos sesiones y guarda una edición primero para demostrar el rechazo de la versión anterior.
