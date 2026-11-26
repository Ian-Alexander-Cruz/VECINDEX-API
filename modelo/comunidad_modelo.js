const path = require("path")
const crypto = require("crypto")
const supabase = require("../storage")
const resolver = require("./resolver")
const validaciones = require("../validaciones")

const SELECT_COMUNIDAD = "id_comunidad, id_representante, id_estado, nombre, descripcion, ubicacion, foto, maximo_habitantes, codigo, fecha_solicitud, fecha_revision, cestado(nombre)"

const BUCKET_EVIDENCIAS = process.env.SUPABASE_BUCKET_EVIDENCIAS || "evidencias"
const CARPETA_COMUNIDAD = "comunidad"
const DURACION_URL_EVIDENCIA = 60 * 60
const ID_ESTADO_NORMAL = 1
const ID_ESTADO_PENDIENTE = 3
const ID_ESTADO_SUSPENDIDO = 4
const ID_ESTADO_ELIMINADO = 5
const ID_ESTADO_RECHAZADO = 6
const ESTADOS_ACTIVOS = [ID_ESTADO_NORMAL, ID_ESTADO_PENDIENTE, ID_ESTADO_SUSPENDIDO]
const ESTADOS_EDITABLES = [ID_ESTADO_NORMAL, ID_ESTADO_PENDIENTE]
const ESTADOS_FINALES = [ID_ESTADO_ELIMINADO, ID_ESTADO_RECHAZADO]
const CARACTERES_CODIGO = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"

const TIPOS_CONTENIDO = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png"
}

function generarCodigo() {
    return Array.from({ length: 4 }, () =>
        Array.from({ length: 5 }, () => CARACTERES_CODIGO[crypto.randomInt(CARACTERES_CODIGO.length)]).join("")
    ).join("-")
}

function errorConCodigo(mensaje, codigo) {
    const error = new Error(mensaje)
    error.code = codigo
    return error
}

function validarFoto(foto) {
    const mensaje = validaciones.imagen(foto, "La foto de la unidad habitacional")
    if (mensaje) throw errorConCodigo(mensaje, "FORMATO_INVALIDO")
}

function validarMaximo(valor) {
    const maximo = validaciones.idEntero(valor)
    if (maximo === null) throw errorConCodigo("El máximo de habitantes no tiene un formato válido", "MAXIMO_INVALIDO")
    return maximo
}

const esUrl = clave => /^https?:\/\//i.test(clave)

async function subirFoto(foto, idComunidad) {
    validarFoto(foto)
    const extension = path.extname(foto.originalname).toLowerCase()
    const clave = `${CARPETA_COMUNIDAD}/${idComunidad}/${crypto.randomUUID()}${extension}`
    resolver(await supabase.storage.from(BUCKET_EVIDENCIAS).upload(clave, foto.buffer, {
        contentType: TIPOS_CONTENIDO[extension],
        upsert: false
    }))
    return clave
}

async function eliminarFoto(clave) {
    if (!clave || esUrl(clave)) return
    resolver(await supabase.storage.from(BUCKET_EVIDENCIAS).remove([clave]))
}

async function firmarFotos(comunidades) {
    const claves = comunidades.map(comunidad => comunidad.foto).filter(foto => foto && !esUrl(foto))
    if (!claves.length) return comunidades
    let urls = new Map()
    try {
        const data = resolver(await supabase.storage.from(BUCKET_EVIDENCIAS).createSignedUrls(claves, DURACION_URL_EVIDENCIA))
        urls = new Map(data.filter(fila => fila.signedUrl).map(fila => [fila.path, fila.signedUrl]))
    } catch (error) {
        console.error(error)
    }
    return comunidades.map(comunidad => !comunidad.foto || esUrl(comunidad.foto)
        ? comunidad
        : { ...comunidad, foto: urls.get(comunidad.foto) ?? null })
}

function aplanar({ cestado, ...comunidad }) {
    return {
        ...comunidad,
        estado: cestado?.nombre ?? null
    }
}

async function prepararUna(data) {
    return data ? (await firmarFotos([aplanar(data)]))[0] : null
}

async function contarIntegrantes(idComunidad) {
    const { count, error } = await supabase
        .from("dintegrante")
        .select("id_integrante", { count: "exact", head: true })
        .eq("id_comunidad", idComunidad)
        .eq("id_estado", ID_ESTADO_NORMAL)
    if (error) throw error
    return count ?? 0
}

async function crear({ idRepresentante, nombre, descripcion, ubicacion, maximoHabitantes, foto }) {
    const maximo = validarMaximo(maximoHabitantes)
    validarFoto(foto)
    const activas = resolver(await supabase
        .from("mcomunidad")
        .select("id_comunidad")
        .eq("id_representante", idRepresentante)
        .in("id_estado", ESTADOS_ACTIVOS)
        .limit(1))
    if (activas.length) throw errorConCodigo("El representante ya tiene una comunidad activa", "COMUNIDAD_EXISTENTE")
    const { id_comunidad } = resolver(await supabase
        .from("mcomunidad")
        .insert({
            id_representante: idRepresentante,
            id_estado: ID_ESTADO_PENDIENTE,
            nombre,
            descripcion,
            ubicacion,
            maximo_habitantes: maximo,
            codigo: generarCodigo()
        })
        .select("id_comunidad")
        .single())
    let clave = null
    try {
        clave = await subirFoto(foto, id_comunidad)
        resolver(await supabase
            .from("mcomunidad")
            .update({ foto: clave })
            .eq("id_comunidad", id_comunidad))
    } catch (error) {
        if (clave) await eliminarFoto(clave).catch(console.error)
        const { error: errorBorrado } = await supabase.from("mcomunidad").delete().eq("id_comunidad", id_comunidad)
        if (errorBorrado) console.error(errorBorrado)
        throw error
    }
    return obtenerPorId(id_comunidad)
}

async function obtenerPorId(idComunidad, incluirEliminadas = false) {
    let consulta = supabase
        .from("mcomunidad")
        .select(SELECT_COMUNIDAD)
        .eq("id_comunidad", idComunidad)
    if (!incluirEliminadas) consulta = consulta.neq("id_estado", ID_ESTADO_ELIMINADO)
    return prepararUna(resolver(await consulta.maybeSingle()))
}

async function obtenerPorRepresentante(idRepresentante) {
    return prepararUna(resolver(await supabase
        .from("mcomunidad")
        .select(SELECT_COMUNIDAD)
        .eq("id_representante", idRepresentante)
        .neq("id_estado", ID_ESTADO_ELIMINADO)
        .order("id_comunidad", { ascending: false })
        .limit(1)
        .maybeSingle()))
}

async function listarPorEstado(idEstado) {
    const data = resolver(await supabase
        .from("mcomunidad")
        .select(SELECT_COMUNIDAD)
        .eq("id_estado", idEstado)
        .order("id_comunidad"))
    return firmarFotos(data.map(aplanar))
}

const listar = () => listarPorEstado(ID_ESTADO_NORMAL)
const listarPendientes = () => listarPorEstado(ID_ESTADO_PENDIENTE)

async function buscarPorNombre(texto) {
    const busqueda = String(texto ?? "").trim().replace(/[%_*]/g, "")
    if (!busqueda) return listar()
    const data = resolver(await supabase
        .from("mcomunidad")
        .select(SELECT_COMUNIDAD)
        .ilike("nombre", `%${busqueda}%`)
        .eq("id_estado", ID_ESTADO_NORMAL)
        .order("nombre"))
    return firmarFotos(data.map(aplanar))
}

async function actualizar(idComunidad, { nombre, descripcion, ubicacion, maximoHabitantes, foto }) {
    const actual = resolver(await supabase
        .from("mcomunidad")
        .select("id_comunidad, id_estado, foto")
        .eq("id_comunidad", idComunidad)
        .neq("id_estado", ID_ESTADO_ELIMINADO)
        .maybeSingle())
    if (!actual) return null
    if (!ESTADOS_EDITABLES.includes(actual.id_estado)) throw errorConCodigo("La comunidad no se puede editar en su estado actual", "ESTADO_NO_EDITABLE")
    const cambios = {}
    if (nombre !== undefined) cambios.nombre = nombre
    if (descripcion !== undefined) cambios.descripcion = descripcion
    if (ubicacion !== undefined) cambios.ubicacion = ubicacion
    if (maximoHabitantes !== undefined) {
        const maximo = validarMaximo(maximoHabitantes)
        const integrantes = await contarIntegrantes(idComunidad)
        if (maximo < integrantes) throw errorConCodigo("El máximo de habitantes no puede ser menor a los integrantes actuales", "MAXIMO_INSUFICIENTE")
        cambios.maximo_habitantes = maximo
    }
    let clave = null
    let actualizado = true
    try {
        if (foto) clave = await subirFoto(foto, idComunidad)
        if (clave) cambios.foto = clave
        if (Object.keys(cambios).length) {
            actualizado = Boolean(resolver(await supabase
                .from("mcomunidad")
                .update(cambios)
                .eq("id_comunidad", idComunidad)
                .in("id_estado", ESTADOS_EDITABLES)
                .select("id_comunidad")
                .maybeSingle()))
        }
    } catch (error) {
        if (clave) await eliminarFoto(clave).catch(console.error)
        if (error.code === "VX002") throw errorConCodigo("El máximo de habitantes no puede ser menor a los integrantes actuales", "MAXIMO_INSUFICIENTE")
        throw error
    }
    if (!actualizado) {
        if (clave) await eliminarFoto(clave).catch(console.error)
        return null
    }
    if (clave && actual.foto) await eliminarFoto(actual.foto).catch(console.error)
    return obtenerPorId(idComunidad)
}

async function validarRepresentanteLibre(idRepresentante, idComunidad) {
    const representante = resolver(await supabase
        .from("mrepresentante")
        .select("id_representante")
        .eq("id_representante", idRepresentante)
        .eq("id_estado", ID_ESTADO_NORMAL)
        .maybeSingle())
    if (!representante) throw errorConCodigo("El representante no está disponible", "REPRESENTANTE_NO_DISPONIBLE")
    const activas = resolver(await supabase
        .from("mcomunidad")
        .select("id_comunidad")
        .eq("id_representante", idRepresentante)
        .in("id_estado", ESTADOS_ACTIVOS)
        .neq("id_comunidad", idComunidad)
        .limit(1))
    if (activas.length) throw errorConCodigo("El representante ya tiene una comunidad activa", "COMUNIDAD_EXISTENTE")
}

async function cambiarEstado(idComunidad, idEstado, estadosOrigen) {
    if (ESTADOS_FINALES.includes(idEstado)) throw errorConCodigo("El estado no se puede aplicar con este cambio", "ESTADO_NO_PERMITIDO")
    const actual = resolver(await supabase
        .from("mcomunidad")
        .select("id_estado, id_representante")
        .eq("id_comunidad", idComunidad)
        .in("id_estado", estadosOrigen)
        .maybeSingle())
    if (!actual) return null
    if (actual.id_estado === ID_ESTADO_ELIMINADO) await validarRepresentanteLibre(actual.id_representante, idComunidad)
    const datos = resolver(await supabase
        .from("mcomunidad")
        .update({ id_estado: idEstado, fecha_revision: new Date().toISOString() })
        .eq("id_comunidad", idComunidad)
        .eq("id_estado", actual.id_estado)
        .select("id_comunidad")
        .maybeSingle())
    return datos ? obtenerPorId(idComunidad) : null
}

async function quitarRepresentante(idComunidad, idRepresentante) {
    return Boolean(resolver(await supabase
        .from("mcomunidad")
        .update({ id_representante: null, id_estado: ID_ESTADO_SUSPENDIDO, fecha_revision: new Date().toISOString() })
        .eq("id_comunidad", idComunidad)
        .eq("id_representante", idRepresentante)
        .in("id_estado", [ID_ESTADO_NORMAL, ID_ESTADO_SUSPENDIDO])
        .select("id_comunidad")
        .maybeSingle()))
}

async function finalizar(idComunidad, idEstado, estadosOrigen) {
    const fila = resolver(await supabase
        .from("mcomunidad")
        .update({ id_estado: idEstado, fecha_revision: new Date().toISOString() })
        .eq("id_comunidad", idComunidad)
        .in("id_estado", estadosOrigen)
        .select("id_comunidad, foto")
        .maybeSingle())
    if(idEstado === ID_ESTADO_RECHAZADO && fila?.foto){
        resolver(await supabase.from("mcomunidad").update({ foto: null }).eq("id_comunidad", idComunidad))
        await eliminarFoto(fila.foto).catch(console.error)
    }
    return Boolean(fila)
}

const eliminar = idComunidad => finalizar(idComunidad, ID_ESTADO_ELIMINADO, [...ESTADOS_ACTIVOS, ID_ESTADO_RECHAZADO])

async function rechazar(idComunidad) {
    return await finalizar(idComunidad, ID_ESTADO_RECHAZADO, [ID_ESTADO_PENDIENTE]) ? obtenerPorId(idComunidad) : null
}

async function asignarRepresentante(idComunidad, idRepresentante) {
    await validarRepresentanteLibre(idRepresentante, idComunidad)
    const fila = resolver(await supabase
        .from("mcomunidad")
        .update({ id_representante: idRepresentante, id_estado: ID_ESTADO_NORMAL, fecha_revision: new Date().toISOString() })
        .eq("id_comunidad", idComunidad)
        .in("id_estado", [ID_ESTADO_NORMAL, ID_ESTADO_SUSPENDIDO])
        .select("id_comunidad")
        .maybeSingle())
    return fila ? obtenerPorId(idComunidad) : null
}

async function listarDisponibles() {
    const comunidades = resolver(await supabase
        .from("mcomunidad")
        .select(SELECT_COMUNIDAD)
        .in("id_estado", [ID_ESTADO_NORMAL, ID_ESTADO_SUSPENDIDO])
        .order("id_comunidad"))
    const activos = resolver(await supabase
        .from("mrepresentante")
        .select("id_representante")
        .eq("id_estado", ID_ESTADO_NORMAL))
    const conRepresentante = new Set(activos.map(fila => String(fila.id_representante)))
    return firmarFotos(comunidades
        .filter(comunidad => !comunidad.id_representante || !conRepresentante.has(String(comunidad.id_representante)))
        .map(aplanar))
}

async function unirRepresentante(idComunidad, idRepresentante) {
    await validarRepresentanteLibre(idRepresentante, idComunidad)

    const comunidad = resolver(await supabase
        .from("mcomunidad")
        .select("id_comunidad, id_representante, id_estado")
        .eq("id_comunidad", idComunidad)
        .maybeSingle())
    if (!comunidad || ![ID_ESTADO_NORMAL, ID_ESTADO_SUSPENDIDO].includes(comunidad.id_estado)) {
        throw errorConCodigo("La comunidad no está disponible", "COMUNIDAD_NO_DISPONIBLE")
    }

    if (comunidad.id_representante) {
        const actual = resolver(await supabase
            .from("mrepresentante")
            .select("id_estado")
            .eq("id_representante", comunidad.id_representante)
            .maybeSingle())
        if (actual && actual.id_estado === ID_ESTADO_NORMAL) {
            throw errorConCodigo("La comunidad ya tiene representante", "COMUNIDAD_CON_REPRESENTANTE")
        }
    }

    const fila = resolver(await supabase
        .from("mcomunidad")
        .update({ id_representante: idRepresentante, id_estado: ID_ESTADO_NORMAL, fecha_revision: new Date().toISOString() })
        .eq("id_comunidad", idComunidad)
        .in("id_estado", [ID_ESTADO_NORMAL, ID_ESTADO_SUSPENDIDO])
        .select("id_comunidad")
        .maybeSingle())
    return fila ? obtenerPorId(idComunidad) : null
}

module.exports = {
    crear, obtenerPorId, obtenerPorRepresentante, listar, listarPorEstado, listarPendientes,
    buscarPorNombre, contarIntegrantes, actualizar, cambiarEstado, eliminar, rechazar, asignarRepresentante, quitarRepresentante,
    listarDisponibles, unirRepresentante
}
