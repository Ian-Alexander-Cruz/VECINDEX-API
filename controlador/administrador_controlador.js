const bcrypt = require("bcryptjs")
const AdministradorModel = require("../modelo/administrador_modelo")
const UsuarioModel = require("../modelo/usuario_modelo")
const validaciones = require("../validaciones")

const COSTO_HASH = 10

function aplanar({ musuario, ...administrador }) {
    return {
        ...administrador,
        ...musuario
    }
}

function responderError(res, error) {
    console.error(error)
    if (error.claveUsada) return res.status(400).json({ error: "La clave de administrador no es válida" })
    if (error.code === "23505") return res.status(409).json({ error: "El correo ya está registrado" })
    res.status(500).json({ error: "Ocurrió un error interno, intenta de nuevo" })
}

async function registrar(req, res) {
    const { contrasena, clave } = req.body
    const errorValidacion = validaciones.registroAdministrador(req.body)
    if (errorValidacion) return res.status(400).json({ error: errorValidacion })
    try {
        if (!await AdministradorModel.validarClave(clave)) return res.status(400).json({ error: "La clave de administrador no es válida" })
        const { nombre, correo } = validaciones.normalizar(req.body)
        if (await UsuarioModel.buscarPorCorreo(correo)) return res.status(409).json({ error: "El correo ya está registrado" })
        const hash = await bcrypt.hash(contrasena, COSTO_HASH)
        const { id_rol, ...administrador } = await AdministradorModel.crear({ nombre, correo, contrasena: hash, clave })
        res.status(201).json(administrador)
    } catch (error) {
        responderError(res, error)
    }
}

async function obtenerPerfil(req, res) {
    try {
        const administrador = await AdministradorModel.obtenerPorId(req.usuario.idAdministrador)
        if (!administrador) return res.status(404).json({ error: "Administrador no encontrado" })
        res.json(aplanar(administrador))
    } catch (error) {
        responderError(res, error)
    }
}

module.exports = { registrar, obtenerPerfil }
