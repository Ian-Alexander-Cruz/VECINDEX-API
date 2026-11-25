const crypto = require("crypto")
const bcrypt = require("bcryptjs")
const jwt = require("jsonwebtoken")
const UsuarioModel = require("../modelo/usuario_modelo")
const SesionModel = require("../modelo/sesion_modelo")
const validaciones = require("../validaciones")

const { mensajeCuentaBloqueada } = require("../utils/autenticacion")
const { DURACION_SESION, esUuid, ponerCookie, limpiarCookie, leerToken } = require("../utils/sesion")

const COSTO_HASH = 10

function datosPublicos({ contrasena, clave, clave_activa, ...usuario }) {
    return usuario
}


async function iniciarSesion(req, res, cliente) {

    try {
        const { contrasena } = req.body
        const usuario = await UsuarioModel.buscarPorCorreo(validaciones.normalizar(req.body).correo)
        const contrasenaValida = usuario && await bcrypt.compare(contrasena, usuario.contrasena)
        const rolValido = usuario &&  (usuario.rol === "administrador" || usuario.rol === "representante" || usuario.rol === "habitante")
        if (!contrasenaValida || !rolValido) return res.status(401).json({ error: "Credenciales incorrectas" })
        const mensajeBloqueo = mensajeCuentaBloqueada(usuario.id_estado, usuario.rol, usuario.clave_activa)
        if (mensajeBloqueo) return res.status(403).json({ error: mensajeBloqueo })

        const idSesion = crypto.randomUUID()
        const token = jwt.sign(
            {
                idUsuario: usuario.id_usuario,
                rol: usuario.rol,
                idHabitante: usuario.id_habitante,
                idRepresentante: usuario.id_representante,
                idAdministrador: usuario.id_administrador,
                sid: idSesion
            },
            process.env.JWT_SECRET,
            { expiresIn: DURACION_SESION }
        )
        await SesionModel.crear({
            idSesion,
            idUsuario: usuario.id_usuario,
            cliente,
            userAgent: req.get("user-agent")
        })

        if (cliente === "web" && process.env.COOKIE_ACTIVA === "true") ponerCookie(res, token)
        res.json({ token, usuario: datosPublicos(usuario) })
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: "Ocurrió un error interno, intenta de nuevo" })
    }
}

const loginMovil = (req, res) => iniciarSesion(req, res, "movil")
const loginWeb = (req, res) => iniciarSesion(req, res, "web")

async function cerrarSesion(req, res) {
    try {
        const credencial = leerToken(req)
        if (credencial) {
            let sid
            try {
                sid = jwt.verify(credencial.token, process.env.JWT_SECRET).sid
            } catch {}
            if (esUuid(sid)) await SesionModel.revocar(sid)
        }
        limpiarCookie(res)
        res.status(204).end()
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: "Ocurrió un error interno, intenta de nuevo" })
    }
}

async function obtenerPerfil(req, res) {
    try {
        const usuario = await UsuarioModel.obtenerPorId(req.usuario.idUsuario)
        if (!usuario) return res.status(404).json({ error: "Usuario no encontrado" })
        res.json(usuario)
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: "Ocurrió un error interno, intenta de nuevo" })
    }
}

async function editarPerfil(req, res) {
    const errorValidacion = validaciones.perfil(req.body)
    if (errorValidacion) return res.status(400).json({ error: errorValidacion })
    try {
        const { contrasena } = req.body
        const { nombre, correo } = validaciones.normalizar(req.body)
        const hash = contrasena ? await bcrypt.hash(contrasena, COSTO_HASH) : undefined
        const usuario = await UsuarioModel.actualizar(req.usuario.idUsuario, { nombre, correo, contrasena: hash })
        if (!usuario) return res.status(404).json({ error: "Usuario no encontrado" })
        if (hash) await SesionModel.revocarOtras(req.usuario.idUsuario, req.usuario.idSesion)
        res.json(usuario)
    } catch (error) {
        if (error.code === "23505") return res.status(409).json({ error: "El correo ya está registrado" })
        console.error(error)
        res.status(500).json({ error: "Ocurrió un error interno, intenta de nuevo" })
    }
}

async function editarUsuario(req, res) {
    const id = validaciones.idEntero(req.params.id)
    if (id === null) return res.status(400).json({ error: "El id no es válido" })
    const errorValidacion = validaciones.perfil(req.body)
    if (errorValidacion) return res.status(400).json({ error: errorValidacion })
    try {
        const actual = await UsuarioModel.obtenerPorId(id)
        if (!actual) return res.status(404).json({ error: "Usuario no encontrado" })
        if (actual.rol === "administrador" && id !== req.usuario.idUsuario) return res.status(403).json({ error: "No puedes editar a otro administrador" })
        const { contrasena } = req.body
        const { nombre, correo } = validaciones.normalizar(req.body)
        const hash = contrasena ? await bcrypt.hash(contrasena, COSTO_HASH) : undefined
        const usuario = await UsuarioModel.actualizar(id, { nombre, correo, contrasena: hash })
        if (!usuario) return res.status(404).json({ error: "Usuario no encontrado" })
        if (hash) await SesionModel.revocarTodas(id)
        res.json(usuario)
    } catch (error) {
        if (error.code === "23505") return res.status(409).json({ error: "El correo ya está registrado" })
        console.error(error)
        res.status(500).json({ error: "Ocurrió un error interno, intenta de nuevo" })
    }
}

module.exports = { loginMovil, loginWeb, cerrarSesion, obtenerPerfil, editarPerfil, editarUsuario}
