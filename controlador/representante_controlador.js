const bcrypt = require("bcryptjs")
const RepresentanteModel = require("../modelo/representante_modelo")
const validaciones = require("../validaciones")

const COSTO_HASH = 10

const idValido = valor => /^\d+$/.test(valor) && Number(valor) >= 1 && Number(valor) <= 2147483647

function responderError(res, error) {
    console.error(error)
    if (error.code === "23505") return res.status(409).json({ error: "El correo ya está registrado" })
    res.status(500).json({ error: "Error interno del servidor, intenta de nuevo" })
}