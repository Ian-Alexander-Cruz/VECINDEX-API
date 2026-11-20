const supabase = require("../storage")
const resolver = require("./resolver")

const COLUMNAS_USUARIO = "id_usuario, id_rol, correo, nombre, fecha_registro"
const COLUMNAS_PERFIL = `${COLUMNAS_USUARIO}, crol(nombre)`

// Cambia crol { nombre } por rol en minÃºsculas, igual que en el login
function conRol(data) {
    if (!data) return null
    const { crol, ...usuario } = data
    return { ...usuario, rol: crol.nombre.toLowerCase() }
}

async function buscarPorCorreo(correo) {
    const data = resolver(await supabase
        .from("musuario")
        .select("id_usuario, id_rol, correo, nombre, contrasena, crol(nombre), mhabitante(id_habitante, id_estado), mrepresentante(id_representante, id_estado), madministrador(id_administrador, clave, cclaveadministrador(estado))")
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
        clave: madministrador?.clave ?? null,
        clave_activa: madministrador ? madministrador.cclaveadministrador?.estado === true : null
    }
}

async function obtenerPorId(id) {
    return conRol(resolver(await supabase.from("musuario").select(COLUMNAS_PERFIL).eq("id_usuario", id).maybeSingle()))
}

// null si el usuario no existe; { id_estado: null, rol } para administradores (no tienen estado)
// El rol sale de crol, no del token: el JWT solo aporta el id del usuario
async function obtenerEstado(id) {
    const data = resolver(await supabase
        .from("musuario")
        .select("mhabitante(id_estado), mrepresentante(id_estado), madministrador(id_administrador, cclaveadministrador(estado)), crol(nombre)")
        .eq("id_usuario", id)
        .maybeSingle())
    if (!data) return null
    return {
        id_estado: data.mhabitante?.id_estado ?? data.mrepresentante?.id_estado ?? null,
        id_administrador: data.madministrador?.id_administrador ?? null,
        clave_activa: data.madministrador ? data.madministrador.cclaveadministrador?.estado === true : null,
        rol: data.crol?.nombre?.toLowerCase() ?? null
    }
}

async function obtenerIdRol(nombre) {
    return resolver(await supabase.from("crol").select("id_rol").ilike("nombre", nombre).single()).id_rol
}

async function crear({ idRol, correo, nombre, contrasena }) {
    return resolver(await supabase
        .from("musuario")
        .insert({ id_rol: idRol, correo, nombre, contrasena })
        .select(COLUMNAS_USUARIO)
        .single())
}

async function actualizar(id, { nombre, correo, contrasena }) {
    const campos = Object.fromEntries(
        Object.entries({ nombre, correo, contrasena }).filter(([, valor]) => valor !== undefined)
    )
    if (!Object.keys(campos).length) return obtenerPorId(id)
    return conRol(resolver(await supabase
        .from("musuario")
        .update(campos)
        .eq("id_usuario", id)
        .select(COLUMNAS_PERFIL)
        .maybeSingle()))
}

async function eliminar(id) {
    resolver(await supabase.from("musuario").delete().eq("id_usuario", id))
}

async function buscarEstado(nombre){
    const texto = String(nombre ?? "").trim()
    if(!/^[A-Za-z]+$/.test(texto)) return null
    const data = resolver(
        await supabase
            .from("cestado")
            .select("id_estado")
            .ilike("nombre", texto)
            .maybeSingle()
    )
    return data?.id_estado ?? null
}

module.exports = { buscarPorCorreo, obtenerPorId, obtenerEstado, obtenerIdRol, crear, actualizar, eliminar, buscarEstado}