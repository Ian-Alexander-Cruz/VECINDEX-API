const supabase = require("../storage")
const resolver = require ("./resolver")

const SELECT_COMUNIDAD= "id_comunidad, id_representante, id_estado, nombre, ubicacion, foto, maximo_habitantes, fecha_solicitud, fecha_revision"

async function buscarComunidadId(idComunidad){
    const {dato, error} = await supabase
        .from("mcomunidad")
        .select(SELECT_COMUNIDAD)
        .eq("id_comunidad", idComunidad)
    if(error) throw error
    return dato
}


async function crearComunidad({nombre, descripcion, ubicacion, foto, maximo_habitantes}){
    const comunidad = resolver(
        await supabase
            .from("mcomunidad")
            .insert({nombre: nombre, descripcion: descripcion, ubicacion: ubicacion, foto: foto, maximo_habitantes: maximo_habitantes})
            .select("id_comunidad")
    )
}