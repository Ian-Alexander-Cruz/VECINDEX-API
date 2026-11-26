const { Router } = require("express")
const { autenticar, soloRol } = require("../utils/autenticacion")
const { recibirFotoComunidad } = require("../utils/evidencia")
const comunidades = require("../controlador/comunidad_controlador")

const router = Router()

router.post("/", autenticar, soloRol("representante"), recibirFotoComunidad, comunidades.crearComunidad)
router.get("/perfil", autenticar, soloRol("representante"), comunidades.obtenerMiComunidad)
router.put("/perfil", autenticar, soloRol("representante"), recibirFotoComunidad, comunidades.actualizarMiComunidad)
router.delete("/perfil", autenticar, soloRol("representante"), comunidades.eliminarMiComunidad)
router.put("/perfil/salir", autenticar, soloRol("representante"), comunidades.salirDeMiComunidad)
router.get("/", autenticar, comunidades.listarComunidades)
router.get("/buscar", autenticar, comunidades.buscarComunidades)
router.get("/pendientes", autenticar, soloRol("administrador"), comunidades.listarPendientes)
router.get("/estado/:idEstado", autenticar, soloRol("administrador"), comunidades.listarPorEstado)
router.get("/:id", autenticar, comunidades.obtenerComunidad)
router.put("/:id", autenticar, soloRol("administrador"), recibirFotoComunidad, comunidades.actualizarComunidad)
router.delete("/:id", autenticar, soloRol("administrador"), comunidades.eliminarComunidad)
router.put("/:id/estado", autenticar, soloRol("administrador"), comunidades.cambiarEstado)
router.put("/:id/rechazar", autenticar, soloRol("administrador"), comunidades.rechazarComunidad)
router.put("/:id/representante", autenticar, soloRol("administrador"), comunidades.asignarRepresentante)

module.exports = router
