const { Router } = require("express")
const { autenticar, soloRol } = require("../utils/autenticacion")
const habitantes = require("../controlador/habitante_controlador")

const router = Router()

router.post("/", habitantes.registrar)
router.get("/perfil", autenticar, soloRol("habitante"), habitantes.obtenerPerfil)
router.delete("/perfil", autenticar, soloRol("habitante"), habitantes.eliminarCuenta)
router.get("/", autenticar, soloRol("administrador"), habitantes.listarHabitantes)
router.get("/estado/:idEstado", autenticar, soloRol("administrador"), habitantes.listarPorEstado)
router.get("/:id", autenticar, soloRol("administrador"), habitantes.obtenerHabitante)
router.delete("/:id", autenticar, soloRol("administrador"), habitantes.eliminarHabitante)
router.put("/:id/estado", autenticar, soloRol("administrador"), habitantes.cambiarEstado)

module.exports = router