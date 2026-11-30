# Diccionario de datos para Oracle XE

El [script SQL](../database/oracle/esquema_3fn.sql) crea las 13 tablas del esquema tras la migración 008. Está escrito para Oracle XE 11g Release 2. Ejecútalo como script con F5 en SQL Developer, conectado al esquema de destino con permisos para crear tablas, secuencias, triggers y vistas.

Las claves primarias individuales se generan mediante secuencias y triggers si se omite el ID. Las dos tablas de respuestas comparten una secuencia. **PK** indica clave primaria y **FK** clave foránea. Cuando se omite una acción de borrado, Oracle impide eliminar la fila referenciada mientras existan filas hijas.

Oracle XE 11g usa `NUMBER(1)` para los indicadores booleanos. Para conservar las restricciones únicas, el enunciado y el texto de opción se limitan a 1000 bytes cada uno. `respuesta_valor.valor` admite hasta 4000 bytes y puede consultarse con la vista `respuesta_detalle`, que combina los dos tipos de respuesta.

### `rol`

| Columna | Tipo Oracle | Propiedades |
| --- | --- | --- |
| `id_rol` | `NUMBER(10)` | PK. Obligatoria |
| `nombre` | `VARCHAR2(50 CHAR)` | Única. Obligatoria |
| `descripcion` | `VARCHAR2(255 CHAR)` | Opcional |

### `grupo`

| Columna | Tipo Oracle | Propiedades |
| --- | --- | --- |
| `id_grupo` | `NUMBER(10)` | PK. Obligatoria |
| `nombre` | `VARCHAR2(100 CHAR)` | Obligatoria |
| `periodo` | `VARCHAR2(30 CHAR)` | Obligatoria |
| `activo` | `NUMBER(1)` | Obligatoria. Predeterminado `1`. 0 = falso, 1 = verdadero |

Clave única compuesta `(nombre, periodo)`.

### `usuario`

| Columna | Tipo Oracle | Propiedades |
| --- | --- | --- |
| `id_usuario` | `NUMBER(10)` | PK. Obligatoria |
| `id_rol` | `NUMBER(10)` | FK a `rol`. Obligatoria |
| `id_grupo` | `NUMBER(10)` | FK a `grupo`. Opcional |
| `nombre` | `VARCHAR2(150 CHAR)` | Obligatoria |
| `correo` | `VARCHAR2(254 CHAR)` | Única. Obligatoria |
| `password_hash` | `CLOB` | Obligatoria |
| `activo` | `NUMBER(1)` | Obligatoria. Predeterminado `1`. 0 = falso, 1 = verdadero |

### `paciente`

| Columna | Tipo Oracle | Propiedades |
| --- | --- | --- |
| `id_paciente` | `NUMBER(10)` | PK. Obligatoria |
| `folio` | `VARCHAR2(50 CHAR)` | Única. Obligatoria |
| `nombre` | `VARCHAR2(150 CHAR)` | Obligatoria |
| `fecha_nacimiento` | `DATE` | Obligatoria |
| `sexo` | `VARCHAR2(20 CHAR)` | Obligatoria |
| `domicilio` | `CLOB` | Opcional |
| `zona` | `VARCHAR2(100 CHAR)` | Opcional |

### `tutor`

| Columna | Tipo Oracle | Propiedades |
| --- | --- | --- |
| `id_tutor` | `NUMBER(10)` | PK. Obligatoria |
| `nombre` | `VARCHAR2(150 CHAR)` | Obligatoria |
| `telefono` | `VARCHAR2(20 CHAR)` | Opcional |

### `paciente_tutor`

| Columna | Tipo Oracle | Propiedades |
| --- | --- | --- |
| `id_paciente` | `NUMBER(10)` | PK. FK a `paciente` (borrado en cascada). Obligatoria |
| `id_tutor` | `NUMBER(10)` | PK. FK a `tutor` (borrado en cascada). Obligatoria |
| `tutor_principal` | `NUMBER(1)` | Obligatoria. Predeterminado `0`. 0 = falso, 1 = verdadero |
| `parentesco` | `VARCHAR2(50 CHAR)` | Opcional |

Clave primaria compuesta `(id_paciente, id_tutor)`.

### `valoracion`

| Columna | Tipo Oracle | Propiedades |
| --- | --- | --- |
| `id_valoracion` | `NUMBER(10)` | PK. Obligatoria |
| `id_paciente` | `NUMBER(10)` | FK a `paciente`. Obligatoria |
| `id_usuario` | `NUMBER(10)` | FK a `usuario`. Obligatoria |
| `validado_por` | `NUMBER(10)` | FK a `usuario` (queda nula al borrar). Opcional |
| `fecha_valoracion` | `DATE` | Obligatoria. Predeterminado `TRUNC(SYSDATE)` |
| `estado` | `VARCHAR2(50 CHAR)` | Obligatoria. Predeterminado `'completado'` |
| `nivel_riesgo` | `VARCHAR2(30 CHAR)` | Opcional |
| `observaciones_supervisor` | `CLOB` | Opcional |
| `calificacion` | `NUMBER` | Opcional. Entre 0 y 10 |

### `consentimiento`

| Columna | Tipo Oracle | Propiedades |
| --- | --- | --- |
| `id_consentimiento` | `NUMBER(10)` | PK. Obligatoria |
| `id_valoracion` | `NUMBER(10)` | FK a `valoracion` (borrado en cascada). Obligatoria |
| `id_tutor` | `NUMBER(10)` | FK a `tutor`. Obligatoria |
| `fecha` | `DATE` | Obligatoria. Predeterminado `TRUNC(SYSDATE)` |
| `estado` | `VARCHAR2(50 CHAR)` | Obligatoria |
| `ruta_firma` | `VARCHAR2(255 CHAR)` | Opcional |

### `seccion`

| Columna | Tipo Oracle | Propiedades |
| --- | --- | --- |
| `id_seccion` | `NUMBER(10)` | PK. Obligatoria |
| `nombre` | `VARCHAR2(150 CHAR)` | Única. Obligatoria |
| `orden` | `NUMBER(10)` | Obligatoria |

### `pregunta`

| Columna | Tipo Oracle | Propiedades |
| --- | --- | --- |
| `id_pregunta` | `NUMBER(10)` | PK. Obligatoria |
| `id_seccion` | `NUMBER(10)` | FK a `seccion` (borrado en cascada). Obligatoria |
| `enunciado` | `VARCHAR2(1000 BYTE)` | Obligatoria |
| `tipo_respuesta` | `VARCHAR2(50 CHAR)` | Obligatoria |
| `obligatoria` | `NUMBER(1)` | Obligatoria. Predeterminado `0`. 0 = falso, 1 = verdadero |
| `orden` | `NUMBER(10)` | Obligatoria |

Clave única compuesta `(id_seccion, enunciado)`.

### `opcion_respuesta`

| Columna | Tipo Oracle | Propiedades |
| --- | --- | --- |
| `id_opcion` | `NUMBER(10)` | PK. Obligatoria |
| `id_pregunta` | `NUMBER(10)` | FK a `pregunta` (borrado en cascada). Obligatoria |
| `texto` | `VARCHAR2(1000 BYTE)` | Obligatoria |
| `orden` | `NUMBER(10)` | Obligatoria |

Clave única compuesta `(id_pregunta, texto)`.

### `respuesta_valor`

| Columna | Tipo Oracle | Propiedades |
| --- | --- | --- |
| `id_respuesta` | `NUMBER(10)` | PK. Obligatoria |
| `id_valoracion` | `NUMBER(10)` | FK a `valoracion` (borrado en cascada). Obligatoria |
| `id_pregunta` | `NUMBER(10)` | FK a `pregunta`. Obligatoria |
| `valor` | `VARCHAR2(4000 BYTE)` | Opcional |

### `respuesta_opcion`

| Columna | Tipo Oracle | Propiedades |
| --- | --- | --- |
| `id_respuesta` | `NUMBER(10)` | PK. Obligatoria |
| `id_valoracion` | `NUMBER(10)` | FK a `valoracion` (borrado en cascada). Obligatoria |
| `id_opcion` | `NUMBER(10)` | FK a `opcion_respuesta`. Obligatoria |
