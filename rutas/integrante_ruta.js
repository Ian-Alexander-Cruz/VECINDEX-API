const { Router } = require("express")
const { autenticar, soloRol } = require("../utils/autenticacion")
const integrantes = require("../controlador/integrante_controlador")

const router = Router()

router.post("/comunidad/:id", autenticar, soloRol("habitante"), integrantes.solicitarIngreso)
router.delete("/comunidad/:id", autenticar, soloRol("habitante"), integrantes.salirDeComunidad)
router.get("/", autenticar, soloRol("representante"), integrantes.listarIntegrantes)
router.get("/solicitudes", autenticar, soloRol("representante"), integrantes.listarSolicitudes)
router.put("/:id/aceptar", autenticar, soloRol("representante"), integrantes.aceptarSolicitud)
router.put("/:id/rechazar", autenticar, soloRol("representante"), integrantes.rechazarSolicitud)
router.put("/:id/silenciar", autenticar, soloRol("representante"), integrantes.silenciarIntegrante)
router.delete("/:id", autenticar, soloRol("representante"), integrantes.eliminarIntegrante)

module.exports = router
