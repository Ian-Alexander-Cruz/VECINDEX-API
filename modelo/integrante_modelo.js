const supabase = require("../storage")
const resolver = require("./resolver")
const ComunidadModel = require("./comunidad_modelo")

const SELECT_INTEGRANTE = "id_integrante, id_comunidad, id_habitante, id_estado, silenciado, fecha_solicitud, fecha_ingreso, cestado(nombre), mhabitante(musuario(nombre, correo))"

const ID_ESTADO_NORMAL = 1
const ID_ESTADO_PENDIENTE = 3
const ID_ESTADO_ELIMINADO = 5
const ID_ESTADO_RECHAZADO = 6
const ESTADOS_ACTIVOS = [ID_ESTADO_NORMAL, ID_ESTADO_PENDIENTE]

function errorConCodigo(mensaje, codigo) {
    const error = new Error(mensaje)
    error.code = codigo
    return error
}

function aplanar({ cestado, mhabitante, ...integrante }) {
    return {
        ...integrante,
        estado: cestado?.nombre ?? null,
        nombre: mhabitante?.musuario?.nombre ?? null,
        correo: mhabitante?.musuario?.correo ?? null
    }
}

async function obtenerPorId(idIntegrante, idComunidad) {
    const data = resolver(await supabase
        .from("dintegrante")
        .select(SELECT_INTEGRANTE)
        .eq("id_integrante", idIntegrante)
        .eq("id_comunidad", idComunidad)
        .in("id_estado", ESTADOS_ACTIVOS)
        .maybeSingle())
    return data ? aplanar(data) : null
}

async function listarPorComunidad(idComunidad, idEstado) {
    return resolver(await supabase
        .from("dintegrante")
        .select(SELECT_INTEGRANTE)
        .eq("id_comunidad", idComunidad)
        .eq("id_estado", idEstado)
        .order("id_integrante")).map(aplanar)
}

const listarIntegrantes = idComunidad => listarPorComunidad(idComunidad, ID_ESTADO_NORMAL)
const listarSolicitudes = idComunidad => listarPorComunidad(idComunidad, ID_ESTADO_PENDIENTE)

async function solicitar(idComunidad, idHabitante) {
    const comunidad = resolver(await supabase
        .from("mcomunidad")
        .select("id_comunidad")
        .eq("id_comunidad", idComunidad)
        .eq("id_estado", ID_ESTADO_NORMAL)
        .maybeSingle())
    if (!comunidad) throw errorConCodigo("La comunidad no está disponible", "COMUNIDAD_NO_DISPONIBLE")
    const existentes = resolver(await supabase
        .from("dintegrante")
        .select("id_integrante")
        .eq("id_comunidad", idComunidad)
        .eq("id_habitante", idHabitante)
        .in("id_estado", ESTADOS_ACTIVOS)
        .limit(1))
    if (existentes.length) throw errorConCodigo("Ya tienes una solicitud o membresía en esta comunidad", "SOLICITUD_EXISTENTE")
    const { id_integrante } = resolver(await supabase
        .from("dintegrante")
        .insert({
            id_comunidad: idComunidad,
            id_habitante: idHabitante,
            id_estado: ID_ESTADO_PENDIENTE,
            silenciado: false,
            fecha_solicitud: new Date().toISOString()
        })
        .select("id_integrante")
        .single())
    return obtenerPorId(id_integrante, idComunidad)
}

async function actualizarFila(idIntegrante, idComunidad, estadosOrigen, cambios) {
    return resolver(await supabase
        .from("dintegrante")
        .update(cambios)
        .eq("id_integrante", idIntegrante)
        .eq("id_comunidad", idComunidad)
        .in("id_estado", estadosOrigen)
        .select("id_integrante")
        .maybeSingle())
}

async function aceptar(idIntegrante, idComunidad) {
    const solicitud = await obtenerPorId(idIntegrante, idComunidad)
    if (!solicitud || solicitud.id_estado !== ID_ESTADO_PENDIENTE) return null
    const comunidad = resolver(await supabase
        .from("mcomunidad")
        .select("maximo_habitantes")
        .eq("id_comunidad", idComunidad)
        .eq("id_estado", ID_ESTADO_NORMAL)
        .maybeSingle())
    if (!comunidad) throw errorConCodigo("La comunidad no está disponible", "COMUNIDAD_NO_DISPONIBLE")
    const integrantes = await ComunidadModel.contarIntegrantes(idComunidad)
    if (integrantes >= comunidad.maximo_habitantes) throw errorConCodigo("La comunidad ya alcanzó su máximo de habitantes", "CUPO_LLENO")
    let fila
    try {
        fila = await actualizarFila(idIntegrante, idComunidad, [ID_ESTADO_PENDIENTE], {
            id_estado: ID_ESTADO_NORMAL,
            fecha_ingreso: new Date().toISOString()
        })
    } catch (error) {
        if (error.code === "VX001") throw errorConCodigo("La comunidad ya alcanzó su máximo de habitantes", "CUPO_LLENO")
        throw error
    }
    return fila ? obtenerPorId(idIntegrante, idComunidad) : null
}

async function rechazar(idIntegrante, idComunidad) {
    return Boolean(await actualizarFila(idIntegrante, idComunidad, [ID_ESTADO_PENDIENTE], { id_estado: ID_ESTADO_RECHAZADO }))
}

async function eliminar(idIntegrante, idComunidad) {
    return Boolean(await actualizarFila(idIntegrante, idComunidad, [ID_ESTADO_NORMAL], { id_estado: ID_ESTADO_ELIMINADO }))
}

async function salir(idComunidad, idHabitante) {
    return Boolean(resolver(await supabase
        .from("dintegrante")
        .update({ id_estado: ID_ESTADO_ELIMINADO })
        .eq("id_comunidad", idComunidad)
        .eq("id_habitante", idHabitante)
        .in("id_estado", ESTADOS_ACTIVOS)
        .select("id_integrante")).length)
}

async function silenciar(idIntegrante, idComunidad, silenciado) {
    if (typeof silenciado !== "boolean") throw errorConCodigo("El valor de silenciado no es válido", "SILENCIADO_INVALIDO")
    const fila = await actualizarFila(idIntegrante, idComunidad, [ID_ESTADO_NORMAL], { silenciado })
    return fila ? obtenerPorId(idIntegrante, idComunidad) : null
}

async function esIntegrante(idComunidad, idHabitante) {
    return Boolean(resolver(await supabase
        .from("dintegrante")
        .select("id_integrante")
        .eq("id_comunidad", idComunidad)
        .eq("id_habitante", idHabitante)
        .eq("id_estado", ID_ESTADO_NORMAL)
        .limit(1)).length)
}

module.exports = {
    obtenerPorId, listarIntegrantes, listarSolicitudes, solicitar, esIntegrante,
    aceptar, rechazar, eliminar, salir, silenciar
}
