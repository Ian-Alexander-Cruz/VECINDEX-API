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
        membresias: dintegrante
            .filter(({ cestado, mcomunidad }) => cestado && mcomunidad)
            .map(({ cestado, mcomunidad, ...membresia }) => ({
                ...membresia,
                estado: cestado.nombre,
                comunidad: mcomunidad.nombre
            }))
    }
}

async function crear({ nombre, correo, contrasena }) {
    const idRol = await UsuarioModel.obtenerIdRol("Habitante")
    const usuario = await UsuarioModel.crear({ idRol, correo, nombre, contrasena })
    const { data, error } = await supabase
        .from("mhabitante")
        .insert({ id_usuario: usuario.id_usuario, id_estado: ID_ESTADO_NORMAL })
        .select("id_habitante")
        .single()
    if (error) {
        // Si el rollback también falla, se conserva el error original del insert
        await UsuarioModel.eliminar(usuario.id_usuario).catch(() => {})
        throw error
    }
    return { ...usuario, id_habitante: data.id_habitante }
}

async function obtenerPorId(idHabitante) {
    const data = resolver(await supabase.from("mhabitante").select(SELECT_HABITANTE).eq("id_habitante", idHabitante).neq("id_estado", ID_ESTADO_ELIMINADO).maybeSingle())
    return data ? aplanar(data) : null
}

async function obtenerPorIdUsuario(idUsuario) {
    const data = resolver(await supabase.from("mhabitante").select(SELECT_HABITANTE).eq("id_usuario", idUsuario).neq("id_estado", ID_ESTADO_ELIMINADO).maybeSingle())
    return data ? aplanar(data) : null
}

async function listarPorEstado(idEstado) {
    return resolver(await supabase.from("mhabitante").select(SELECT_HABITANTE).eq("id_estado", idEstado).order("id_habitante")).map(aplanar)
}

const listar = () => listarPorEstado(ID_ESTADO_NORMAL)

async function eliminar(idHabitante) {
    resolver(await supabase
        .from("mhabitante")
        .update({ id_estado: ID_ESTADO_ELIMINADO })
        .eq("id_habitante", idHabitante))
}

async function cambiarEstado(idHabitante, idEstado) {
    const datos = resolver(await supabase
        .from("mhabitante")
        .update({ id_estado: idEstado })
        .eq("id_habitante", idHabitante)
        .neq("id_estado", ID_ESTADO_ELIMINADO)
        .select("id_habitante")
        .maybeSingle())
    return datos ? obtenerPorId(idHabitante) : null
}

module.exports = { crear, obtenerPorId, obtenerPorIdUsuario, listar, listarPorEstado, eliminar, cambiarEstado }