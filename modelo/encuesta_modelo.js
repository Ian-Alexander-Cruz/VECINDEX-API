const supabase = require("../storage")
const resolver = require("./resolver")

const SELECT_ENCUESTA = "id_encuesta, id_comunidad, titulo, fecha_creacion, fecha_cierre, dopcionencuesta(id_opcion, opcion, total_votos)"

function errorConCodigo(mensaje, codigo) {
    const error = new Error(mensaje)
    error.code = codigo
    return error
}

const estaAbierta = encuesta => !encuesta.fecha_cierre || new Date(encuesta.fecha_cierre) > new Date()

function preparar({ dopcionencuesta, ...encuesta }, votos) {
    const opciones = [...(dopcionencuesta ?? [])].sort((a, b) => a.id_opcion - b.id_opcion)
    const preparada = {
        ...encuesta,
        abierta: estaAbierta(encuesta),
        total_votos: opciones.reduce((suma, opcion) => suma + opcion.total_votos, 0),
        opciones
    }
    if (votos) preparada.mi_voto = votos.get(encuesta.id_encuesta) ?? null
    return preparada
}

async function votosDe(idHabitante, idsEncuesta) {
    if (!idHabitante || !idsEncuesta.length) return null
    const data = resolver(await supabase
        .from("dvoto")
        .select("id_encuesta, id_opcion")
        .eq("id_habitante", idHabitante)
        .in("id_encuesta", idsEncuesta))
    return new Map(data.map(voto => [voto.id_encuesta, voto.id_opcion]))
}

async function obtenerPorId(idEncuesta, idHabitante) {
    const data = resolver(await supabase
        .from("eencuesta")
        .select(SELECT_ENCUESTA)
        .eq("id_encuesta", idEncuesta)
        .maybeSingle())
    if (!data) return null
    return preparar(data, await votosDe(idHabitante, [idEncuesta]))
}

async function listarPorComunidad(idComunidad, idHabitante) {
    const data = resolver(await supabase
        .from("eencuesta")
        .select(SELECT_ENCUESTA)
        .eq("id_comunidad", idComunidad)
        .order("fecha_creacion", { ascending: false })
        .order("id_encuesta", { ascending: false }))
    const votos = await votosDe(idHabitante, data.map(encuesta => encuesta.id_encuesta))
    return data.map(encuesta => preparar(encuesta, votos))
}

async function insertarOpciones(idEncuesta, opciones) {
    return resolver(await supabase
        .from("dopcionencuesta")
        .insert(opciones.map(opcion => ({ id_encuesta: idEncuesta, opcion })))
        .select("id_opcion"))
}

async function crear({ idComunidad, titulo, opciones, fechaCierre }) {
    const { id_encuesta } = resolver(await supabase
        .from("eencuesta")
        .insert({ id_comunidad: idComunidad, titulo, fecha_cierre: fechaCierre })
        .select("id_encuesta")
        .single())
    try {
        await insertarOpciones(id_encuesta, opciones)
    } catch (error) {
        await supabase.from("eencuesta").delete().eq("id_encuesta", id_encuesta).then(resolver).catch(console.error)
        throw error
    }
    return obtenerPorId(id_encuesta)
}

async function buscarDeComunidad(idEncuesta, idComunidad) {
    return resolver(await supabase
        .from("eencuesta")
        .select(SELECT_ENCUESTA)
        .eq("id_encuesta", idEncuesta)
        .eq("id_comunidad", idComunidad)
        .maybeSingle())
}

async function actualizar(idEncuesta, idComunidad, { titulo, opciones, fechaCierre }) {
    const actual = await buscarDeComunidad(idEncuesta, idComunidad)
    if (!actual) return null
    if (!estaAbierta(actual)) throw errorConCodigo("Encuesta cerrada", "ENCUESTA_CERRADA")
    if (actual.dopcionencuesta.some(opcion => opcion.total_votos > 0)) throw errorConCodigo("Encuesta con votos", "CON_VOTOS")
    const nuevas = await insertarOpciones(idEncuesta, opciones)
    const idsAnteriores = actual.dopcionencuesta.map(opcion => opcion.id_opcion)
    const quitarNuevas = () => supabase.from("dopcionencuesta").delete().in("id_opcion", nuevas.map(opcion => opcion.id_opcion)).then(resolver)
    let borradas
    try {
        borradas = resolver(await supabase
            .from("dopcionencuesta")
            .delete()
            .in("id_opcion", idsAnteriores)
            .eq("total_votos", 0)
            .select("opcion"))
    } catch (error) {
        await quitarNuevas().catch(console.error)
        throw error
    }
    if (borradas.length < idsAnteriores.length) {
        await quitarNuevas().catch(console.error)
        if (borradas.length) await insertarOpciones(idEncuesta, borradas.map(fila => fila.opcion)).catch(console.error)
        throw errorConCodigo("Encuesta con votos", "CON_VOTOS")
    }
    resolver(await supabase
        .from("eencuesta")
        .update({ titulo, fecha_cierre: fechaCierre })
        .eq("id_encuesta", idEncuesta)
        .eq("id_comunidad", idComunidad))
    return obtenerPorId(idEncuesta)
}

async function cerrar(idEncuesta, idComunidad) {
    const actual = await buscarDeComunidad(idEncuesta, idComunidad)
    if (!actual) return null
    if (!estaAbierta(actual)) throw errorConCodigo("Encuesta cerrada", "ENCUESTA_CERRADA")
    resolver(await supabase
        .from("eencuesta")
        .update({ fecha_cierre: new Date().toISOString() })
        .eq("id_encuesta", idEncuesta)
        .eq("id_comunidad", idComunidad))
    return obtenerPorId(idEncuesta)
}

async function eliminar(idEncuesta, idComunidad) {
    const fila = resolver(await supabase
        .from("eencuesta")
        .delete()
        .eq("id_encuesta", idEncuesta)
        .eq("id_comunidad", idComunidad)
        .select("id_encuesta")
        .maybeSingle())
    return Boolean(fila)
}

async function votar(idEncuesta, idOpcion, idHabitante) {
    resolver(await supabase
        .from("dvoto")
        .insert({ id_encuesta: idEncuesta, id_opcion: idOpcion, id_habitante: idHabitante }))
    return obtenerPorId(idEncuesta, idHabitante)
}

async function quitarVoto(idEncuesta, idHabitante) {
    const data = resolver(await supabase
        .from("dvoto")
        .delete()
        .eq("id_encuesta", idEncuesta)
        .eq("id_habitante", idHabitante)
        .select("id_voto"))
    return data.length ? obtenerPorId(idEncuesta, idHabitante) : null
}

module.exports = { estaAbierta, obtenerPorId, listarPorComunidad, crear, actualizar, cerrar, eliminar, votar, quitarVoto }
