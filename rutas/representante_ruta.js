const { Router } = require("express")
const { autenticar, soloRol } = require("../utils/autenticacion")
const { recibirConstancia } = require("../utils/constancia")
const representantes = require("../controlador/representante_controlador")

const router = Router()

router.post("/", recibirConstancia, representantes.registrar)
router.get("/perfil", autenticar, soloRol("representante"), representantes.obtenerPerfil)
router.put("/perfil", autenticar, soloRol("representante"), recibirConstancia, representantes.actualizarConstanciaVigencia)
router.delete("/perfil", autenticar, soloRol("representante"), representantes.eliminarCuenta)
router.get("/", autenticar, soloRol("administrador"), representantes.listarRepresentantes)
router.get("/estado/:idEstado", autenticar, soloRol("administrador"), representantes.listarPorEstado)
router.get("/:id", autenticar, soloRol("administrador"), representantes.obtenerRepresentante)
router.put("/:id", autenticar, soloRol("administrador"), recibirConstancia, representantes.actualizarRepresentante)
router.delete("/:id", autenticar, soloRol("administrador"), representantes.eliminarRepresentante)
router.put("/:id/estado", autenticar, soloRol("administrador"), representantes.cambiarEstado)

module.exports = router