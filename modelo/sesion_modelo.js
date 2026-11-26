const supabase = require("../storage")
const resolver = require("./resolver")
const { DURACION_SESION } = require("../utils/sesion")

async function crear({ idSesion, idUsuario, cliente, userAgent }) {
    const fechaExpiracion = new Date(Date.now() + DURACION_SESION * 1000).toISOString()
    return resolver(await supabase
        .from("msesion")
        .insert({ id_sesion: idSesion, id_usuario: idUsuario, cliente, fecha_expiracion: fechaExpiracion, user_agent: userAgent }))
}

async function esValida(idSesion, idUsuario) {
    const data = resolver(await supabase
        .from("msesion")
        .select("id_sesion")
        .eq("id_sesion", idSesion)
        .eq("id_usuario", idUsuario)
        .eq("revocada", false)
        .gt("fecha_expiracion", new Date().toISOString())
        .maybeSingle())
    return Boolean(data)
}

const revocar = async idSesion => resolver(await supabase.from("msesion").update({ revocada: true }).eq("id_sesion", idSesion))

const revocarTodas = async idUsuario => resolver(await supabase
    .from("msesion")
    .update({ revocada: true })
    .eq("id_usuario", idUsuario)
    .eq("revocada", false))

const revocarOtras = async (idUsuario, idSesionActual) => resolver(await supabase
    .from("msesion")
    .update({ revocada: true })
    .eq("id_usuario", idUsuario)
    .neq("id_sesion", idSesionActual)
    .eq("revocada", false))

module.exports = { crear, esValida, revocar, revocarTodas, revocarOtras }
