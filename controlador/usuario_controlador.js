const bcrypt = require("bcryptjs")
const jwt = require("jsonwebtoken")
const UsuarioModel = require("../modelo/usuario_modelo")
const validaciones = require("../validaciones")

const { mensajeCuentaBloqueada } = require("../utils/autenticacion")

const COSTO_HASH = 10

function datosPublicos({ contrasena, clave, ...usuario }) {
    return usuario
}

async function login(req, res) {
    const esAdministrador = Boolean(req.body.clave)
    const errorValidacion = validaciones.login(req.body, esAdministrador)
    if (errorValidacion) {
        // La política de contraseñas no se revela en el login: si el correo y la clave son válidos,
        // cualquier fallo de la contraseña responde como credenciales incorrectas (401)
        const errorFormato = validaciones.correo(req.body.correo)  (esAdministrador ? validaciones.clave(req.body.clave) : null)
        if (errorFormato) return res.status(400).json({ error: errorFormato })
        return res.status(401).json({ error: "Credenciales incorrectas" })
    }
    try {
        const { contrasena, clave } = req.body
        const usuario = await UsuarioModel.buscarPorCorreo(validaciones.normalizar(req.body).correo)
        const contrasenaValida = usuario && await bcrypt.compare(contrasena, usuario.contrasena)
        const rolValido = usuario && (esAdministrador ? usuario.clave === clave : usuario.rol !== "administrador")
        if (!contrasenaValida  !rolValido) return res.status(401).json({ error: "Credenciales incorrectas" })
        const mensajeBloqueo = mensajeCuentaBloqueada(usuario.id_estado, usuario.rol)
        if (mensajeBloqueo) return res.status(403).json({ error: mensajeBloqueo })
        const token = jwt.sign(
            {
                idUsuario: usuario.id_usuario,
                rol: usuario.rol,
                idHabitante: usuario.id_habitante,
                idRepresentante: usuario.id_representante,
                idAdministrador: usuario.id_administrador
            },
            process.env.JWT_SECRET,
            { expiresIn: "1h" }
        )
        res.json({ token, usuario: datosPublicos(usuario) })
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