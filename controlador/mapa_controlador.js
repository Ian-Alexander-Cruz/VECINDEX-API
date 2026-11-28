const MapaModel = require("../modelo/mapa_modelo")
const ComunidadModel = require("../modelo/comunidad_modelo")
const validaciones = require("../validaciones")
const IntegranteModel = require("../modelo/integrante_modelo")

const ID_ESTATUS_PENDIENTE = 1
const ID_ESTATUS_EN_REVISION = 2
const ID_ESTATUS_EN_PROCESO = 3
const ESTATUS_MAPA = [1, 2, 3, 4]
const errorServer = "Error interno del servidor, intenta de nuevo";

async function crearSolicitud(req, res) {
    const errorValidacion = validaciones.solicitudMapa(req.body, req.file)
    if (errorValidacion) return res.status(400).json({ error: errorValidacion })
    try {
        const comunidad = await ComunidadModel.obtenerPorRepresentante(req.usuario.idRepresentante)
        if (!comunidad) return res.status(404).json({ error: "Comunidad no encontrada" })
        const detalles = typeof req.body.descripcion === "string" && req.body.descripcion.trim() ? req.body.descripcion.trim() : null
        const solicitud = await MapaModel.crear({ idComunidad: comunidad.id_comunidad, detalles, imagen: req.file })
        res.status(201).json(solicitud)
    } catch (error) {
        console.error(error)
        if (error.code === "COMUNIDAD_NO_DISPONIBLE") {
            return res.status(409).json({ error: "La comunidad debe estar aprobada para solicitar un mapa" })
        }
        if (error.code === "SOLICITUD_ABIERTA" || error.code === "23505") {
            return res.status(409).json({ error: "La comunidad ya tiene una solicitud de mapa abierta" })
        }
        if (error.code === "FORMATO_INVALIDO") {
            return res.status(400).json({ error: "La imagen de la zona no tiene un formato válido" })
        }
        res.status(500).json({ error: errorServer })
    }
}

async function listarMisSolicitudes(req, res) {
    try {
        const comunidad = await ComunidadModel.obtenerPorRepresentante(req.usuario.idRepresentante)
        if (!comunidad) return res.status(404).json({ error: "Comunidad no encontrada" })
        res.json(await MapaModel.listarPorComunidad(comunidad.id_comunidad))
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: errorServer })
    }
}

async function listarSolicitudes(req, res) {
    let idEstatus
    if (req.query.estatus !== undefined) {
        idEstatus = validaciones.idEntero(req.query.estatus)
        if (!ESTATUS_MAPA.includes(idEstatus)) return res.status(400).json({ error: "El estatus no es válido" })
    }
    try {
        res.json(await MapaModel.listar(idEstatus))
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: errorServer })
    }
}

async function obtenerSolicitud(req, res) {
    const id = validaciones.idEntero(req.params.id)
    if (id === null) return res.status(400).json({ error: "El id no es válido" })
    try {
        const solicitud = await MapaModel.obtenerPorId(id)
        if (!solicitud) return res.status(404).json({ error: "Solicitud de mapa no encontrada" })
        if (req.usuario.rol === "representante") {
            const comunidad = await ComunidadModel.obtenerPorRepresentante(req.usuario.idRepresentante)
            if (!comunidad || comunidad.id_comunidad !== solicitud.id_comunidad) {
                return res.status(404).json({ error: "Solicitud de mapa no encontrada" })
            }
        }
        res.json(solicitud)
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: errorServer })
    }
}

async function aceptarSolicitud(req, res) {
    const id = validaciones.idEntero(req.params.id)
    if (id === null) return res.status(400).json({ error: "El id no es válido" })
    try {
        const solicitud = await MapaModel.obtenerPorId(id)
        if (!solicitud) return res.status(404).json({ error: "Solicitud de mapa no encontrada" })
        if (solicitud.id_estatus !== ID_ESTATUS_PENDIENTE) return res.status(409).json({ error: "La solicitud de mapa no está pendiente" })
        const aceptada = await MapaModel.aceptar(id, req.usuario.idAdministrador)
        if (!aceptada) return res.status(409).json({ error: "La solicitud de mapa no está pendiente" })
        res.json(aceptada)
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: errorServer })
    }
}

async function obtenerMapaComunidad(req, res) {
    const idComunidad = validaciones.idEntero(req.params.idComunidad)
    if(idComunidad === null) return res.status(400).json({error: "El id no es válido"})
    try {
        const permitido = req.usuario.rol === "representante"
            ? (await ComunidadModel.obtenerPorRepresentante(req.usuario.idRepresentante))?.id_comunidad === idComunidad
            : await IntegranteModel.esIntegrante(idComunidad, req.usuario.idHabitante)
        if (!permitido) return res.status(403).json({ error: "No perteneces a esta comunidad" })
        const estatus = req.usuario.rol === "representante" ? [ID_ESTATUS_EN_REVISION, 4] : [4]
        const geojson = await MapaModel.obtenerMapaAtendido(idComunidad, estatus)
        if(!geojson) return res.status(404).json({error: "La comunidad todavía no tiene mapa"})
        res.json({geojson})
    }catch(error){
        console.error(error)
        res.status(500).json({ error: errorServer })
    }
}

async function subirMapa(req, res) {
    const id = validaciones.idEntero(req.params.id)
    if (id === null) return res.status(400).json({ error: "El id no es válido" })
    const errorValidacion = validaciones.geojson(req.file)
    if (errorValidacion) return res.status(400).json({ error: errorValidacion })
    try {
        const solicitud = await MapaModel.obtenerPorId(id)
        if (!solicitud) return res.status(404).json({ error: "Solicitud de mapa no encontrada" })
        if (solicitud.id_estatus !== ID_ESTATUS_EN_PROCESO) return res.status(409).json({ error: "La solicitud de mapa no está en proceso" })
        if (solicitud.id_administrador !== req.usuario.idAdministrador) {
            return res.status(403).json({ error: "Solo el administrador que aceptó la solicitud puede subir el mapa" })
        }
        const actualizada = await MapaModel.subirMapa(id, req.usuario.idAdministrador, req.file)
        if (!actualizada) return res.status(409).json({ error: "La solicitud de mapa no está en proceso" })
        res.json(actualizada)
    } catch (error) {
        console.error(error)
        if (error.code === "GEOJSON_INVALIDO") {
            return res.status(400).json({ error: "El archivo del mapa no es un GeoJSON válido" })
        }
        res.status(500).json({ error: errorServer })
    }
}

async function solicitarModificacion(req, res) {
    const id = validaciones.idEntero(req.params.id)
    if (id === null) return res.status(400).json({ error: "El id no es válido" })
    try {
        const comunidad = await ComunidadModel.obtenerPorRepresentante(req.usuario.idRepresentante)
        if (!comunidad) return res.status(404).json({ error: "Comunidad no encontrada" })
        const solicitud = await MapaModel.obtenerPorId(id)
        if (!solicitud || solicitud.id_comunidad !== comunidad.id_comunidad) {
            return res.status(404).json({ error: "Solicitud de mapa no encontrada" })
        }
        if (solicitud.id_estatus !== ID_ESTATUS_EN_REVISION) return res.status(409).json({ error: "El mapa no está en revisión" })
        const actualizada = await MapaModel.solicitarModificacion(id, comunidad.id_comunidad)
        if (!actualizada) return res.status(409).json({ error: "El mapa no está en revisión" })
        res.json(actualizada)
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: errorServer })
    }
}

async function terminarSolicitud(req, res) {
    const id = validaciones.idEntero(req.params.id)
    if (id === null) return res.status(400).json({ error: "El id no es válido" })
    try {
        const comunidad = await ComunidadModel.obtenerPorRepresentante(req.usuario.idRepresentante)
        if (!comunidad) return res.status(404).json({ error: "Comunidad no encontrada" })
        const solicitud = await MapaModel.obtenerPorId(id)
        if (!solicitud || solicitud.id_comunidad !== comunidad.id_comunidad) {
            return res.status(404).json({ error: "Solicitud de mapa no encontrada" })
        }
        if (solicitud.id_estatus !== ID_ESTATUS_EN_REVISION) return res.status(409).json({ error: "El mapa no está en revisión" })
        const terminada = await MapaModel.terminar(id, comunidad.id_comunidad)
        if (!terminada) return res.status(409).json({ error: "El mapa no está en revisión" })
        res.json(terminada)
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: errorServer })
    }
}

module.exports = {
    crearSolicitud, listarMisSolicitudes, listarSolicitudes, obtenerSolicitud,
    aceptarSolicitud, subirMapa, solicitarModificacion, terminarSolicitud,
    obtenerMapaComunidad
}
