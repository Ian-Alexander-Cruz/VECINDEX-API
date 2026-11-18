const jwt = require("jsonwebtoken")
const UsuarioModel = require("../modelo/usuario_modelo")
const SesionModel = require("../modelo/sesion_modelo")
const { leerToken, esUuid } = require("./sesion")

const ID_ESTADO_NORMAL = 1
const MENSAJES_ESTADO = {
    2: "La cuenta está baneada",
    3: "La cuenta está pendiente de aprobación",
    4: "La cuenta está suspendida",
    5: "La cuenta fue eliminada"
}

function mensajeCuentaBloqueada(idEstado, rol, claveActiva) {
    if (rol === "administrador" && claveActiva === false) return "La clave de administrador fue revocada"
    if (idEstado === null) return rol === "administrador" ? null : "La cuenta no está activa"
    if (idEstado === ID_ESTADO_NORMAL) return null
    return MENSAJES_ESTADO[idEstado] ?? "La cuenta no está activa"
}

async function autenticar(req, res, next) {
    const credencial = leerToken(req)
    if (!credencial) return res.status(401).json({error: "Token requerido"})
    try{
        req.usuario = jwt.verify(credencial.token, process.env.JWT_SECRET)
    }catch {
        return res.status(401).json({error: "Token inválido o expirado"})
    }
    const valorId = req.usuario.idUsuario
    const idUsuario = Number(valorId)
    const idValido = (typeof valorId === "number" || (typeof valorId === "string" && /^\d+$/.test(valorId))) && Number.isInteger(idUsuario) && idUsuario >= 1 && idUsuario <= 2147483647
    if (!idValido) return res.status(401).json({error: "Token inválido o expirado"})
    if (!esUuid(req.usuario.sid)) return res.status(401).json({error: "Token inválido o expirado"})
    req.usuario.idSesion = req.usuario.sid
    try {
        const cuenta = await UsuarioModel.obtenerEstado(idUsuario)
        if (!cuenta) return res.status(401).json({error: "Token inválido o expirado"})
        req.usuario.rol = cuenta.rol
        if (cuenta.rol === "administrador" && cuenta.id_administrador === null) return res.status(401).json({error: "Token inválido o expirado"})
        if (cuenta.id_estado === null && cuenta.rol !== "administrador") return res.status(401).json({error: "Token inválido o expirado"})
        const mensaje = mensajeCuentaBloqueada(cuenta.id_estado, cuenta.rol, cuenta.clave_activa)
        if (mensaje) return res.status(403).json({error: mensaje})
        if (!await SesionModel.esValida(req.usuario.sid, idUsuario)) return res.status(401).json({error: "Token inválido o expirado"})
    } catch (error) {
        console.error(error)
        return res.status(500).json({error: "Ocurrió un error interno, intenta de nuevo"})
    }
    next()
}

const soloRol = (...roles) =>(req, res, next) => roles.includes(req.usuario.rol) ? next() : res.status(403).json({error: "No tienes permiso para esta accion"})

module.exports = { autenticar, soloRol, mensajeCuentaBloqueada }
