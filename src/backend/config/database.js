import oracledb from "oracledb";

let pool;

async function conectar() {
    const { ORACLE_USER: user, ORACLE_PASSWORD: password, ORACLE_CONNECT_STRING: connectString } = process.env;
    if (!user || !password || !connectString) {
        throw Object.assign(new Error("La conexión de base de datos no está configurada."), {
            code: "DATABASE_NOT_CONFIGURED"
        });
    }

    pool ??= (async () => {
        oracledb.initOracleClient();
        return oracledb.createPool({ user, password, connectString, poolMin: 0, poolMax: 8, queueTimeout: 10000 });
    })().catch((error) => {
        pool = undefined;
        throw error;
    });
    return (await pool).getConnection();
}

function crearEjecutor(connection, autoCommit) {
    return async (fragmentos, ...valores) => {
        const consulta = fragmentos.reduce((texto, fragmento, indice) => texto + ":" + indice + fragmento);
        const binds = valores.map((valor) => {
            if (typeof valor === "boolean") return Number(valor);
            if (typeof valor === "string" && Buffer.byteLength(valor) > 4000) {
                return { val: valor, type: oracledb.CLOB };
            }
            return valor ?? null;
        });
        const result = await connection.execute(consulta, binds, {
            autoCommit,
            outFormat: oracledb.OUT_FORMAT_OBJECT,
            fetchTypeHandler: (meta) => {
                if (meta.dbType === oracledb.DB_TYPE_CLOB) return { type: oracledb.STRING };
            }
        });
        if (!result.rows) return result.rowsAffected ? [{ filas_afectadas: result.rowsAffected }] : [];
        return result.rows.map((row) => Object.fromEntries(
            Object.entries(row).map(([key, value]) => [key.toLowerCase(), value])
        ));
    };
}

export function obtenerSql() {
    return async (...args) => {
        const connection = await conectar();
        try {
            return await crearEjecutor(connection, true)(...args);
        } finally {
            await connection.close();
        }
    };
}

export async function enTransaccion(operacion, { soloLectura = false } = {}) {
    const connection = await conectar();
    try {
        const sql = crearEjecutor(connection, false);
        if (soloLectura) await sql`SET TRANSACTION READ ONLY`;
        const resultado = await operacion(sql);
        await connection.commit();
        return resultado;
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        await connection.close();
    }
}
