const bcrypt = require("bcryptjs")
const jwt = require("jsonwebtoken")
const UsuarioModel = require("../modelo/usuario_modelo")
const validaciones = require("../validaciones")

const { mensajeCuentaBloqueada } = require("../utils/autenticacion")

const COSTO_HASH = 10

function datosPublicos({ contrasena, clave, ...usuario }) {
    return usuario
}
