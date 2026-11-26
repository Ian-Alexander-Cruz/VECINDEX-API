const path = require("path")
const crypto = require("crypto")
const supabase = require("../storage")
const resolver = require("./resolver")

const SELECT_PETICION = "id_peticion, id_comunidad, id_habitante, id_tipo_problema, id_estatus, titulo, descripcion, ubicacion, detalle_ubicacion, latitud, longitud, total_apoyos, fecha_creacion, ctipoproblema(nombre), cestatus(nombre), devidencia(id_evidencia, foto, descripcion), mhabitante(musuario(nombre))"

const BUCKET_EVIDENCIAS = process.env.SUPABASE_BUCKET_EVIDENCIAS || "evidencias"
const CARPETA_PETICION = "peticion"
const DURACION_URL = 60 * 60
const ID_ESTATUS_PENDIENTE = 1

const TIPOS_CONTENIDO = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png"
}

const esUrl = clave => /^https?:\/\//i.test(clave)

async function subirFotos(fotos, idComunidad) {
    const claves = []
    try {
        for (const foto of fotos) {
            const extension = path.extname(foto.originalname).toLowerCase()
            const clave = `${CARPETA_PETICION}/${idComunidad}/${crypto.randomUUID()}${extension}`
            resolver(await supabase.storage.from(BUCKET_EVIDENCIAS).upload(clave, foto.buffer, {
                contentType: TIPOS_CONTENIDO[extension],
                upsert: false
            }))
            claves.push(clave)
        }
        return claves
    } catch (error) {
        await eliminarFotos(claves).catch(console.error)
        throw error
    }
}

async function eliminarFotos(claves) {
    const propias = claves.filter(clave => clave && !esUrl(clave))
    if (!propias.length) return
    resolver(await supabase.storage.from(BUCKET_EVIDENCIAS).remove(propias))
}

async function firmar(peticiones) {
    const claves = peticiones.flatMap(p => p.evidencias.map(e => e.foto)).filter(clave => clave && !esUrl(clave))
    if (!claves.length) return peticiones
    let urls = new Map()
    try {
        const data = resolver(await supabase.storage.from(BUCKET_EVIDENCIAS).createSignedUrls(claves, DURACION_URL))
        urls = new Map(data.filter(fila => fila.signedUrl).map(fila => [fila.path, fila.signedUrl]))
    } catch (error) {
        console.error(error)
    }
    return peticiones.map(p => ({
        ...p,
        evidencias: p.evidencias.map(e => ({ ...e, foto: esUrl(e.foto) ? e.foto : urls.get(e.foto) ?? null }))
    }))
}

const aplanar = ({ ctipoproblema, cestatus, devidencia, mhabitante, ...peticion }) => ({
    ...peticion,
    autor: mhabitante?.musuario?.nombre ?? null,
    tipo_problema: ctipoproblema?.nombre ?? null,
    estatus: cestatus?.nombre ?? null,
    evidencias: [...(devidencia ?? [])].sort((a, b) => a.id_evidencia - b.id_evidencia)
})

async function apoyosDe(idHabitante, idsPeticion) {
    if (!idHabitante || !idsPeticion.length) return null
    const data = resolver(await supabase
        .from("dapoyo")
        .select("id_peticion")
        .eq("id_habitante", idHabitante)
        .in("id_peticion", idsPeticion))
    return new Set(data.map(apoyo => apoyo.id_peticion))
}

async function preparar(filas, idHabitante) {
    const apoyos = await apoyosDe(idHabitante, filas.map(fila => fila.id_peticion))
    const peticiones = filas.map(fila => {
        const peticion = aplanar(fila)
        if (apoyos) {
            peticion.mi_apoyo = apoyos.has(peticion.id_peticion)
            peticion.es_mia = peticion.id_habitante === idHabitante
        }
        return peticion
    })
    return firmar(peticiones)
}

async function listarTipos() {
    return resolver(await supabase
        .from("ctipoproblema")
        .select("id_tipo_problema, nombre")
        .order("id_tipo_problema", { ascending: true }))
}

async function obtenerPorId(idPeticion, idHabitante) {
    const data = resolver(await supabase
        .from("epeticion")
        .select(SELECT_PETICION)
        .eq("id_peticion", idPeticion)
        .maybeSingle())
    return data ? (await preparar([data], idHabitante))[0] : null
}

async function listarPorComunidad(idComunidad, { idHabitante, porApoyos } = {}) {
    let consulta = supabase
        .from("epeticion")
        .select(SELECT_PETICION)
        .eq("id_comunidad", idComunidad)
    if (porApoyos) consulta = consulta.order("total_apoyos", { ascending: false })
    const data = resolver(await consulta
        .order("fecha_creacion", { ascending: false })
        .order("id_peticion", { ascending: false }))
    return preparar(data, idHabitante)
}

async function crear({ idComunidad, idHabitante, idTipoProblema, titulo, descripcion, ubicacion, detalleUbicacion, latitud, longitud, fotos }) {
    const claves = await subirFotos(fotos, idComunidad)
    let idPeticion = null
    try {
        idPeticion = resolver(await supabase
            .from("epeticion")
            .insert({
                id_comunidad: idComunidad,
                id_habitante: idHabitante,
                id_tipo_problema: idTipoProblema,
                id_estatus: ID_ESTATUS_PENDIENTE,
                titulo,
                descripcion,
                ubicacion,
                detalle_ubicacion: detalleUbicacion,
                latitud,
                longitud
            })
            .select("id_peticion")
            .single()).id_peticion
        if (claves.length) {
            resolver(await supabase
                .from("devidencia")
                .insert(claves.map(foto => ({ id_peticion: idPeticion, foto }))))
        }
    } catch (error) {
        if (idPeticion) await supabase.from("epeticion").delete().eq("id_peticion", idPeticion).then(resolver).catch(console.error)
        await eliminarFotos(claves).catch(console.error)
        throw error
    }
    return obtenerPorId(idPeticion, idHabitante)
}

async function cambiarEstatus(idPeticion, idComunidad, idEstatus) {
    const fila = resolver(await supabase
        .from("epeticion")
        .update({ id_estatus: idEstatus })
        .eq("id_peticion", idPeticion)
        .eq("id_comunidad", idComunidad)
        .select("id_peticion")
        .maybeSingle())
    return fila ? obtenerPorId(idPeticion) : null
}

async function eliminar(idPeticion, dueno) {
    const evidencias = resolver(await supabase
        .from("devidencia")
        .select("foto")
        .eq("id_peticion", idPeticion))
    const fila = resolver(await supabase
        .from("epeticion")
        .delete()
        .eq("id_peticion", idPeticion)
        .match(dueno)
        .select("id_peticion")
        .maybeSingle())
    if (!fila) return false
    await eliminarFotos(evidencias.map(e => e.foto)).catch(console.error)
    return true
}

async function apoyar(idPeticion, idHabitante) {
    resolver(await supabase
        .from("dapoyo")
        .insert({ id_peticion: idPeticion, id_habitante: idHabitante }))
    return obtenerPorId(idPeticion, idHabitante)
}

async function quitarApoyo(idPeticion, idHabitante) {
    const filas = resolver(await supabase
        .from("dapoyo")
        .delete()
        .eq("id_peticion", idPeticion)
        .eq("id_habitante", idHabitante)
        .select("id_apoyo"))
    return filas.length ? obtenerPorId(idPeticion, idHabitante) : null
}

module.exports = { listarTipos, obtenerPorId, listarPorComunidad, crear, cambiarEstatus, eliminar, apoyar, quitarApoyo }
