const supabase = require("../storage")
const resolver = require("./resolver")

const SELECT_EVENTO = "id_evento, id_comunidad, id_tipo_evento, titulo, descripcion, fecha_evento, fecha_creacion, tiene_chat, ctipoevento(nombre)"

const aplanar = ({ ctipoevento, ...evento }) => ({ ...evento, tipo_evento: ctipoevento?.nombre ?? null })

async function listarTipos() {
    return resolver(await supabase
        .from("ctipoevento")
        .select("id_tipo_evento, nombre")
        .order("id_tipo_evento", { ascending: true }))
}

async function obtenerPorId(idEvento) {
    const data = resolver(await supabase
        .from("eevento")
        .select(SELECT_EVENTO)
        .eq("id_evento", idEvento)
        .maybeSingle())
    return data ? aplanar(data) : null
}

async function listarPorComunidad(idComunidad) {
    const data = resolver(await supabase
        .from("eevento")
        .select(SELECT_EVENTO)
        .eq("id_comunidad", idComunidad)
        .order("fecha_evento", { ascending: false })
        .order("id_evento", { ascending: false }))
    return data.map(aplanar)
}

async function crear({ idComunidad, idTipoEvento, titulo, descripcion, fechaEvento }) {
    const { id_evento } = resolver(await supabase
        .from("eevento")
        .insert({ id_comunidad: idComunidad, id_tipo_evento: idTipoEvento, titulo, descripcion, fecha_evento: fechaEvento })
        .select("id_evento")
        .single())
    return obtenerPorId(id_evento)
}

async function actualizar(idEvento, idComunidad, { idTipoEvento, titulo, descripcion, fechaEvento }) {
    const fila = resolver(await supabase
        .from("eevento")
        .update({ id_tipo_evento: idTipoEvento, titulo, descripcion, fecha_evento: fechaEvento })
        .eq("id_evento", idEvento)
        .eq("id_comunidad", idComunidad)
        .select("id_evento")
        .maybeSingle())
    return fila ? obtenerPorId(idEvento) : null
}

async function eliminar(idEvento, idComunidad) {
    const fila = resolver(await supabase
        .from("eevento")
        .delete()
        .eq("id_evento", idEvento)
        .eq("id_comunidad", idComunidad)
        .select("id_evento")
        .maybeSingle())
    return Boolean(fila)
}

module.exports = { listarTipos, obtenerPorId, listarPorComunidad, crear, actualizar, eliminar }
