const supabase = require("../storage")
const resolver = require("./resolver")

const COLUMNAS_USUARIO = "id_usuario, id_rol, correo, nombre, fecha_registro"
const COLUMNAS_PERFIL = ${COLUMNAS_USUARIO}, crol(nombre)

function conRol(data) {
    if (!data) return null
    const { crol, ...usuario } = data
    return { ...usuario, rol: crol.nombre.toLowerCase() }
}