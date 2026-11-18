const bcrypt = require("bcryptjs")
const HabitanteModel = require("../modelo/habitante_modelo")
const UsuarioModel = require("../modelo/usuario_modelo")
const SesionModel = require("../modelo/sesion_modelo")
const validaciones = require("../validaciones")

const COSTO_HASH = 10
const ESTADOS_HABITANTE = [1, 2, 4]

async function registrar(req, res) {
    const errorValidacion = validaciones.registroHabitante(req.body)
    if (errorValidacion) return res.status(400).json({ error: errorValidacion })
    try {
        const { contrasena } = req.body
        const { nombre, correo } = validaciones.normalizar(req.body)
        if (await UsuarioModel.buscarPorCorreo(correo)) return res.status(409).json({ error: "El correo ya está registrado" })
        const hash = await bcrypt.hash(contrasena, COSTO_HASH)
        const { id_habitante } = await HabitanteModel.crear({ nombre, correo, contrasena: hash })
        res.status(201).json(await HabitanteModel.obtenerPorId(id_habitante))
    } catch (error) {
        if (error.code === "23505") return res.status(409).json({ error: "El correo ya está registrado" })
        console.error(error)
        res.status(500).json({ error: "Ocurrió un error interno, intenta de nuevo" })
    }
}

async function obtenerPerfil(req, res) {
    try {
        const habitante = await HabitanteModel.obtenerPorId(req.usuario.idHabitante)
        if (!habitante) return res.status(404).json({ error: "Habitante no encontrado" })
        res.json(habitante)
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: "Ocurrió un error interno, intenta de nuevo" })
    }
}

async function listarHabitantes(req, res) {
    try {
        res.json(await HabitanteModel.listar())
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: "Ocurrió un error interno, intenta de nuevo" })
    }
}

async function listarPorEstado(req, res) {
    const idEstado = validaciones.idEntero(req.params.idEstado)
    if (idEstado === null || idEstado > 5) return res.status(400).json({ error: "El estado no es válido" })
    try {
        res.json(await HabitanteModel.listarPorEstado(idEstado))
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: "Ocurrió un error interno, intenta de nuevo" })
    }
}

async function obtenerHabitante(req, res) {
    const id = validaciones.idEntero(req.params.id)
    if (id === null) return res.status(400).json({ error: "El id no es válido" })
    try {
        const habitante = await HabitanteModel.obtenerPorId(id)
        if (!habitante) return res.status(404).json({ error: "Habitante no encontrado" })
        res.json(habitante)
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: "Ocurrió un error interno, intenta de nuevo" })
    }
}

async function eliminarCuenta(req, res) {
    try {
        const habitante = await HabitanteModel.obtenerPorId(req.usuario.idHabitante)
        if (!habitante) return res.status(404).json({ error: "Habitante no encontrado" })
        await HabitanteModel.eliminar(req.usuario.idHabitante)
        await SesionModel.revocarTodas(req.usuario.idUsuario)
        res.json({ mensaje: "Cuenta eliminada" })
    } catch (error) {
        if (error.code === "23503") return res.status(409).json({ error: "No se puede eliminar la cuenta porque tiene información asociada" })
        console.error(error)
        res.status(500).json({ error: "Ocurrió un error interno, intenta de nuevo" })
    }
}

async function eliminarHabitante(req, res) {
    const id = validaciones.idEntero(req.params.id)
    if (id === null) return res.status(400).json({ error: "El id no es válido" })
    try {
        const habitante = await HabitanteModel.obtenerPorId(id)
        if (!habitante) return res.status(404).json({ error: "Habitante no encontrado" })
        await HabitanteModel.eliminar(id)
        await SesionModel.revocarTodas(habitante.id_usuario)
        res.json({ mensaje: "Cuenta eliminada" })
    } catch (error) {
        if (error.code === "23503") return res.status(409).json({ error: "No se puede eliminar la cuenta porque tiene información asociada" })
        console.error(error)
        res.status(500).json({ error: "Ocurrió un error interno, intenta de nuevo" })
    }
}

async function cambiarEstado(req, res) {
    const id = validaciones.idEntero(req.params.id)
    if (id === null) return res.status(400).json({ error: "El id no es válido" })
    try {
        const habitante = await HabitanteModel.obtenerPorId(id)
        if (!habitante) return res.status(404).json({ error: "Habitante no encontrado" })
        const idEstado = await UsuarioModel.buscarEstado(req.body.estado)
        if (idEstado === null) return res.status(400).json({ error: "El estado no es válido" })
        if (!ESTADOS_HABITANTE.includes(idEstado)) return res.status(400).json({ error: "El estado no se puede aplicar a un habitante" })
        if (habitante.id_estado === idEstado) return res.status(409).json({ error: "El habitante ya tiene ese estado" })
        const actualizado = await HabitanteModel.cambiarEstado(id, idEstado)
        if (!actualizado) return res.status(404).json({ error: "Habitante no encontrado" })
        res.json(actualizado)
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: "Ocurrió un error interno, intenta de nuevo" })
    }
}

module.exports = { registrar, obtenerPerfil, listarHabitantes, listarPorEstado, obtenerHabitante, eliminarCuenta, eliminarHabitante, cambiarEstado }