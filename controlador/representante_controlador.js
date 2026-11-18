const bcrypt = require("bcryptjs")
const RepresentanteModel = require("../modelo/representante_modelo")
const UsuarioModel = require("../modelo/usuario_modelo")
const SesionModel = require("../modelo/sesion_modelo")
const validaciones = require("../validaciones")

const COSTO_HASH = 10

const idValido = valor => /^\d+$/.test(valor) && Number(valor) >= 1 && Number(valor) <= 2147483647

function responderError(res, error) {
    console.error(error)
    if (error.code === "23505") return res.status(409).json({ error: "El correo ya está registrado" })
    res.status(500).json({ error: "Error interno del servidor, intenta de nuevo" })
}

async function registrar(req, res) {
    const { contrasena, vigencia } = req.body
    const constancia = req.file
    const errorValidacion = validaciones.registroRepresentante(req.body, constancia)
    if (errorValidacion) return res.status(400).json({ error: errorValidacion })
    try {
        const { nombre, correo } = validaciones.normalizar(req.body)
        if (await UsuarioModel.buscarPorCorreo(correo)) return res.status(409).json({ error: "El correo ya está registrado" })
        const hash = await bcrypt.hash(contrasena, COSTO_HASH)
        const { id_representante } = await RepresentanteModel.crear({ nombre, correo, contrasena: hash, constancia, vigencia })
        res.status(201).json(await RepresentanteModel.obtenerPorId(id_representante))
    } catch (error) {
        responderError(res, error)
    }
}

async function obtenerPerfil(req, res) {
    try {
        const representante = await RepresentanteModel.obtenerPorId(req.usuario.idRepresentante)
        if (!representante) return res.status(404).json({ error: "Representante no encontrado" })
        res.json(representante)
    } catch (error) {
        responderError(res, error)
    }
}

async function actualizarConstanciaVigencia(req, res) {
    return actualizarRepresentantePorId(req.usuario.idRepresentante, req, res)
}

async function actualizarRepresentante(req, res) {
    const id = Number(req.params.id)
    if (!idValido(req.params.id)) return res.status(400).json({ error: "El id no es válido" })
    return actualizarRepresentantePorId(id, req, res)
}

async function actualizarRepresentantePorId(idRepresentante, req, res) {
    const { vigencia } = req.body
    const constancia = req.file
    const errorValidacion = validaciones.editarRepresentante(req.body, constancia)
    if (errorValidacion) return res.status(400).json({ error: errorValidacion })
    try {
        const representante = await RepresentanteModel.actualizar(idRepresentante, { constancia, vigencia })
        if (!representante) return res.status(404).json({ error: "Representante no encontrado" })
        res.json(representante)
    } catch (error) {
        responderError(res, error)
    }
}

async function listarRepresentantes(req, res) {
    try {
        res.json(await RepresentanteModel.listar())
    } catch (error) {
        responderError(res, error)
    }
}

async function listarPorEstado(req, res) {
    const idEstado = validaciones.idEntero(req.params.idEstado)
    if (idEstado === null || idEstado > 5) return res.status(400).json({ error: "El estado no es válido" })
    try {
        res.json(await RepresentanteModel.listarPorEstado(idEstado))
    } catch (error) {
        responderError(res, error)
    }
}

async function obtenerRepresentante(req, res) {
    const id = Number(req.params.id)
    if (!idValido(req.params.id)) return res.status(400).json({ error: "El id no es válido" })
    try {
        const representante = await RepresentanteModel.obtenerPorId(id)
        if (!representante) return res.status(404).json({ error: "Representante no encontrado" })
        res.json(representante)
    } catch (error) {
        responderError(res, error)
    }
}

async function eliminarCuenta(req, res) {
    try {
        const representante = await RepresentanteModel.obtenerPorId(req.usuario.idRepresentante)
        if (!representante) return res.status(404).json({ error: "Representante no encontrado" })
        await RepresentanteModel.eliminar(req.usuario.idRepresentante)
        await SesionModel.revocarTodas(req.usuario.idUsuario)
        res.json({ mensaje: "Cuenta eliminada" })
    } catch (error) {
        responderError(res, error)
    }
}

async function eliminarRepresentante(req, res) {
    const id = Number(req.params.id)
    if (!idValido(req.params.id)) return res.status(400).json({ error: "El id no es válido" })
    try {
        const representante = await RepresentanteModel.obtenerPorId(id)
        if (!representante) return res.status(404).json({ error: "Representante no encontrado" })
        await RepresentanteModel.eliminar(id)
        await SesionModel.revocarTodas(representante.id_usuario)
        res.json({ mensaje: "Cuenta eliminada" })
    } catch (error) {
        responderError(res, error)
    }
}

async function cambiarEstado(req, res) {
    const id = Number(req.params.id)
    if (!idValido(req.params.id)) return res.status(400).json({ error: "El id no es válido" })
    try {
        const representante = await RepresentanteModel.obtenerPorId(id)
        if (!representante) return res.status(404).json({ error: "Representante no encontrado" })
        const idEstado = await RepresentanteModel.buscarEstado(req.body.estado)
        if (!idEstado) return res.status(400).json({ error: "El estado no es válido" })
        if (idEstado !== 1) return res.status(400).json({ error: "Solo se puede aprobar un representante" })
        if (representante.id_estado !== 3) return res.status(409).json({ error: "El representante no está pendiente" })
        const actualizado = await RepresentanteModel.cambiarEstado(id, idEstado)
        if (!actualizado) return res.status(404).json({ error: "Representante no encontrado" })
        res.json(actualizado)
    } catch (error) {
        responderError(res, error)
    }
}

module.exports = { registrar, obtenerPerfil, actualizarConstanciaVigencia, listarRepresentantes, listarPorEstado, obtenerRepresentante, actualizarRepresentante, eliminarCuenta, eliminarRepresentante, cambiarEstado}