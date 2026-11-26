const PeticionModel = require("../modelo/peticion_modelo")
const ComunidadModel = require("../modelo/comunidad_modelo")
const IntegranteModel = require("../modelo/integrante_modelo")
const validaciones = require("../validaciones")

const ID_ESTADO_COMUNIDAD_NORMAL = 1
const ID_ESTATUS_ATENDIDA = 4
const ESTATUS_PETICION = [1, 2, 3, 4]
const errorServer = "Error interno del servidor, intenta de nuevo"

const textoOpcional = valor => typeof valor === "string" && valor.trim() ? valor.trim() : null
const numeroOpcional = valor => String(valor ?? "").trim() ? Number(valor) : null

function validarDatos(req) {
    const fotos = req.files ?? []
    const errorValidacion = validaciones.peticion(req.body, fotos)
    if (errorValidacion) return { error: errorValidacion }
    const idComunidad = validaciones.idEntero(req.body.idComunidad)
    if (idComunidad === null) return { error: "La comunidad no es válida" }
    const idTipoProblema = validaciones.idEntero(req.body.idTipoProblema)
    if (idTipoProblema === null) return { error: "El tipo de problema no es válido" }
    return {
        datos: {
            idComunidad,
            idTipoProblema,
            titulo: req.body.titulo.trim(),
            descripcion: req.body.descripcion.trim(),
            ubicacion: req.body.ubicacion.trim(),
            detalleUbicacion: textoOpcional(req.body.detalleUbicacion),
            latitud: numeroOpcional(req.body.latitud),
            longitud: numeroOpcional(req.body.longitud),
            fotos
        }
    }
}

async function listarTipos(req, res) {
    try {
        res.json(await PeticionModel.listarTipos())
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: errorServer })
    }
}

async function crearPeticion(req, res) {
    const { error: errorValidacion, datos } = validarDatos(req)
    if (errorValidacion) return res.status(400).json({ error: errorValidacion })
    try {
        if (!await IntegranteModel.esIntegrante(datos.idComunidad, req.usuario.idHabitante)) {
            return res.status(403).json({ error: "No perteneces a esta comunidad" })
        }
        const comunidad = await ComunidadModel.obtenerPorId(datos.idComunidad)
        if (comunidad?.id_estado !== ID_ESTADO_COMUNIDAD_NORMAL) {
            return res.status(409).json({ error: "La comunidad debe estar aprobada para crear peticiones" })
        }
        const peticion = await PeticionModel.crear({ ...datos, idHabitante: req.usuario.idHabitante })
        res.status(201).json(peticion)
    } catch (error) {
        console.error(error)
        if (error.code === "23503") return res.status(400).json({ error: "El tipo de problema no existe" })
        res.status(500).json({ error: errorServer })
    }
}

async function listarMisPeticiones(req, res) {
    try {
        const comunidad = await ComunidadModel.obtenerPorRepresentante(req.usuario.idRepresentante)
        if (!comunidad) return res.status(404).json({ error: "Comunidad no encontrada" })
        res.json(await PeticionModel.listarPorComunidad(comunidad.id_comunidad, { porApoyos: true }))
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
        res.json(await PeticionModel.listarPorComunidad(idComunidad, { idHabitante: req.usuario.idHabitante }))
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: errorServer })
    }
}

async function obtenerPeticion(req, res) {
    const id = validaciones.idEntero(req.params.id)
    if (id === null) return res.status(400).json({ error: "El id no es válido" })
    try {
        const esRepresentante = req.usuario.rol === "representante"
        const peticion = await PeticionModel.obtenerPorId(id, esRepresentante ? null : req.usuario.idHabitante)
        if (!peticion) return res.status(404).json({ error: "Petición no encontrada" })
        if (esRepresentante) {
            const comunidad = await ComunidadModel.obtenerPorRepresentante(req.usuario.idRepresentante)
            if (!comunidad || comunidad.id_comunidad !== peticion.id_comunidad) {
                return res.status(404).json({ error: "Petición no encontrada" })
            }
        } else if (!await IntegranteModel.esIntegrante(peticion.id_comunidad, req.usuario.idHabitante)) {
            return res.status(404).json({ error: "Petición no encontrada" })
        }
        res.json(peticion)
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: errorServer })
    }
}

async function cambiarEstatus(req, res) {
    const id = validaciones.idEntero(req.params.id)
    if (id === null) return res.status(400).json({ error: "El id no es válido" })
    const idEstatus = validaciones.idEntero(req.body?.idEstatus)
    if (!ESTATUS_PETICION.includes(idEstatus)) return res.status(400).json({ error: "El estatus no es válido" })
    try {
        const comunidad = await ComunidadModel.obtenerPorRepresentante(req.usuario.idRepresentante)
        if (!comunidad) return res.status(404).json({ error: "Comunidad no encontrada" })
        if (comunidad.id_estado !== ID_ESTADO_COMUNIDAD_NORMAL) {
            return res.status(409).json({ error: "La comunidad debe estar aprobada para cambiar el estatus" })
        }
        const peticion = await PeticionModel.cambiarEstatus(id, comunidad.id_comunidad, idEstatus)
        if (!peticion) return res.status(404).json({ error: "Petición no encontrada" })
        res.json(peticion)
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: errorServer })
    }
}

async function eliminarPeticion(req, res) {
    const id = validaciones.idEntero(req.params.id)
    if (id === null) return res.status(400).json({ error: "El id no es válido" })
    try {
        let dueno = { id_habitante: req.usuario.idHabitante }
        if (req.usuario.rol === "representante") {
            const comunidad = await ComunidadModel.obtenerPorRepresentante(req.usuario.idRepresentante)
            if (!comunidad) return res.status(404).json({ error: "Comunidad no encontrada" })
            dueno = { id_comunidad: comunidad.id_comunidad }
        }
        if (!await PeticionModel.eliminar(id, dueno)) {
            return res.status(404).json({ error: "Petición no encontrada" })
        }
        res.json({ mensaje: "Petición eliminada" })
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: errorServer })
    }
}

async function peticionParaApoyar(req, res) {
    const id = validaciones.idEntero(req.params.id)
    if (id === null) {
        res.status(400).json({ error: "El id no es válido" })
        return null
    }
    const peticion = await PeticionModel.obtenerPorId(id)
    if (!peticion || !await IntegranteModel.esIntegrante(peticion.id_comunidad, req.usuario.idHabitante)) {
        res.status(404).json({ error: "Petición no encontrada" })
        return null
    }
    if (peticion.id_habitante === req.usuario.idHabitante) {
        res.status(409).json({ error: "No puedes apoyar tu propia petición" })
        return null
    }
    if (peticion.id_estatus === ID_ESTATUS_ATENDIDA) {
        res.status(409).json({ error: "La petición ya fue atendida" })
        return null
    }
    const comunidad = await ComunidadModel.obtenerPorId(peticion.id_comunidad)
    if (comunidad?.id_estado !== ID_ESTADO_COMUNIDAD_NORMAL) {
        res.status(409).json({ error: "La comunidad debe estar aprobada para apoyar peticiones" })
        return null
    }
    return peticion
}

async function apoyar(req, res) {
    try {
        const peticion = await peticionParaApoyar(req, res)
        if (!peticion) return
        res.status(201).json(await PeticionModel.apoyar(peticion.id_peticion, req.usuario.idHabitante))
    } catch (error) {
        console.error(error)
        if (error.code === "23505") return res.status(409).json({ error: "Ya apoyaste esta petición" })
        if (error.code === "23503") return res.status(404).json({ error: "Petición no encontrada" })
        res.status(500).json({ error: errorServer })
    }
}

async function quitarApoyo(req, res) {
    try {
        const peticion = await peticionParaApoyar(req, res)
        if (!peticion) return
        const actualizada = await PeticionModel.quitarApoyo(peticion.id_peticion, req.usuario.idHabitante)
        if (!actualizada) return res.status(404).json({ error: "No has apoyado esta petición" })
        res.json(actualizada)
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: errorServer })
    }
}

module.exports = {
    listarTipos, crearPeticion, listarMisPeticiones, listarPorComunidad, obtenerPeticion,
    cambiarEstatus, eliminarPeticion, apoyar, quitarApoyo
}
