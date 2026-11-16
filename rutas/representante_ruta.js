const { Router } = require("express")
const { autenticar, soloRol } = require("../utils/autenticacion")
const { recibirConstancia } = require("../utils/constancia")
const representantes = require("../controlador/representante_controlador")

const router = Router()