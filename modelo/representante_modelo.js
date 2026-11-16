const path = require("path")
const crypto = require("crypto")
const supabase = require("../storage")
const resolver = require("./resolver")
const UsuarioModel = require("./usuario_modelo")

const SELECT_REPRESENTANTE = "id_representante, id_estado, constancia, vigencia, musuario(id_usuario, nombre, correo, fecha_registro), mcomunidad(id_comunidad, nombre, descripcion, ubicacion, foto, maximo_habitantes, fecha_solicitud, fecha_revision, cestado(nombre))"

const BUCKET_CONSTANCIAS = process.env.SUPABASE_BUCKET_CONSTANCIAS || "constancias"
const DURACION_URL_CONSTANCIA = 60 * 60
const ID_ESTADO_NORMAL = 1
const ID_ESTADO_ELIMINADO = 5
const TIPOS_CONTENIDO = {
    ".pdf": "application/pdf",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png"
}