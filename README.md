# Sistema de Expedientes Pediátricos

Sistema web para la gestión digital de expedientes pediátricos del Departamento de Enfermería de la Universidad Autónoma de Aguascalientes.

## Proyecto

Este repositorio corresponde a la implementación del sistema.

## Tecnologías

- HTML
- CSS
- JavaScript
- Node.js
- Oracle Database XE
- Docker Compose
- Git / GitHub

## Estructura

- `src/backend` — Lógica del servidor
- `src/frontend` — Interfaz de usuario
- `database` — Scripts y migraciones de base de datos
- `docs` — Documentación
- `tests` — Pruebas

## Esquema de Oracle

Para una instalación nueva, ejecuta [esquema_3fn.sql](database/oracle/esquema_3fn.sql) en el usuario Oracle de la aplicación. Después ejecuta [activar_backend_3fn.sql](database/oracle/activar_backend_3fn.sql) para agregar el control de concurrencia a valoraciones, usuarios y grupos. Si ya creaste las tablas de 3FN, ejecuta únicamente el segundo archivo.

Una base nueva inicia sin cuentas. Para iniciar sesión, provisiona los roles `Alumno`, `Docente` y `Administrativo` en `rol` y las cuentas de aplicación en `usuario`, con sus contraseñas en formato bcrypt. La cuenta de Oracle sirve para conectar el backend.

## Ejecutar con Docker

La imagen usa Oracle Instant Client 12.1.0.2 para Linux x86-64 y `node-oracledb` 6.10 en modo Thick, para conectarse a Oracle XE 10g. Descarga el [paquete Basic ZIP de Oracle](https://www.oracle.com/database/technologies/instant-client/linux-x86-64-downloads.html) y guarda `instantclient-basic-linux.x64-12.1.0.2.0.zip` dentro de la carpeta `.oracle-client` en la raíz del proyecto. Puedes crear esa carpeta si aún no existe.

```dotenv
ORACLE_USER=SEBAS2
ORACLE_PASSWORD='contraseña de la cuenta Oracle'
ORACLE_CONNECT_STRING=host.docker.internal:1521/XE
SESSION_SECRET='clave privada para firmar sesiones'
```

Si Oracle corre en otro equipo, usa su host, puerto y servicio en `ORACLE_CONNECT_STRING`. Para cambiar el puerto web local, configura `APP_PORT`. La aplicación publica el puerto solo en el equipo local. Para servirla a otros equipos, usa un proxy HTTPS para las cookies de sesión seguras.

```powershell
docker compose --env-file .env.local up --build -d
Invoke-RestMethod http://localhost:3000/api/test-db
```

Abre [la aplicación en localhost](http://localhost:3000). Las tablas y los datos permanecen en el servidor Oracle al detener el contenedor. La migración de datos históricos requiere una importación separada.

```powershell
docker compose --env-file .env.local down
```

## Equipo

Proyecto desarrollado por estudiantes de la Universidad Autónoma de Aguascalientes.
