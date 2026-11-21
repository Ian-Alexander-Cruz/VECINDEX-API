const PublicacionModel = require("../modelo/publicacion_modelo")
const ComunidadModel = require("../modelo/comunidad_modelo")
const IntegranteModel = require("../modelo/integrante_modelo")
const validaciones = require("../validaciones")

const ID_ESTADO_COMUNIDAD_NORMAL = 1
const ESTATUS_PUBLICACION = [3, 4]
const errorServer = "Error interno del servidor, intenta de nuevo"

function validarDatos(req) {
    const errorValidacion = validaciones.publicacion(req.body, req.file)
    if (errorValidacion) return { error: errorValidacion }
    const idEstatus = validaciones.idEntero(req.body.idEstatus)
    if (!ESTATUS_PUBLICACION.includes(idEstatus)) return { error: "El estatus no es válido" }
    return {
        datos: {
            titulo: req.body.titulo.trim(),
            descripcion: req.body.descripcion.trim(),
            idEstatus,
            imagen: req.file
        }
    }
}

async function crearPublicacion(req, res) {
    const { error: errorValidacion, datos } = validarDatos(req)
    if (errorValidacion) return res.status(400).json({ error: errorValidacion })
    try {
        const comunidad = await ComunidadModel.obtenerPorRepresentante(req.usuario.idRepresentante)
        if (!comunidad) return res.status(404).json({ error: "Comunidad no encontrada" })
        if (comunidad.id_estado !== ID_ESTADO_COMUNIDAD_NORMAL) {
            return res.status(409).json({ error: "La comunidad debe estar aprobada para publicar" })
        }
        const publicacion = await PublicacionModel.crear({ idComunidad: comunidad.id_comunidad, ...datos })
        res.status(201).json(publicacion)
    } catch (error) {
        console.error(error)
        if (error.code === "FORMATO_INVALIDO") return res.status(400).json({ error: "La imagen no tiene un formato válido" })
        res.status(500).json({ error: errorServer })
    }
}

async function listarMisPublicaciones(req, res) {
    try {
        const comunidad = await ComunidadModel.obtenerPorRepresentante(req.usuario.idRepresentante)
        if (!comunidad) return res.status(404).json({ error: "Comunidad no encontrada" })
        res.json(await PublicacionModel.listarPorComunidad(comunidad.id_comunidad))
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
        res.json(await PublicacionModel.listarPorComunidad(idComunidad))
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: errorServer })
    }
}

async function obtenerPublicacion(req, res) {
    const id = validaciones.idEntero(req.params.id)
    if (id === null) return res.status(400).json({ error: "El id no es válido" })
    try {
        const publicacion = await PublicacionModel.obtenerPorId(id)
        if (!publicacion) return res.status(404).json({ error: "Publicación no encontrada" })
        if (req.usuario.rol === "representante") {
            const comunidad = await ComunidadModel.obtenerPorRepresentante(req.usuario.idRepresentante)
            if (!comunidad || comunidad.id_comunidad !== publicacion.id_comunidad) {
                return res.status(404).json({ error: "Publicación no encontrada" })
            }
        } else if (!await IntegranteModel.esIntegrante(publicacion.id_comunidad, req.usuario.idHabitante)) {
            return res.status(404).json({ error: "Publicación no encontrada" })
        }
        res.json(publicacion)
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: errorServer })
    }
}

async function editarPublicacion(req, res) {
    const id = validaciones.idEntero(req.params.id)
    if (id === null) return res.status(400).json({ error: "El id no es válido" })
    const { error: errorValidacion, datos } = validarDatos(req)
    if (errorValidacion) return res.status(400).json({ error: errorValidacion })
    try {
        const comunidad = await ComunidadModel.obtenerPorRepresentante(req.usuario.idRepresentante)
        if (!comunidad) return res.status(404).json({ error: "Comunidad no encontrada" })
        if (comunidad.id_estado !== ID_ESTADO_COMUNIDAD_NORMAL) {
            return res.status(409).json({ error: "La comunidad debe estar aprobada para editar publicaciones" })
        }
        const publicacion = await PublicacionModel.actualizar(id, comunidad.id_comunidad, datos)
        if (!publicacion) return res.status(404).json({ error: "Publicación no encontrada" })
        res.json(publicacion)
    } catch (error) {
        console.error(error)
        if (error.code === "FORMATO_INVALIDO") return res.status(400).json({ error: "La imagen no tiene un formato válido" })
        res.status(500).json({ error: errorServer })
    }
}

async function eliminarPublicacion(req, res) {
    const id = validaciones.idEntero(req.params.id)
    if (id === null) return res.status(400).json({ error: "El id no es válido" })
    try {
        const comunidad = await ComunidadModel.obtenerPorRepresentante(req.usuario.idRepresentante)
        if (!comunidad) return res.status(404).json({ error: "Comunidad no encontrada" })
        if (!await PublicacionModel.eliminar(id, comunidad.id_comunidad)) {
            return res.status(404).json({ error: "Publicación no encontrada" })
        }
        res.json({ mensaje: "Publicación eliminada" })
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: errorServer })
    }
}

module.exports = {
    crearPublicacion, listarMisPublicaciones, listarPorComunidad, obtenerPublicacion,
    editarPublicacion, eliminarPublicacion
}
