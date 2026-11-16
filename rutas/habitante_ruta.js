const { Router } = require("express")
const { autenticar, soloRol } = require("../utils/autenticacion")
const habitantes = require("../controlador/habitante_controlador")

const router = Router()