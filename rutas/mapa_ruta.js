const { Router } = require("express")
const { autenticar, soloRol } = require("../utils/autenticacion")
const { recibirImagenZona, recibirMapa } = require("../utils/evidencia")
const mapas = require("../controlador/mapa_controlador")

const router = Router()

router.post("/", autenticar, soloRol("representante"), recibirImagenZona, mapas.crearSolicitud)
router.get("/mias", autenticar, soloRol("representante"), mapas.listarMisSolicitudes)
router.get("/", autenticar, soloRol("administrador"), mapas.listarSolicitudes)
router.get("/:id", autenticar, soloRol("administrador", "representante"), mapas.obtenerSolicitud)
router.put("/:id/aceptar", autenticar, soloRol("administrador"), mapas.aceptarSolicitud)
router.put("/:id/mapa", autenticar, soloRol("administrador"), recibirMapa, mapas.subirMapa)
router.put("/:id/modificacion", autenticar, soloRol("representante"), mapas.solicitarModificacion)
router.put("/:id/terminar", autenticar, soloRol("representante"), mapas.terminarSolicitud)
router.get("/comunidad/:idComunidad", autenticar, soloRol("habitante", "representante"), mapas.obtenerMapaComunidad)

module.exports = router
