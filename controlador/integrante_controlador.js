const IntegranteModel = require("../modelo/integrante_modelo")
const ComunidadModel = require("../modelo/comunidad_modelo")
const validaciones = require("../validaciones")

const ID_ESTADO_NORMAL = 1
const errorServer = "Error interno del servidor, intenta de nuevo";

async function solicitarIngreso(req, res) {
    const id = validaciones.idEntero(req.params.id)
    if (id === null) return res.status(400).json({ error: "El id no es válido" })
    try {
        const solicitud = await IntegranteModel.solicitar(id, req.usuario.idHabitante)
        res.status(201).json(solicitud)
    } catch (error) {
        console.error(error)
        if (error.code === "COMUNIDAD_NO_DISPONIBLE") {
            return res.status(404).json({ error: "Comunidad no encontrada" })
        }
        if (error.code === "SOLICITUD_EXISTENTE" || error.code === "23505") {
            return res.status(409).json({ error: "Ya tienes una solicitud o membresía en esta comunidad" })
        }
        res.status(500).json({ error: errorServer })
    }
}

async function salirDeComunidad(req, res) {
    const id = validaciones.idEntero(req.params.id)
    if (id === null) return res.status(400).json({ error: "El id no es válido" })
    try {
        const salio = await IntegranteModel.salir(id, req.usuario.idHabitante)
        if (!salio) return res.status(404).json({ error: "No perteneces a esta comunidad" })
        res.json({ mensaje: "Saliste de la comunidad" })
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: errorServer })
    }
}

async function listarIntegrantes(req, res) {
    try {
        const comunidad = await ComunidadModel.obtenerPorRepresentante(req.usuario.idRepresentante)
        if (!comunidad) return res.status(404).json({ error: "Comunidad no encontrada" })
        res.json(await IntegranteModel.listarIntegrantes(comunidad.id_comunidad))
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: errorServer })
    }
}

async function listarSolicitudes(req, res) {
    try {
        const comunidad = await ComunidadModel.obtenerPorRepresentante(req.usuario.idRepresentante)
        if (!comunidad) return res.status(404).json({ error: "Comunidad no encontrada" })
        res.json(await IntegranteModel.listarSolicitudes(comunidad.id_comunidad))
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: errorServer })
    }
}

async function aceptarSolicitud(req, res) {
    const id = validaciones.idEntero(req.params.id)
    if (id === null) return res.status(400).json({ error: "El id no es válido" })
    try {
        const comunidad = await ComunidadModel.obtenerPorRepresentante(req.usuario.idRepresentante)
        if (!comunidad) return res.status(404).json({ error: "Comunidad no encontrada" })
        if (comunidad.id_estado !== ID_ESTADO_NORMAL) return res.status(409).json({ error: "La comunidad no está disponible" })
        const integrante = await IntegranteModel.aceptar(id, comunidad.id_comunidad)
        if (!integrante) return res.status(404).json({ error: "Solicitud no encontrada" })
        res.json(integrante)
    } catch (error) {
        console.error(error)
        if (error.code === "CUPO_LLENO") {
            return res.status(409).json({ error: "La comunidad ya alcanzó su máximo de habitantes" })
        }
        if (error.code === "COMUNIDAD_NO_DISPONIBLE") {
            return res.status(409).json({ error: "La comunidad no está disponible" })
        }
        res.status(500).json({ error: errorServer })
    }
}

async function rechazarSolicitud(req, res) {
    const id = validaciones.idEntero(req.params.id)
    if (id === null) return res.status(400).json({ error: "El id no es válido" })
    try {
        const comunidad = await ComunidadModel.obtenerPorRepresentante(req.usuario.idRepresentante)
        if (!comunidad) return res.status(404).json({ error: "Comunidad no encontrada" })
        if (comunidad.id_estado !== ID_ESTADO_NORMAL) return res.status(409).json({ error: "La comunidad no está disponible" })
        const rechazada = await IntegranteModel.rechazar(id, comunidad.id_comunidad)
        if (!rechazada) return res.status(404).json({ error: "Solicitud no encontrada" })
        res.json({ mensaje: "Solicitud rechazada" })
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: errorServer })
    }
}

async function eliminarIntegrante(req, res) {
    const id = validaciones.idEntero(req.params.id)
    if (id === null) return res.status(400).json({ error: "El id no es válido" })
    try {
        const comunidad = await ComunidadModel.obtenerPorRepresentante(req.usuario.idRepresentante)
        if (!comunidad) return res.status(404).json({ error: "Comunidad no encontrada" })
        if (comunidad.id_estado !== ID_ESTADO_NORMAL) return res.status(409).json({ error: "La comunidad no está disponible" })
        const eliminado = await IntegranteModel.eliminar(id, comunidad.id_comunidad)
        if (!eliminado) return res.status(404).json({ error: "Integrante no encontrado" })
        res.json({ mensaje: "Integrante eliminado" })
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: errorServer })
    }
}

async function silenciarIntegrante(req, res) {
    const id = validaciones.idEntero(req.params.id)
    if (id === null) return res.status(400).json({ error: "El id no es válido" })
    if (typeof req.body?.silenciado !== "boolean") return res.status(400).json({ error: "El valor de silenciado no es válido" })
    try {
        const comunidad = await ComunidadModel.obtenerPorRepresentante(req.usuario.idRepresentante)
        if (!comunidad) return res.status(404).json({ error: "Comunidad no encontrada" })
        if (comunidad.id_estado !== ID_ESTADO_NORMAL) return res.status(409).json({ error: "La comunidad no está disponible" })
        const integrante = await IntegranteModel.silenciar(id, comunidad.id_comunidad, req.body.silenciado)
        if (!integrante) return res.status(404).json({ error: "Integrante no encontrado" })
        res.json(integrante)
    } catch (error) {
        console.error(error)
        if (error.code === "SILENCIADO_INVALIDO") {
            return res.status(400).json({ error: "El valor de silenciado no es válido" })
        }
        res.status(500).json({ error: errorServer })
    }
}

module.exports = {
    solicitarIngreso, salirDeComunidad, listarIntegrantes, listarSolicitudes,
    aceptarSolicitud, rechazarSolicitud, eliminarIntegrante, silenciarIntegrante
}
