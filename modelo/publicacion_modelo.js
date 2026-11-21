const path = require("path")
const crypto = require("crypto")
const supabase = require("../storage")
const resolver = require("./resolver")
const validaciones = require("../validaciones")

const SELECT_PUBLICACION = "id_publicacion, id_comunidad, id_estatus, titulo, descripcion, imagen, fecha_publicacion, cestatus(nombre)"

const BUCKET_EVIDENCIAS = process.env.SUPABASE_BUCKET_EVIDENCIAS || "evidencias"
const CARPETA_PUBLICACION = "publicacion"
const DURACION_URL = 60 * 60

const TIPOS_CONTENIDO = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png"
}

function errorConCodigo(mensaje, codigo) {
    const error = new Error(mensaje)
    error.code = codigo
    return error
}

const esUrl = clave => /^https?:\/\//i.test(clave)

async function subirImagen(imagen, idComunidad) {
    const mensaje = validaciones.imagen(imagen, "La imagen")
    if (mensaje) throw errorConCodigo(mensaje, "FORMATO_INVALIDO")
    const extension = path.extname(imagen.originalname).toLowerCase()
    const clave = `${CARPETA_PUBLICACION}/${idComunidad}/${crypto.randomUUID()}${extension}`
    resolver(await supabase.storage.from(BUCKET_EVIDENCIAS).upload(clave, imagen.buffer, {
        contentType: TIPOS_CONTENIDO[extension],
        upsert: false
    }))
    return clave
}

async function eliminarImagen(clave) {
    if (!clave || esUrl(clave)) return
    resolver(await supabase.storage.from(BUCKET_EVIDENCIAS).remove([clave]))
}

async function firmar(publicaciones) {
    const claves = publicaciones.map(p => p.imagen).filter(clave => clave && !esUrl(clave))
    if (!claves.length) return publicaciones
    let urls = new Map()
    try {
        const data = resolver(await supabase.storage.from(BUCKET_EVIDENCIAS).createSignedUrls(claves, DURACION_URL))
        urls = new Map(data.filter(fila => fila.signedUrl).map(fila => [fila.path, fila.signedUrl]))
    } catch (error) {
        console.error(error)
    }
    return publicaciones.map(p => ({ ...p, imagen: !p.imagen || esUrl(p.imagen) ? p.imagen : urls.get(p.imagen) ?? null }))
}

const aplanar = ({ cestatus, ...publicacion }) => ({ ...publicacion, estatus: cestatus?.nombre ?? null })

async function obtenerPorId(idPublicacion) {
    const data = resolver(await supabase
        .from("epublicacion")
        .select(SELECT_PUBLICACION)
        .eq("id_publicacion", idPublicacion)
        .maybeSingle())
    return data ? (await firmar([aplanar(data)]))[0] : null
}

async function listarPorComunidad(idComunidad) {
    const data = resolver(await supabase
        .from("epublicacion")
        .select(SELECT_PUBLICACION)
        .eq("id_comunidad", idComunidad)
        .order("fecha_publicacion", { ascending: false })
        .order("id_publicacion", { ascending: false }))
    return firmar(data.map(aplanar))
}

async function crear({ idComunidad, titulo, descripcion, idEstatus, imagen }) {
    const clave = imagen ? await subirImagen(imagen, idComunidad) : null
    try {
        const { id_publicacion } = resolver(await supabase
            .from("epublicacion")
            .insert({ id_comunidad: idComunidad, id_estatus: idEstatus, titulo, descripcion, imagen: clave })
            .select("id_publicacion")
            .single())
        return obtenerPorId(id_publicacion)
    } catch (error) {
        await eliminarImagen(clave).catch(console.error)
        throw error
    }
}

async function actualizar(idPublicacion, idComunidad, { titulo, descripcion, idEstatus, imagen }) {
    const actual = resolver(await supabase
        .from("epublicacion")
        .select("imagen")
        .eq("id_publicacion", idPublicacion)
        .eq("id_comunidad", idComunidad)
        .maybeSingle())
    if (!actual) return null
    const cambios = { titulo, descripcion, id_estatus: idEstatus }
    if (imagen) cambios.imagen = await subirImagen(imagen, idComunidad)
    let fila
    try {
        fila = resolver(await supabase
            .from("epublicacion")
            .update(cambios)
            .eq("id_publicacion", idPublicacion)
            .eq("id_comunidad", idComunidad)
            .select("id_publicacion")
            .maybeSingle())
    } catch (error) {
        await eliminarImagen(cambios.imagen).catch(console.error)
        throw error
    }
    if (!fila) {
        await eliminarImagen(cambios.imagen).catch(console.error)
        return null
    }
    if (cambios.imagen) await eliminarImagen(actual.imagen).catch(console.error)
    return obtenerPorId(idPublicacion)
}

async function eliminar(idPublicacion, idComunidad) {
    const fila = resolver(await supabase
        .from("epublicacion")
        .delete()
        .eq("id_publicacion", idPublicacion)
        .eq("id_comunidad", idComunidad)
        .select("imagen")
        .maybeSingle())
    if (!fila) return false
    await eliminarImagen(fila.imagen).catch(console.error)
    return true
}

module.exports = { obtenerPorId, listarPorComunidad, crear, actualizar, eliminar }
