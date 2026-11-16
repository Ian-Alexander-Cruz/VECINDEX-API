const supabase = require("../storage")
const resolver = require("./resolver")

const COLUMNAS_USUARIO = "id_usuario, id_rol, correo, nombre, fecha_registro"
const COLUMNAS_PERFIL = ${COLUMNAS_USUARIO}, crol(nombre)

function conRol(data) {
    if (!data) return null
    const { crol, ...usuario } = data
    return { ...usuario, rol: crol.nombre.toLowerCase() }
}

async function buscarPorCorreo(correo) {
    const data = resolver(await supabase
        .from("musuario")
        .select("id_usuario, id_rol, correo, nombre, contrasena, crol(nombre), mhabitante(id_habitante, id_estado), mrepresentante(id_representante, id_estado), madministrador(id_administrador, clave)")
        .eq("correo", correo)
        .maybeSingle())
    if (!data) return null
    const { crol, mhabitante, mrepresentante, madministrador, ...usuario } = data
    return {
        ...usuario,
        rol: crol.nombre.toLowerCase(),
        id_habitante: mhabitante?.id_habitante ?? null,
        id_representante: mrepresentante?.id_representante ?? null,
        id_administrador: madministrador?.id_administrador ?? null,
        id_estado: mhabitante?.id_estado ?? mrepresentante?.id_estado ?? null,
        clave: madministrador?.clave ?? null
    }
}