const { Router } = require("express")
const { autenticar, soloRol } = require("../utils/autenticacion")
const administradores = require("../controlador/administrador_controlador")

const router = Router()

router.post("/", administradores.registrar)
router.get("/perfil", autenticar, soloRol("administrador"), administradores.obtenerPerfil)

module.exports = router
