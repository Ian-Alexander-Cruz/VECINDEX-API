const path = require("path")
const crypto = require("crypto")
const supabase = require("../storage")
const resolver = require("./resolver")
const UsuarioModel = require("./usuario_modelo")
const {buscarEstado} = require("./usuario_modelo")

const SELECT_REPRESENTANTE = "id_representante, id_estado, constancia, vigencia, musuario(id_usuario, nombre, correo, fecha_registro), mcomunidad(id_comunidad, nombre, descripcion, ubicacion, foto, maximo_habitantes, fecha_solicitud, fecha_revision, cestado(nombre))"

const BUCKET_CONSTANCIAS = process.env.SUPABASE_BUCKET_CONSTANCIAS || "constancias"
const DURACION_URL_CONSTANCIA = 60 * 60
const ID_ESTADO_NORMAL = 1
const ID_ESTADO_ELIMINADO = 5
const TIPOS_CONTENIDO = {
    ".pdf": "application/pdf",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png"
}

async function subirConstancia(archivo, idUsuario) {
    if (!archivo?.buffer || !archivo?.originalname) throw new Error("La constancia no es un archivo válido")
    const extension = path.extname(archivo.originalname).toLowerCase()
    const clave = `representantes/${idUsuario}/${crypto.randomUUID()}${extension}`
    resolver(await supabase.storage.from(BUCKET_CONSTANCIAS).upload(clave, archivo.buffer, {
        contentType: TIPOS_CONTENIDO[extension],
        upsert: false
    }))
    return clave
}

async function eliminarConstancia(clave) {
    if (!clave || /^https?:\/\//i.test(clave)) return
    resolver(await supabase.storage.from(BUCKET_CONSTANCIAS).remove([clave]))
}

async function firmarConstancia(representante) {
    if (!representante?.constancia || /^https?:\/\//i.test(representante.constancia)) return representante
    try {
        const data = resolver(await supabase.storage.from(BUCKET_CONSTANCIAS).createSignedUrl(representante.constancia, DURACION_URL_CONSTANCIA))
        return { ...representante, constancia: data.signedUrl }
    } catch (error) {
        console.error(error)
        return { ...representante, constancia: null }
    }
}

function aplanarComunidad({ cestado, ...comunidad }) {
    return {
        ...comunidad,
        estado: cestado?.nombre ?? null
    }
}

function aplanar({ musuario, mcomunidad, ...representante }) {
    const fila = Array.isArray(mcomunidad) ? mcomunidad[0] : mcomunidad
    return {
        ...representante,
        ...musuario,
        comunidad: fila ? aplanarComunidad(fila) : null
    }
}

async function crear({ nombre, correo, contrasena, constancia, vigencia }) {
    const idRol = await UsuarioModel.obtenerIdRol("Representante")
    const usuario = await UsuarioModel.crear({ idRol, correo, nombre, contrasena })
    let clave = null
    try {
        clave = await subirConstancia(constancia, usuario.id_usuario)
        const data = resolver(await supabase
            .from("mrepresentante")
            .insert({ id_usuario: usuario.id_usuario, constancia: clave, vigencia, })
            .select("id_representante")
            .single())
        return { ...usuario, id_representante: data.id_representante }
    } catch (error) {
        if (clave) await eliminarConstancia(clave).catch(() => {})
        await UsuarioModel.eliminar(usuario.id_usuario).catch(() => {})
        throw error
    }
}

async function obtenerPorId(idRepresentante) {
    const data = resolver(await supabase.from("mrepresentante").select(SELECT_REPRESENTANTE).eq("id_representante", idRepresentante).neq("id_estado", ID_ESTADO_ELIMINADO).maybeSingle())
    return data ? firmarConstancia(aplanar(data)) : null
}

async function obtenerPorIdUsuario(idUsuario) {
    const data = resolver(await supabase.from("mrepresentante").select(SELECT_REPRESENTANTE).eq("id_usuario", idUsuario).neq("id_estado", ID_ESTADO_ELIMINADO).maybeSingle())
    return data ? firmarConstancia(aplanar(data)) : null
}

async function listarPorEstado(idEstado) {
    const data = resolver(await supabase.from("mrepresentante").select(SELECT_REPRESENTANTE).eq("id_estado", idEstado).order("id_representante"))
    return Promise.all(data.map(fila => firmarConstancia(aplanar(fila))))
}

const listar = () => listarPorEstado(ID_ESTADO_NORMAL)

async function actualizar(idRepresentante, { constancia, vigencia }) {
    const actual = resolver(await supabase
        .from("mrepresentante")
        .select("id_usuario, constancia")
        .eq("id_representante", idRepresentante)
        .neq("id_estado", ID_ESTADO_ELIMINADO)
        .maybeSingle())
    if (!actual) return null
    let nuevaConstancia = null
    try {
        nuevaConstancia = await subirConstancia(constancia, actual.id_usuario)
        resolver(await supabase
            .from("mrepresentante")
            .update({ constancia: nuevaConstancia, vigencia })
            .eq("id_representante", idRepresentante))
    } catch (error) {
        if (nuevaConstancia) await eliminarConstancia(nuevaConstancia).catch(() => {})
        throw error
    }
    if (actual.constancia) await eliminarConstancia(actual.constancia).catch(() => {})
    return obtenerPorId(idRepresentante)
}

async function eliminar(idRepresentante) {
    const actual = resolver(await supabase
        .from("mrepresentante")
        .select("constancia")
        .eq("id_representante", idRepresentante)
        .maybeSingle())
    resolver(await supabase
        .from("mrepresentante")
        .update({ id_estado: ID_ESTADO_ELIMINADO, constancia: null })
        .eq("id_representante", idRepresentante))
    if (actual?.constancia) await eliminarConstancia(actual.constancia).catch(console.error)
}

async function cambiarEstado(idRepresentante, idEstado){
    const datos = resolver(
        await supabase
        .from("mrepresentante")
        .update({ id_estado: idEstado })
        .eq("id_representante", idRepresentante)
        .neq("id_estado", ID_ESTADO_ELIMINADO)
        .select("id_representante")
        .maybeSingle()
    )
    return datos ? obtenerPorId(idRepresentante) : null
}

module.exports = { crear, obtenerPorId, obtenerPorIdUsuario, listar, listarPorEstado, actualizar, eliminar , buscarEstado, cambiarEstado}