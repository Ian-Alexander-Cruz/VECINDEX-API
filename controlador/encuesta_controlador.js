const EncuestaModel = require("../modelo/encuesta_modelo")
const ComunidadModel = require("../modelo/comunidad_modelo")
const IntegranteModel = require("../modelo/integrante_modelo")
const validaciones = require("../validaciones")

const ID_ESTADO_COMUNIDAD_NORMAL = 1
const ZONA_HORARIA = "America/Mexico_City"
const errorServer = "Error interno del servidor, intenta de nuevo"

const hoy = () => new Date().toLocaleDateString("en-CA", { timeZone: ZONA_HORARIA })

function validarDatos(body) {
    const errorValidacion = validaciones.encuesta(body)
    if (errorValidacion) return { error: errorValidacion }
    const fechaCierre = typeof body.fechaCierre === "string" && body.fechaCierre.trim() ? body.fechaCierre.trim() : null
    if (fechaCierre && fechaCierre < hoy()) return { error: "La fecha de cierre no puede ser anterior a hoy" }
    return {
        datos: {
            titulo: body.titulo.trim(),
            opciones: body.opciones.map(opcion => opcion.trim()),
            fechaCierre: fechaCierre ? `${fechaCierre}T23:59:59-06:00` : null
        }
    }
}

async function comunidadDelRepresentante(req, res, requiereNormal, accion) {
    const comunidad = await ComunidadModel.obtenerPorRepresentante(req.usuario.idRepresentante)
    if (!comunidad) {
        res.status(404).json({ error: "Comunidad no encontrada" })
        return null
    }
    if (requiereNormal && comunidad.id_estado !== ID_ESTADO_COMUNIDAD_NORMAL) {
        res.status(409).json({ error: `La comunidad debe estar aprobada para ${accion}` })
        return null
    }
    return comunidad
}

async function crearEncuesta(req, res) {
    const { error: errorValidacion, datos } = validarDatos(req.body)
    if (errorValidacion) return res.status(400).json({ error: errorValidacion })
    try {
        const comunidad = await comunidadDelRepresentante(req, res, true, "crear encuestas")
        if (!comunidad) return
        res.status(201).json(await EncuestaModel.crear({ idComunidad: comunidad.id_comunidad, ...datos }))
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: errorServer })
    }
}

async function listarMisEncuestas(req, res) {
    try {
        const comunidad = await comunidadDelRepresentante(req, res, false)
        if (!comunidad) return
        res.json(await EncuestaModel.listarPorComunidad(comunidad.id_comunidad))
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
        res.json(await EncuestaModel.listarPorComunidad(idComunidad, req.usuario.idHabitante))
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: errorServer })
    }
}

async function obtenerEncuesta(req, res) {
    const id = validaciones.idEntero(req.params.id)
    if (id === null) return res.status(400).json({ error: "El id no es válido" })
    try {
        const esHabitante = req.usuario.rol === "habitante"
        const encuesta = await EncuestaModel.obtenerPorId(id, esHabitante ? req.usuario.idHabitante : null)
        if (!encuesta) return res.status(404).json({ error: "Encuesta no encontrada" })
        if (!esHabitante) {
            const comunidad = await ComunidadModel.obtenerPorRepresentante(req.usuario.idRepresentante)
            if (!comunidad || comunidad.id_comunidad !== encuesta.id_comunidad) {
                return res.status(404).json({ error: "Encuesta no encontrada" })
            }
        } else if (!await IntegranteModel.esIntegrante(encuesta.id_comunidad, req.usuario.idHabitante)) {
            return res.status(404).json({ error: "Encuesta no encontrada" })
        }
        res.json(encuesta)
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: errorServer })
    }
}

async function editarEncuesta(req, res) {
    const id = validaciones.idEntero(req.params.id)
    if (id === null) return res.status(400).json({ error: "El id no es válido" })
    const { error: errorValidacion, datos } = validarDatos(req.body)
    if (errorValidacion) return res.status(400).json({ error: errorValidacion })
    try {
        const comunidad = await comunidadDelRepresentante(req, res, true, "editar encuestas")
        if (!comunidad) return
        const encuesta = await EncuestaModel.actualizar(id, comunidad.id_comunidad, datos)
        if (!encuesta) return res.status(404).json({ error: "Encuesta no encontrada" })
        res.json(encuesta)
    } catch (error) {
        console.error(error)
        if (error.code === "ENCUESTA_CERRADA") return res.status(409).json({ error: "La encuesta ya está cerrada" })
        if (error.code === "CON_VOTOS") return res.status(409).json({ error: "La encuesta ya tiene votos y no se puede editar" })
        res.status(500).json({ error: errorServer })
    }
}

async function cerrarEncuesta(req, res) {
    const id = validaciones.idEntero(req.params.id)
    if (id === null) return res.status(400).json({ error: "El id no es válido" })
    try {
        const comunidad = await comunidadDelRepresentante(req, res, false)
        if (!comunidad) return
        const encuesta = await EncuestaModel.cerrar(id, comunidad.id_comunidad)
        if (!encuesta) return res.status(404).json({ error: "Encuesta no encontrada" })
        res.json(encuesta)
    } catch (error) {
        console.error(error)
        if (error.code === "ENCUESTA_CERRADA") return res.status(409).json({ error: "La encuesta ya está cerrada" })
        res.status(500).json({ error: errorServer })
    }
}

async function eliminarEncuesta(req, res) {
    const id = validaciones.idEntero(req.params.id)
    if (id === null) return res.status(400).json({ error: "El id no es válido" })
    try {
        const comunidad = await comunidadDelRepresentante(req, res, false)
        if (!comunidad) return
        if (!await EncuestaModel.eliminar(id, comunidad.id_comunidad)) {
            return res.status(404).json({ error: "Encuesta no encontrada" })
        }
        res.json({ mensaje: "Encuesta eliminada" })
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: errorServer })
    }
}

async function encuestaParaVotar(req, res, id) {
    const encuesta = await EncuestaModel.obtenerPorId(id)
    if (!encuesta || !await IntegranteModel.esIntegrante(encuesta.id_comunidad, req.usuario.idHabitante)) {
        res.status(404).json({ error: "Encuesta no encontrada" })
        return null
    }
    if (!encuesta.abierta) {
        res.status(409).json({ error: "La encuesta ya está cerrada" })
        return null
    }
    const comunidad = await ComunidadModel.obtenerPorId(encuesta.id_comunidad)
    if (comunidad?.id_estado !== ID_ESTADO_COMUNIDAD_NORMAL) {
        res.status(409).json({ error: "La comunidad debe estar aprobada para votar" })
        return null
    }
    return encuesta
}

async function votar(req, res) {
    const id = validaciones.idEntero(req.params.id)
    if (id === null) return res.status(400).json({ error: "El id no es válido" })
    const idOpcion = validaciones.idEntero(req.body.idOpcion)
    if (idOpcion === null) return res.status(400).json({ error: "La opción no es válida" })
    try {
        const encuesta = await encuestaParaVotar(req, res, id)
        if (!encuesta) return
        if (!encuesta.opciones.some(opcion => opcion.id_opcion === idOpcion)) {
            return res.status(400).json({ error: "La opción no pertenece a la encuesta" })
        }
        res.status(201).json(await EncuestaModel.votar(id, idOpcion, req.usuario.idHabitante))
    } catch (error) {
        console.error(error)
        if (error.code === "23505") return res.status(409).json({ error: "Ya votaste en esta encuesta" })
        if (error.code === "23503") return res.status(400).json({ error: "La opción no pertenece a la encuesta" })
        res.status(500).json({ error: errorServer })
    }
}

async function quitarVoto(req, res) {
    const id = validaciones.idEntero(req.params.id)
    if (id === null) return res.status(400).json({ error: "El id no es válido" })
    try {
        if (!await encuestaParaVotar(req, res, id)) return
        const encuesta = await EncuestaModel.quitarVoto(id, req.usuario.idHabitante)
        if (!encuesta) return res.status(404).json({ error: "No has votado en esta encuesta" })
        res.json(encuesta)
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: errorServer })
    }
}

module.exports = {
    crearEncuesta, listarMisEncuestas, listarPorComunidad, obtenerEncuesta, editarEncuesta,
    cerrarEncuesta, eliminarEncuesta, votar, quitarVoto
}
