const path = require("path")
const crypto = require("crypto")
const supabase = require("../storage")
const resolver = require("./resolver")
const validaciones = require("../validaciones")

const SELECT_SOLICITUD = "id_solicitud_mapa, id_comunidad, id_administrador, id_estatus, imagen_zona, detalles, archivos_mapa, fecha_solicitud, fecha_cierre, cestatus(nombre), mcomunidad(nombre)"

const BUCKET_EVIDENCIAS = process.env.SUPABASE_BUCKET_EVIDENCIAS || "evidencias"
const CARPETA_FOTOS = "mapa/fotos"
const CARPETA_GEOJSON = "mapa/geojson"
const DURACION_URL = 60 * 60
const ID_ESTADO_COMUNIDAD_NORMAL = 1
const ID_ESTATUS_PENDIENTE = 1
const ID_ESTATUS_EN_REVISION = 2
const ID_ESTATUS_EN_PROCESO = 3
const ID_ESTATUS_ATENDIDA = 4
const ESTATUS_ABIERTOS = [ID_ESTATUS_PENDIENTE, ID_ESTATUS_EN_REVISION, ID_ESTATUS_EN_PROCESO]

const TIPOS_CONTENIDO = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".geojson": "application/geo+json",
    ".json": "application/geo+json"
}

function errorConCodigo(mensaje, codigo) {
    const error = new Error(mensaje)
    error.code = codigo
    return error
}

const esUrl = clave => /^https?:\/\//i.test(clave)

async function subirArchivo(archivo, carpeta, idComunidad) {
    const extension = path.extname(archivo.originalname).toLowerCase()
    const clave = `${carpeta}/${idComunidad}/${crypto.randomUUID()}${extension}`
    resolver(await supabase.storage.from(BUCKET_EVIDENCIAS).upload(clave, archivo.buffer, {
        contentType: TIPOS_CONTENIDO[extension],
        upsert: false
    }))
    return clave
}

async function eliminarArchivo(clave) {
    if (!clave || esUrl(clave)) return
    resolver(await supabase.storage.from(BUCKET_EVIDENCIAS).remove([clave]))
}

async function firmar(solicitudes) {
    const claves = solicitudes.flatMap(s => [s.imagen_zona, s.archivos_mapa]).filter(clave => clave && !esUrl(clave))
    if (!claves.length) return solicitudes
    let urls = new Map()
    try {
        const data = resolver(await supabase.storage.from(BUCKET_EVIDENCIAS).createSignedUrls(claves, DURACION_URL))
        urls = new Map(data.filter(fila => fila.signedUrl).map(fila => [fila.path, fila.signedUrl]))
    } catch (error) {
        console.error(error)
    }
    const url = clave => !clave || esUrl(clave) ? clave : urls.get(clave) ?? null
    return solicitudes.map(s => ({ ...s, imagen_zona: url(s.imagen_zona), archivos_mapa: url(s.archivos_mapa) }))
}

function aplanar({ cestatus, mcomunidad, ...solicitud }) {
    return {
        ...solicitud,
        estatus: cestatus?.nombre ?? null,
        comunidad: mcomunidad?.nombre ?? null
    }
}

async function obtenerPorId(idSolicitud) {
    const data = resolver(await supabase
        .from("esolicitudmapa")
        .select(SELECT_SOLICITUD)
        .eq("id_solicitud_mapa", idSolicitud)
        .maybeSingle())
    return data ? (await firmar([aplanar(data)]))[0] : null
}

async function listarPorComunidad(idComunidad) {
    const data = resolver(await supabase
        .from("esolicitudmapa")
        .select(SELECT_SOLICITUD)
        .eq("id_comunidad", idComunidad)
        .order("id_solicitud_mapa", { ascending: false }))
    return firmar(data.map(aplanar))
}

async function listar(idEstatus) {
    let consulta = supabase.from("esolicitudmapa").select(SELECT_SOLICITUD)
    if (idEstatus !== undefined) consulta = consulta.eq("id_estatus", idEstatus)
    const data = resolver(await consulta.order("id_solicitud_mapa"))
    return firmar(data.map(aplanar))
}

async function crear({ idComunidad, detalles, imagen }) {
    const mensaje = validaciones.imagen(imagen, "La imagen de la zona")
    if (mensaje) throw errorConCodigo(mensaje, "FORMATO_INVALIDO")
    const comunidad = resolver(await supabase
        .from("mcomunidad")
        .select("id_comunidad")
        .eq("id_comunidad", idComunidad)
        .eq("id_estado", ID_ESTADO_COMUNIDAD_NORMAL)
        .maybeSingle())
    if (!comunidad) throw errorConCodigo("La comunidad no está disponible", "COMUNIDAD_NO_DISPONIBLE")
    const abiertas = resolver(await supabase
        .from("esolicitudmapa")
        .select("id_solicitud_mapa")
        .eq("id_comunidad", idComunidad)
        .in("id_estatus", ESTATUS_ABIERTOS)
        .limit(1))
    if (abiertas.length) throw errorConCodigo("La comunidad ya tiene una solicitud de mapa abierta", "SOLICITUD_ABIERTA")
    const clave = await subirArchivo(imagen, CARPETA_FOTOS, idComunidad)
    try {
        const { id_solicitud_mapa } = resolver(await supabase
            .from("esolicitudmapa")
            .insert({
                id_comunidad: idComunidad,
                id_estatus: ID_ESTATUS_PENDIENTE,
                imagen_zona: clave,
                detalles
            })
            .select("id_solicitud_mapa")
            .single())
        return obtenerPorId(id_solicitud_mapa)
    } catch (error) {
        await eliminarArchivo(clave).catch(console.error)
        throw error
    }
}

async function obtenerMapaAtendido(idComunidad, estatus = [ID_ESTATUS_ATENDIDA]) {
    const data = resolver(await supabase
        .from("esolicitudmapa")
        .select("archivos_mapa")
        .eq("id_comunidad", idComunidad)
        .in("id_estatus", estatus)
        .not("archivos_mapa", "is", null)
        .order("fecha_cierre", {ascending:false})
        .limit(1)
        .maybeSingle()
    )
    return data ? (await firmar([data])) [0].archivos_mapa : null;
}

async function actualizar(idSolicitud, filtros, cambios) {
    let consulta = supabase.from("esolicitudmapa").update(cambios).eq("id_solicitud_mapa", idSolicitud)
    for (const [columna, valor] of Object.entries(filtros)) consulta = consulta.eq(columna, valor)
    const fila = resolver(await consulta.select("id_solicitud_mapa").maybeSingle())
    return fila ? obtenerPorId(idSolicitud) : null
}

const aceptar = (idSolicitud, idAdministrador) =>
    actualizar(idSolicitud, { id_estatus: ID_ESTATUS_PENDIENTE }, { id_estatus: ID_ESTATUS_EN_PROCESO, id_administrador: idAdministrador })

async function subirMapa(idSolicitud, idAdministrador, archivo) {
    const mensaje = validaciones.geojson(archivo)
    if (mensaje) throw errorConCodigo(mensaje, "GEOJSON_INVALIDO")
    const filtros = { id_estatus: ID_ESTATUS_EN_PROCESO, id_administrador: idAdministrador }
    const actual = resolver(await supabase
        .from("esolicitudmapa")
        .select("id_comunidad, archivos_mapa")
        .eq("id_solicitud_mapa", idSolicitud)
        .match(filtros)
        .maybeSingle())
    if (!actual) return null
    const clave = await subirArchivo(archivo, CARPETA_GEOJSON, actual.id_comunidad)
    let solicitud
    try {
        solicitud = await actualizar(idSolicitud, filtros, { archivos_mapa: clave, id_estatus: ID_ESTATUS_EN_REVISION })
    } catch (error) {
        await eliminarArchivo(clave).catch(console.error)
        throw error
    }
    if (!solicitud) {
        await eliminarArchivo(clave).catch(console.error)
        return null
    }
    if (actual.archivos_mapa) await eliminarArchivo(actual.archivos_mapa).catch(console.error)
    return solicitud
}

const solicitarModificacion = (idSolicitud, idComunidad) =>
    actualizar(idSolicitud, { id_comunidad: idComunidad, id_estatus: ID_ESTATUS_EN_REVISION }, { id_estatus: ID_ESTATUS_EN_PROCESO })

const terminar = (idSolicitud, idComunidad) =>
    actualizar(idSolicitud, { id_comunidad: idComunidad, id_estatus: ID_ESTATUS_EN_REVISION }, { id_estatus: ID_ESTATUS_ATENDIDA, fecha_cierre: new Date().toISOString() })

module.exports = {
    obtenerPorId, listarPorComunidad, listar, crear,
    aceptar, subirMapa, solicitarModificacion, terminar,
    obtenerMapaAtendido
}
