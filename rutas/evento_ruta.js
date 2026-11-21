const { Router } = require("express")
const { autenticar, soloRol } = require("../utils/autenticacion")
const eventos = require("../controlador/evento_controlador")

const router = Router()

router.get("/tipos", autenticar, eventos.listarTipos)
router.post("/", autenticar, soloRol("representante"), eventos.crearEvento)
router.get("/mios", autenticar, soloRol("representante"), eventos.listarMisEventos)
router.get("/comunidad/:idComunidad", autenticar, soloRol("habitante"), eventos.listarPorComunidad)
router.get("/:id", autenticar, soloRol("representante", "habitante"), eventos.obtenerEvento)
router.put("/:id", autenticar, soloRol("representante"), eventos.editarEvento)
router.delete("/:id", autenticar, soloRol("representante"), eventos.eliminarEvento)

module.exports = router
