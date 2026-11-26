const { Router } = require("express")
const { autenticar, soloRol } = require("../utils/autenticacion")
const encuestas = require("../controlador/encuesta_controlador")

const router = Router()

router.post("/", autenticar, soloRol("representante"), encuestas.crearEncuesta)
router.get("/mias", autenticar, soloRol("representante"), encuestas.listarMisEncuestas)
router.get("/comunidad/:idComunidad", autenticar, soloRol("habitante"), encuestas.listarPorComunidad)
router.get("/:id", autenticar, soloRol("representante", "habitante"), encuestas.obtenerEncuesta)
router.put("/:id", autenticar, soloRol("representante"), encuestas.editarEncuesta)
router.put("/:id/cerrar", autenticar, soloRol("representante"), encuestas.cerrarEncuesta)
router.delete("/:id", autenticar, soloRol("representante"), encuestas.eliminarEncuesta)
router.post("/:id/voto", autenticar, soloRol("habitante"), encuestas.votar)
router.delete("/:id/voto", autenticar, soloRol("habitante"), encuestas.quitarVoto)

module.exports = router
