const supabase = require("../storage")
const resolver = require("./resolver")
const UsuarioModel = require("./usuario_modelo")

const SELECT_HABITANTE = "id_habitante, id_estado, musuario(id_usuario, nombre, correo, fecha_registro), dintegrante(id_integrante, id_comunidad, silenciado, cestado(nombre), mcomunidad(nombre))"

const ID_ESTADO_NORMAL = 1
const ID_ESTADO_ELIMINADO = 5

function aplanar({ musuario, dintegrante, ...habitante }) {
    return {
        ...habitante,
        ...musuario,
        // Una membresía sin estado o sin comunidad es un dato inconsistente: se descarta en vez de romper el listado
        membresias: dintegrante
            .filter(({ cestado, mcomunidad }) => cestado && mcomunidad)
            .map(({ cestado, mcomunidad, ...membresia }) => ({
                ...membresia,
                estado: cestado.nombre,
                comunidad: mcomunidad.nombre
            }))
    }
}