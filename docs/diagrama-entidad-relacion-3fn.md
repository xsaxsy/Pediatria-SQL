# Diagrama entidad-relación en tercera forma normal

Esquema de PostgreSQL para una instalación nueva con las migraciones 001–008.

```mermaid
erDiagram
    rol ||..o{ usuario : asigna
    grupo |o..o{ usuario : agrupa
    paciente ||--o{ paciente_tutor : tiene
    tutor ||--o{ paciente_tutor : representa
    paciente ||..o{ valoracion : recibe
    usuario ||..o{ valoracion : captura
    usuario |o..o{ valoracion : valida
    valoracion ||..o{ consentimiento : documenta
    tutor ||..o{ consentimiento : otorga
    seccion ||..o{ pregunta : contiene
    pregunta ||..o{ opcion_respuesta : ofrece
    valoracion ||..o{ respuesta_valor : registra
    pregunta ||..o{ respuesta_valor : recibe
    valoracion ||..o{ respuesta_opcion : registra
    opcion_respuesta ||..o{ respuesta_opcion : se_selecciona

    rol {
        int id_rol PK
        varchar nombre UK
        varchar descripcion
    }
    grupo {
        int id_grupo PK
        varchar nombre
        varchar periodo
        boolean activo
    }
    usuario {
        int id_usuario PK
        int id_rol FK
        int id_grupo FK "Opcional"
        varchar nombre
        varchar correo UK
        text password_hash
        boolean activo
    }
    paciente {
        int id_paciente PK
        varchar folio UK
        varchar nombre
        date fecha_nacimiento
        varchar sexo
        text domicilio
        varchar zona
    }
    tutor {
        int id_tutor PK
        varchar nombre
        varchar telefono
    }
    paciente_tutor {
        int id_paciente PK, FK
        int id_tutor PK, FK
        boolean tutor_principal
        varchar parentesco
    }
    valoracion {
        int id_valoracion PK
        int id_paciente FK
        int id_usuario FK "Usuario que captura"
        int validado_por FK "Usuario que valida, opcional"
        date fecha_valoracion
        varchar estado
        varchar nivel_riesgo
        text observaciones_supervisor
        numeric calificacion
    }
    consentimiento {
        int id_consentimiento PK
        int id_valoracion FK
        int id_tutor FK
        date fecha
        varchar estado
        varchar ruta_firma
    }
    seccion {
        int id_seccion PK
        varchar nombre UK
        int orden
    }
    pregunta {
        int id_pregunta PK
        int id_seccion FK
        text enunciado
        varchar tipo_respuesta
        boolean obligatoria
        int orden
    }
    opcion_respuesta {
        int id_opcion PK
        int id_pregunta FK
        text texto
        int orden
    }
    respuesta_valor {
        int id_respuesta PK
        int id_valoracion FK
        int id_pregunta FK
        text valor
    }
    respuesta_opcion {
        int id_respuesta PK
        int id_valoracion FK
        int id_opcion FK
    }
```

## Claves y dependencias

- **PK** indica clave primaria, **FK** clave foránea y **UK** una columna única. Las claves únicas compuestas son `grupo(nombre, periodo)`, `pregunta(id_seccion, enunciado)` y `opcion_respuesta(id_pregunta, texto)`.
- `paciente_tutor` resuelve la relación muchos a muchos. `parentesco` y `tutor_principal` describen el vínculo identificado por `(id_paciente, id_tutor)`.
- `respuesta_valor` guarda el valor capturado y su pregunta. `respuesta_opcion` guarda una fila por opción seleccionada. La pregunta de esa opción se obtiene desde `opcion_respuesta`.
- La vista `respuesta_detalle` reúne ambos tipos de respuesta para consultar el expediente.

Fuente del esquema en 3FN en la [migración 008](../database/migrations/008_normalizar_respuestas_y_tutores.sql).
