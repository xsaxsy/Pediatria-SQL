import { obtenerSql } from "../src/backend/config/database.js";

export default async function handler(req, res) {
    try {
        const result = await obtenerSql()`SELECT SYSDATE AS ahora FROM dual`;

        res.status(200).json({
            success: true,
            message: "Conexión con Oracle exitosa",
            databaseTime: result[0].ahora
        });
    } catch (error) {
        console.error("Error de conexión a Oracle:", error.code ?? "Error de servidor");

        res.status(500).json({
            success: false,
            message: "No se pudo conectar con la base de datos"
        });
    }
}
