const ComunidadModel = require("../modelo/comunidad_modelo")
const UsuarioModel = require("../modelo/usuario_modelo")
const validaciones = require("../validaciones")

const ID_ESTADO_NORMAL = 1
const ID_ESTADO_PENDIENTE = 3
const ID_ESTADO_SUSPENDIDO = 4
const ID_ESTADO_ELIMINADO = 5
const ID_ESTADO_RECHAZADO = 6
const ESTADOS_COMUNIDAD = [ID_ESTADO_NORMAL, ID_ESTADO_PENDIENTE, ID_ESTADO_SUSPENDIDO, ID_ESTADO_ELIMINADO, ID_ESTADO_RECHAZADO]
const errorServer = "Error interno del servidor, intenta de nuevo";

async function crearComunidad(req, res) {
    const errorValidacion = validaciones.unidadHabitacional(req.body, req.file)
    if (errorValidacion) return res.status(400).json({ error: errorValidacion })
    try {
        const { nombre, ubicacion, maximoHabitantes } = validaciones.normalizarComunidad(req.body)
        const comunidad = await ComunidadModel.crear({
            idRepresentante: req.usuario.idRepresentante,
            nombre,
            descripcion: null,
            ubicacion,
            maximoHabitantes,
            foto: req.file
        })
        res.status(201).json(comunidad)
    } catch (error) {
        console.error(error)
        if (error.code === "COMUNIDAD_EXISTENTE" || error.code === "23505") {
            return res.status(409).json({ error: "El representante ya tiene una comunidad activa" })
        }
        if (error.code === "FORMATO_INVALIDO") {
            return res.status(400).json({ error: "La foto de la unidad habitacional no tiene un formato válido" })
        }
        if (error.code === "MAXIMO_INVALIDO") {
            return res.status(400).json({ error: "El máximo de habitantes no tiene un formato válido" })
        }
        res.status(500).json({ error: errorServer })
    }
}

async function obtenerMiComunidad(req, res) {
    try {
        const comunidad = await ComunidadModel.obtenerPorRepresentante(req.usuario.idRepresentante)
        if (!comunidad) return res.status(404).json({ error: "Comunidad no encontrada" })
        res.json(comunidad)
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: errorServer })
    }
}

async function actualizarMiComunidad(req, res) {
    const errorValidacion = validaciones.editarComunidad(req.body, req.file, true)
    if (errorValidacion) return res.status(400).json({ error: errorValidacion })
    try {
        const comunidad = await ComunidadModel.obtenerPorRepresentante(req.usuario.idRepresentante)
        if (!comunidad) return res.status(404).json({ error: "Comunidad no encontrada" })
        const { nombre, descripcion, ubicacion, maximoHabitantes } = validaciones.normalizarComunidad(req.body)
        const actualizada = await ComunidadModel.actualizar(comunidad.id_comunidad, {
            nombre,
            ubicacion,
            descripcion,
            maximoHabitantes,
            foto: req.file
        })
        if (!actualizada) return res.status(409).json({ error: "La comunidad no se puede editar en su estado actual" })
        res.json(actualizada)
    } catch (error) {
        console.error(error)
        if (error.code === "ESTADO_NO_EDITABLE") {
            return res.status(409).json({ error: "La comunidad no se puede editar en su estado actual" })
        }
        if (error.code === "MAXIMO_INSUFICIENTE") {
            return res.status(409).json({ error: "El máximo de habitantes no puede ser menor a los integrantes actuales" })
        }
        if (error.code === "MAXIMO_INVALIDO") {
            return res.status(400).json({ error: "El máximo de habitantes no tiene un formato válido" })
        }
        if (error.code === "FORMATO_INVALIDO") {
            return res.status(400).json({ error: "La foto de la unidad habitacional no tiene un formato válido" })
        }
        res.status(500).json({ error: errorServer })
    }
}

async function eliminarMiComunidad(req, res) {
    try {
        const comunidad = await ComunidadModel.obtenerPorRepresentante(req.usuario.idRepresentante)
        if (!comunidad) return res.status(404).json({ error: "Comunidad no encontrada" })
        const eliminada = await ComunidadModel.eliminar(comunidad.id_comunidad)
        if (!eliminada) return res.status(409).json({ error: "La comunidad no se pudo eliminar" })
        res.json({ mensaje: "Comunidad eliminada" })
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: errorServer })
    }
}

async function listarComunidades(req, res) {
    try {
        res.json(await ComunidadModel.listar())
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: errorServer })
    }
}

async function buscarComunidades(req, res) {
    const errorValidacion = validaciones.busquedaComunidad(req.query.nombre)
    if (errorValidacion) return res.status(400).json({ error: errorValidacion })
    try {
        res.json(await ComunidadModel.buscarPorNombre(req.query.nombre))
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: errorServer })
    }
}

async function obtenerComunidad(req, res) {
    const id = validaciones.idEntero(req.params.id)
    if (id === null) return res.status(400).json({ error: "El id no es válido" })
    try {
        const esAdministrador = req.usuario.rol === "administrador"
        const comunidad = await ComunidadModel.obtenerPorId(id, esAdministrador)
        if (!comunidad) return res.status(404).json({ error: "Comunidad no encontrada" })
        const esDueno = req.usuario.rol === "representante" && Number(comunidad.id_representante) === Number(req.usuario.idRepresentante)
        if (!esAdministrador && !esDueno && comunidad.id_estado !== ID_ESTADO_NORMAL) {
            return res.status(404).json({ error: "Comunidad no encontrada" })
        }
        res.json(comunidad)
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: errorServer })
    }
}

async function salirDeMiComunidad(req, res) {
    try {
        const comunidad = await ComunidadModel.obtenerPorRepresentante(req.usuario.idRepresentante)
        if (!comunidad) return res.status(404).json({ error: "No tienes una comunidad" })
        if (comunidad.id_estado === ID_ESTADO_PENDIENTE) {
            return res.status(409).json({ error: "La comunidad está pendiente" })
        }
        const salio = await ComunidadModel.quitarRepresentante(comunidad.id_comunidad, req.usuario.idRepresentante)
        if (!salio) return res.status(409).json({ error: "No puedes salir de la comunidad en su estado actual" })
        res.json({ mensaje: "Saliste de la comunidad" })
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: errorServer })
    }
}

async function listarPendientes(req, res) {
    try {
        res.json(await ComunidadModel.listarPendientes())
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: errorServer })
    }
}

async function listarPorEstado(req, res) {
    const idEstado = validaciones.idEntero(req.params.idEstado)
    if (!ESTADOS_COMUNIDAD.includes(idEstado)) return res.status(400).json({ error: "El estado no es válido" })
    try {
        res.json(await ComunidadModel.listarPorEstado(idEstado))
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: errorServer })
    }
}

async function actualizarComunidad(req, res) {
    const id = validaciones.idEntero(req.params.id)
    if (id === null) return res.status(400).json({ error: "El id no es válido" })
    const errorValidacion = validaciones.editarComunidad(req.body, req.file, true)
    if (errorValidacion) return res.status(400).json({ error: errorValidacion })
    try {
        const { nombre, descripcion, ubicacion, maximoHabitantes } = validaciones.normalizarComunidad(req.body)
        const actualizada = await ComunidadModel.actualizar(id, {
            nombre,
            descripcion,
            ubicacion,
            maximoHabitantes,
            foto: req.file
        })
        if (!actualizada) return res.status(404).json({ error: "Comunidad no encontrada" })
        res.json(actualizada)
    } catch (error) {
        console.error(error)
        if (error.code === "ESTADO_NO_EDITABLE") {
            return res.status(409).json({ error: "La comunidad no se puede editar en su estado actual" })
        }
        if (error.code === "MAXIMO_INSUFICIENTE") {
            return res.status(409).json({ error: "El máximo de habitantes no puede ser menor a los integrantes actuales" })
        }
        if (error.code === "MAXIMO_INVALIDO") {
            return res.status(400).json({ error: "El máximo de habitantes no tiene un formato válido" })
        }
        if (error.code === "FORMATO_INVALIDO") {
            return res.status(400).json({ error: "La foto de la unidad habitacional no tiene un formato válido" })
        }
        res.status(500).json({ error: errorServer })
    }
}

async function cambiarEstado(req, res) {
    const id = validaciones.idEntero(req.params.id)
    if (id === null) return res.status(400).json({ error: "El id no es válido" })
    try {
        const comunidad = await ComunidadModel.obtenerPorId(id, true)
        if (!comunidad) return res.status(404).json({ error: "Comunidad no encontrada" })
        const idEstado = await UsuarioModel.buscarEstado(req.body.estado)
        if (idEstado === null) return res.status(400).json({ error: "El estado no es válido" })
        if (idEstado !== ID_ESTADO_NORMAL && idEstado !== ID_ESTADO_SUSPENDIDO && idEstado !== ID_ESTADO_ELIMINADO) {
            return res.status(400).json({ error: "Solo se puede aprobar, suspender o reactivar una comunidad" })
        }
        const origenes = idEstado === ID_ESTADO_NORMAL
            ? [ID_ESTADO_PENDIENTE, ID_ESTADO_SUSPENDIDO, ID_ESTADO_ELIMINADO]
            : [ID_ESTADO_NORMAL]
        if (!origenes.includes(comunidad.id_estado)) {
            return res.status(409).json({ error: "La comunidad no se puede cambiar a ese estado" })
        }
        const actualizada = await ComunidadModel.cambiarEstado(id, idEstado, origenes)
        if (!actualizada) return res.status(409).json({ error: "La comunidad no se pudo actualizar" })
        res.json(actualizada)
    } catch (error) {
        console.error(error)
        if (error.code === "ESTADO_NO_PERMITIDO") {
            return res.status(409).json({ error: "El estado no se puede aplicar a una comunidad" })
        }
        if (error.code === "REPRESENTANTE_NO_DISPONIBLE") {
            return res.status(409).json({ error: "El representante de la comunidad no está disponible" })
        }
        if (error.code === "COMUNIDAD_EXISTENTE" || error.code === "23505") {
            return res.status(409).json({ error: "El representante ya tiene una comunidad activa" })
        }
        res.status(500).json({ error: errorServer })
    }
}

async function rechazarComunidad(req, res) {
    const id = validaciones.idEntero(req.params.id)
    if (id === null) return res.status(400).json({ error: "El id no es válido" })
    try {
        const comunidad = await ComunidadModel.obtenerPorId(id)
        if (!comunidad) return res.status(404).json({ error: "Comunidad no encontrada" })
        if (comunidad.id_estado !== ID_ESTADO_PENDIENTE) return res.status(409).json({ error: "La comunidad no está pendiente" })
        const rechazada = await ComunidadModel.rechazar(id)
        if (!rechazada) return res.status(409).json({ error: "La comunidad no se pudo rechazar" })
        res.json(rechazada)
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: errorServer })
    }
}

async function eliminarComunidad(req, res) {
    const id = validaciones.idEntero(req.params.id)
    if (id === null) return res.status(400).json({ error: "El id no es válido" })
    try {
        const comunidad = await ComunidadModel.obtenerPorId(id)
        if (!comunidad) return res.status(404).json({ error: "Comunidad no encontrada" })
        const eliminada = await ComunidadModel.eliminar(id)
        if (!eliminada) return res.status(409).json({ error: "La comunidad no se pudo eliminar" })
        res.json({ mensaje: "Comunidad eliminada" })
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: errorServer })
    }
}

async function asignarRepresentante(req, res) {
    const id = validaciones.idEntero(req.params.id)
    if (id === null) return res.status(400).json({ error: "El id no es válido" })
    const idRepresentante = validaciones.idEntero(req.body.idRepresentante)
    if (idRepresentante === null) return res.status(400).json({ error: "El id del representante no es válido" })
    try {
        const comunidad = await ComunidadModel.obtenerPorId(id)
        if (!comunidad) return res.status(404).json({ error: "Comunidad no encontrada" })
        if (comunidad.id_estado !== ID_ESTADO_NORMAL && comunidad.id_estado !== ID_ESTADO_SUSPENDIDO) {
            return res.status(409).json({ error: "La comunidad no permite cambiar de representante en su estado actual" })
        }
        const actualizada = await ComunidadModel.asignarRepresentante(id, idRepresentante)
        if (!actualizada) return res.status(409).json({ error: "La comunidad no permite cambiar de representante en su estado actual" })
        res.json(actualizada)
    } catch (error) {
        console.error(error)
        if (error.code === "REPRESENTANTE_NO_DISPONIBLE") {
            return res.status(404).json({ error: "Representante no encontrado o no está activo" })
        }
        if (error.code === "COMUNIDAD_EXISTENTE" || error.code === "23505") {
            return res.status(409).json({ error: "El representante ya tiene una comunidad activa" })
        }
        res.status(500).json({ error: errorServer })
    }
}

async function listarDisponibles(req, res) {
    try {
        res.json(await ComunidadModel.listarDisponibles())
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: errorServer })
    }
}

async function unirmeAComunidad(req, res) {
    const id = String(req.params.id || "").trim()
    if (!id) return res.status(400).json({ error: "El id no es válido" })
    try {
        const actualizada = await ComunidadModel.unirRepresentante(id, req.usuario.idRepresentante)
        if (!actualizada) return res.status(409).json({ error: "La comunidad no está disponible" })
        res.json(actualizada)
    } catch (error) {
        console.error(error)
        if (error.code === "REPRESENTANTE_NO_DISPONIBLE") {
            return res.status(404).json({ error: "Representante no encontrado o no está activo" })
        }
        if (error.code === "COMUNIDAD_EXISTENTE") {
            return res.status(409).json({ error: "Ya tienes una comunidad activa" })
        }
        if (error.code === "COMUNIDAD_NO_DISPONIBLE" || error.code === "COMUNIDAD_CON_REPRESENTANTE") {
            return res.status(409).json({ error: error.message })
        }
        res.status(500).json({ error: errorServer })
    }
}

module.exports = {
    crearComunidad, obtenerMiComunidad, actualizarMiComunidad, eliminarMiComunidad,
    listarComunidades, buscarComunidades, obtenerComunidad,
    listarPendientes, listarPorEstado, actualizarComunidad,
    cambiarEstado, rechazarComunidad, eliminarComunidad, asignarRepresentante, salirDeMiComunidad,
    listarDisponibles, unirmeAComunidad
}
