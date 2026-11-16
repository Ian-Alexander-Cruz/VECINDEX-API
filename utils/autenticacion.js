const jwt = require("jsonwebtoken")
const UsuarioModel = require("../modelo/usuario_modelo")

const ID_ESTADO_NORMAL = 1
const MENSAJES_ESTADO = {
    2: "La cuenta está baneada",
    3: "La cuenta está pendiente de aprobación",
    4: "La cuenta está suspendida",
    5: "La cuenta fue eliminada"
}

// Los administradores no tienen estado (id_estado null); cualquier otro usuario sin estado no puede operar
function mensajeCuentaBloqueada(idEstado, rol) {
    if (idEstado === null) return rol === "administrador" ? null : "La cuenta no está activa"
    if (idEstado === ID_ESTADO_NORMAL) return null
    return MENSAJES_ESTADO[idEstado] ?? "La cuenta no está activa"
}

async function autenticar(req, res, next) {
    const encabezado = req.headers.authorization || ""
    const token = encabezado.startsWith("Bearer ") ? encabezado.slice(7) : null
    if (!token) return res.status(401).json({error: "Token requerido"})
    try{
        req.usuario = jwt.verify(token, process.env.JWT_SECRET)
    }catch {
        return res.status(401).json({error: "Token inválido o expirado"})
    }
    // Un idUsuario no numérico, aunque venga firmado, haría fallar el cast en PostgreSQL con un 500.
    // Solo número o texto de dígitos (descarta true, "", null) dentro del rango de integer de PostgreSQL
    const valorId = req.usuario.idUsuario
    const idUsuario = Number(valorId)
    const idValido = (typeof valorId === "number" || (typeof valorId === "string" && /^\d+$/.test(valorId))) && Number.isInteger(idUsuario) && idUsuario >= 1 && idUsuario <= 2147483647
    if (!idValido) return res.status(401).json({error: "Token inválido o expirado"})
    try {
        const cuenta = await UsuarioModel.obtenerEstado(idUsuario)
        if (!cuenta) return res.status(401).json({error: "Token inválido o expirado"})
        // El rol efectivo sale de la BD: el del token solo sirve para identificar al usuario
        // TODO: valorar si, además de crol, hay que exigir la fila de madministrador para el rol administrador
        req.usuario.rol = cuenta.rol
        // Solo el administrador no tiene estado; un habitante o representante sin fila no debe pasar
        if (cuenta.id_estado === null && cuenta.rol !== "administrador") return res.status(401).json({error: "Token inválido o expirado"})
        const mensaje = mensajeCuentaBloqueada(cuenta.id_estado, cuenta.rol)
        if (mensaje) return res.status(403).json({error: mensaje})
    } catch (error) {
        console.error(error)
        return res.status(500).json({error: "Ocurrió un error interno, intenta de nuevo"})
    }
    next()
}

const soloRol = (...roles) =>(req, res, next) => roles.includes(req.usuario.rol) ? next() : res.status(403).json({error: "No tienes permiso para esta accion"})

module.exports = { autenticar, soloRol, mensajeCuentaBloqueada }
