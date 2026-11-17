const { Router } = require("express")
const { autenticar } = require("../utils/autenticacion")
const usuarios = require("../controlador/usuario_controlador")

const router = Router()

router.post("/login", usuarios.loginMovil)
router.post("/login/movil", usuarios.loginMovil)
router.post("/login/web", usuarios.loginWeb)
router.post("/cerrarSesion", usuarios.cerrarSesion)
router.get("/perfil", autenticar, usuarios.obtenerPerfil)
router.put("/perfil", autenticar, usuarios.editarPerfil)

module.exports = router
