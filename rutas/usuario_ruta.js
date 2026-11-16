const { Router } = require("express")
const { autenticar } = require("../utils/autenticacion")
const usuarios = require("../controlador/usuario_controlador")

const router = Router()