const supabase = require("../storage")
const resolver = require ("./resolver")
const UsuarioModel = require("./usuario_modelo")

const SELECT_ADMINISTRADOR = "id_administrador, musuario(id_usuario, nombre, correo, fecha_registro)"


async function validarClave(clave) {
    const valor = String(clave ?? "").trim()
    if (!valor) return false

    const catalogo = resolver(await supabase
        .from("cclaveadministrador")
        .select("estado")
        .eq("clave", valor)
        .maybeSingle())
    if (!catalogo?.estado) return false

    const usada = resolver(await supabase
        .from("madministrador")
        .select("id_administrador")
        .eq("clave", valor)
        .maybeSingle())
    return !usada
}

async function crear({ nombre, correo, contrasena, clave }) {
    const valor = String(clave ?? "").trim()
    const idRol = await UsuarioModel.obtenerIdRol("administrador")
    const usuario = await UsuarioModel.crear({ idRol, nombre, correo, contrasena })
    const { data, error } = await supabase.from("madministrador")
        .insert({ id_usuario: usuario.id_usuario, clave: valor })
        .select("id_administrador")
        .single()

    if (error) {
        if (error.code === "23505") error.claveUsada = true
        await UsuarioModel.eliminar(usuario.id_usuario).catch(() => {})
        throw error
    }

    return {...usuario, id_administrador: data.id_administrador}
}



async function obtenerPorId(idAdministrador) {
    return resolver(await supabase
        .from("madministrador")
        .select(SELECT_ADMINISTRADOR)
        .eq("id_administrador", idAdministrador)
        .maybeSingle())
}

module.exports = { validarClave, crear, obtenerPorId }

