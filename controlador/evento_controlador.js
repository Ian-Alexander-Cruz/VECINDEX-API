const EventoModel = require("../modelo/evento_modelo")
const ComunidadModel = require("../modelo/comunidad_modelo")
const IntegranteModel = require("../modelo/integrante_modelo")
const validaciones = require("../validaciones")

const ID_ESTADO_COMUNIDAD_NORMAL = 1
const errorServer = "Error interno del servidor, intenta de nuevo"

function validarDatos(body) {
    const errorValidacion = validaciones.evento(body)
    if (errorValidacion) return { error: errorValidacion }
    const idTipoEvento = validaciones.idEntero(body.idTipoEvento)
    if (idTipoEvento === null) return { error: "El tipo de evento no es válido" }
    return {
        datos: {
            idTipoEvento,
            titulo: body.titulo.trim(),
            descripcion: typeof body.descripcion === "string" && body.descripcion.trim() ? body.descripcion.trim() : null,
            fechaEvento: body.fechaEvento
        }
    }
}

async function listarTipos(req, res) {
    try {
        res.json(await EventoModel.listarTipos())
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: errorServer })
    }
}

async function crearEvento(req, res) {
    const { error: errorValidacion, datos } = validarDatos(req.body)
    if (errorValidacion) return res.status(400).json({ error: errorValidacion })
    try {
        const comunidad = await ComunidadModel.obtenerPorRepresentante(req.usuario.idRepresentante)
        if (!comunidad) return res.status(404).json({ error: "Comunidad no encontrada" })
        if (comunidad.id_estado !== ID_ESTADO_COMUNIDAD_NORMAL) {
            return res.status(409).json({ error: "La comunidad debe estar aprobada para crear eventos" })
        }
        const evento = await EventoModel.crear({ idComunidad: comunidad.id_comunidad, ...datos })
        res.status(201).json(evento)
    } catch (error) {
        console.error(error)
        if (error.code === "23503") return res.status(400).json({ error: "El tipo de evento no existe" })
        res.status(500).json({ error: errorServer })
    }
}

async function listarMisEventos(req, res) {
    try {
        const comunidad = await ComunidadModel.obtenerPorRepresentante(req.usuario.idRepresentante)
        if (!comunidad) return res.status(404).json({ error: "Comunidad no encontrada" })
        res.json(await EventoModel.listarPorComunidad(comunidad.id_comunidad))
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: errorServer })
    }
}

async function listarPorComunidad(req, res) {
    const idComunidad = validaciones.idEntero(req.params.idComunidad)
    if (idComunidad === null) return res.status(400).json({ error: "El id no es válido" })
    try {
        if (!await IntegranteModel.esIntegrante(idComunidad, req.usuario.idHabitante)) {
            return res.status(403).json({ error: "No perteneces a esta comunidad" })
        }
        res.json(await EventoModel.listarPorComunidad(idComunidad))
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: errorServer })
    }
}

async function obtenerEvento(req, res) {
    const id = validaciones.idEntero(req.params.id)
    if (id === null) return res.status(400).json({ error: "El id no es válido" })
    try {
        const evento = await EventoModel.obtenerPorId(id)
        if (!evento) return res.status(404).json({ error: "Evento no encontrado" })
        if (req.usuario.rol === "representante") {
            const comunidad = await ComunidadModel.obtenerPorRepresentante(req.usuario.idRepresentante)
            if (!comunidad || comunidad.id_comunidad !== evento.id_comunidad) {
                return res.status(404).json({ error: "Evento no encontrado" })
            }
        } else if (!await IntegranteModel.esIntegrante(evento.id_comunidad, req.usuario.idHabitante)) {
            return res.status(404).json({ error: "Evento no encontrado" })
        }
        res.json(evento)
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: errorServer })
    }
}

async function editarEvento(req, res) {
    const id = validaciones.idEntero(req.params.id)
    if (id === null) return res.status(400).json({ error: "El id no es válido" })
    const { error: errorValidacion, datos } = validarDatos(req.body)
    if (errorValidacion) return res.status(400).json({ error: errorValidacion })
    try {
        const comunidad = await ComunidadModel.obtenerPorRepresentante(req.usuario.idRepresentante)
        if (!comunidad) return res.status(404).json({ error: "Comunidad no encontrada" })
        if (comunidad.id_estado !== ID_ESTADO_COMUNIDAD_NORMAL) {
            return res.status(409).json({ error: "La comunidad debe estar aprobada para editar eventos" })
        }
        const evento = await EventoModel.actualizar(id, comunidad.id_comunidad, datos)
        if (!evento) return res.status(404).json({ error: "Evento no encontrado" })
        res.json(evento)
    } catch (error) {
        console.error(error)
        if (error.code === "23503") return res.status(400).json({ error: "El tipo de evento no existe" })
        res.status(500).json({ error: errorServer })
    }
}

async function eliminarEvento(req, res) {
    const id = validaciones.idEntero(req.params.id)
    if (id === null) return res.status(400).json({ error: "El id no es válido" })
    try {
        const comunidad = await ComunidadModel.obtenerPorRepresentante(req.usuario.idRepresentante)
        if (!comunidad) return res.status(404).json({ error: "Comunidad no encontrada" })
        if (!await EventoModel.eliminar(id, comunidad.id_comunidad)) {
            return res.status(404).json({ error: "Evento no encontrado" })
        }
        res.json({ mensaje: "Evento eliminado" })
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: errorServer })
    }
}

module.exports = {
    listarTipos, crearEvento, listarMisEventos, listarPorComunidad, obtenerEvento, editarEvento, eliminarEvento
}
