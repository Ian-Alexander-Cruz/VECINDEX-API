const { Router } = require("express")
const { autenticar, soloRol } = require("../utils/autenticacion")
const { recibirImagenPublicacion } = require("../utils/evidencia")
const publicaciones = require("../controlador/publicacion_controlador")

const router = Router()

router.post("/", autenticar, soloRol("representante"), recibirImagenPublicacion, publicaciones.crearPublicacion)
router.get("/mias", autenticar, soloRol("representante"), publicaciones.listarMisPublicaciones)
router.get("/comunidad/:idComunidad", autenticar, soloRol("habitante"), publicaciones.listarPorComunidad)
router.get("/:id", autenticar, soloRol("representante", "habitante"), publicaciones.obtenerPublicacion)
router.put("/:id", autenticar, soloRol("representante"), recibirImagenPublicacion, publicaciones.editarPublicacion)
router.delete("/:id", autenticar, soloRol("representante"), publicaciones.eliminarPublicacion)

module.exports = router
