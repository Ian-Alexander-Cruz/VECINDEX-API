const { Router } = require("express")
const { autenticar } = require("../utils/autenticacion")
const usuarios = require("../controlador/usuario_controlador")

const router = Router()

router.post("/login", usuarios.login)
router.get("/perfil", autenticar, usuarios.obtenerPerfil)
router.put("/perfil", autenticar, usuarios.editarPerfil)

module.exports = router
