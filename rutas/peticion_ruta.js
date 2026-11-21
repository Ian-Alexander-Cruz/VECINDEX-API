const { Router } = require("express")
const { autenticar, soloRol } = require("../utils/autenticacion")
const { recibirEvidenciasPeticion } = require("../utils/evidencia")
const peticiones = require("../controlador/peticion_controlador")

const router = Router()

router.get("/tipos", autenticar, peticiones.listarTipos)
router.post("/", autenticar, soloRol("habitante"), recibirEvidenciasPeticion, peticiones.crearPeticion)
router.get("/mias", autenticar, soloRol("representante"), peticiones.listarMisPeticiones)
router.get("/comunidad/:idComunidad", autenticar, soloRol("habitante"), peticiones.listarPorComunidad)
router.get("/:id", autenticar, soloRol("representante", "habitante"), peticiones.obtenerPeticion)
router.put("/:id/estatus", autenticar, soloRol("representante"), peticiones.cambiarEstatus)
router.delete("/:id", autenticar, soloRol("representante", "habitante"), peticiones.eliminarPeticion)
router.post("/:id/apoyo", autenticar, soloRol("habitante"), peticiones.apoyar)
router.delete("/:id/apoyo", autenticar, soloRol("habitante"), peticiones.quitarApoyo)

module.exports = router
