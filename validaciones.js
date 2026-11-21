const REGEX = {

    nombre: /^(?=.{1,30}$)[A-Za-zÁÉÍÓÚáéíóúÜüÑñ]+( [A-Za-zÁÉÍÓÚáéíóúÜüÑñ]+)*$/,
    correo: /^[a-zA-Z0-9._%+-]{1,60}@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/,
    contrasena: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]).{8,}$/,
    clave: /^[A-Z]{5}-[A-Z]{5}-[A-Z]{5}$/,
    documento: /\.(pdf|jpg|jpeg|png)$/i,
    imagen: /\.(jpg|jpeg|png)$/i,
    geojson: /\.(geojson|json)$/i
}

const vacio = valor => valor === undefined || valor === null || String(valor).trim() === ""

const primero = (...errores) => errores.find(error => error) ?? null

const obligatorio = etiqueta => /^La /.test(etiqueta) ? "obligatoria" : /^Los /.test(etiqueta) ? "obligatorios" : "obligatorio"

const requerido = (valor, etiqueta) => vacio(valor) ? `${etiqueta} es ${obligatorio(etiqueta)}` : null

const texto = (valor, etiqueta, max) =>
    primero(
        requerido(valor, etiqueta),
        typeof valor === "string" ? null : `${etiqueta} no tiene un formato válido`,
        String(valor).length > max ? `${etiqueta} no puede exceder ${max} caracteres` : null
    )

const textoOpcional = (valor, etiqueta, max) => vacio(valor) ? null : texto(valor, etiqueta, max)

const sinEtiquetas = (valor, etiqueta) => typeof valor === "string" && /[<>]/.test(valor) ? `${etiqueta} no puede contener < ni >` : null

const cadena = (valor, regex, etiqueta) =>
    primero(requerido(valor, etiqueta), typeof valor === "string" && regex.test(valor.trim()) ? null : `${etiqueta} no tiene un formato válido`)

const archivo = (valor, regex, etiqueta) => {
    const nombre = valor?.originalname ?? valor?.name ?? valor
    return primero(requerido(nombre, etiqueta), regex.test(String(nombre)) ? null : `${etiqueta} tiene un formato no válido`)
}

const MAXIMO_BYTES_CONTRASENA = 72
const limiteContrasena = valor =>
    typeof valor === "string" && Buffer.byteLength(valor, "utf8") > MAXIMO_BYTES_CONTRASENA
        ? `La contraseña no puede exceder ${MAXIMO_BYTES_CONTRASENA} caracteres`
        : null

const nombre = valor => cadena(valor, REGEX.nombre, "El nombre")
const correo = valor => cadena(valor, REGEX.correo, "El correo electrónico")
const contrasena = valor => primero(
    requerido(valor, "La contraseña"),
    typeof valor === "string" && REGEX.contrasena.test(valor.trim())
        ? null
        : "La contraseña debe tener al menos 8 caracteres, una mayúscula, una minúscula, un número y un símbolo",
    limiteContrasena(valor)
)
const clave = valor => cadena(valor, REGEX.clave, "La clave de administrador")

const normalizar = ({ nombre: n, correo: c }) => ({ nombre: n?.trim(), correo: c?.trim().toLowerCase() })

const idEntero = valor => {
    const texto = typeof valor === "number" ? String(valor) : valor
    if (typeof texto !== "string" || !/^\d+$/.test(texto)) return null
    const numero = Number(texto)
    return numero >= 1 && numero <= 2147483647 ? numero : null
}

const maximoHabitantes = valor => primero(
    requerido(valor, "El máximo de habitantes"),
    idEntero(valor) !== null ? null : "El máximo de habitantes no tiene un formato válido"
)

const fechaReal = valor => {
    if (typeof valor !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false
    const [anio, mes, dia] = valor.split("-").map(Number)
    const d = new Date(Date.UTC(anio, mes - 1, dia))
    return d.getUTCFullYear() === anio && d.getUTCMonth() === mes - 1 && d.getUTCDate() === dia
}

const fecha = (valor, etiqueta) =>
    primero(requerido(valor, etiqueta), fechaReal(valor) ? null : `${etiqueta} no es válida`)

const vigencia = valor => primero(fecha(valor, "La vigencia"), texto(valor, "La vigencia", 500))

const FIRMAS_DOCUMENTO = {
    jpg: [0xff, 0xd8, 0xff],
    jpeg: [0xff, 0xd8, 0xff],
    png: [0x89, 0x50, 0x4e, 0x47]
}

const VENTANA_PDF = 1024
const esPdf = buffer =>
    buffer.subarray(0, VENTANA_PDF).includes("%PDF-") &&
    buffer.subarray(Math.max(0, buffer.length - VENTANA_PDF)).includes("%%EOF")

const documento = valor => {
    const nombre = valor?.originalname ?? valor?.name ?? valor
    const error = primero(archivo(nombre, REGEX.documento, "El documento de constancia"), texto(nombre, "El documento de constancia", 500))
    if (error) return error
    if (Number(valor?.size) > 5 * 1024 * 1024) return "El documento de constancia no puede exceder 5 MB"
    if (Buffer.isBuffer(valor?.buffer)) {
        if (!valor.buffer.length) return "El documento de constancia está vacío"
        const extension = String(nombre).split(".").pop().toLowerCase()
        const firma = FIRMAS_DOCUMENTO[extension]
        const valido = extension === "pdf"
            ? esPdf(valor.buffer)
            : !firma || firma.every((byte, i) => valor.buffer[i] === byte)
        if (!valido) return "El contenido del documento de constancia no coincide con su formato"
    }
    return null
}

const imagen = (valor, etiqueta) => {
    const error = archivo(valor, REGEX.imagen, etiqueta)
    if (error) return error
    if (!Buffer.isBuffer(valor?.buffer) || !valor.buffer.length) return `${etiqueta} está vacía`
    const extension = String(valor.originalname ?? valor.name).split(".").pop().toLowerCase()
    return FIRMAS_DOCUMENTO[extension].every((byte, i) => valor.buffer[i] === byte) ? null : `${etiqueta} no coincide con su formato`
}

const TIPOS_GEOJSON = ["FeatureCollection", "Feature", "Point", "MultiPoint", "LineString", "MultiLineString", "Polygon", "MultiPolygon", "GeometryCollection"]

const geojson = (valor, etiqueta = "El archivo del mapa") => {
    const error = archivo(valor, REGEX.geojson, etiqueta)
    if (error) return error
    if (!Buffer.isBuffer(valor?.buffer) || !valor.buffer.length) return `${etiqueta} está vacío`
    try {
        const contenido = JSON.parse(valor.buffer.toString("utf8"))
        return TIPOS_GEOJSON.includes(contenido?.type) ? null : `${etiqueta} no es un GeoJSON válido`
    } catch {
        return `${etiqueta} no es un GeoJSON válido`
    }
}

const coordenadas = (latitud, longitud) => {
    if (vacio(latitud) || vacio(longitud)) return "Debe seleccionar el lugar del problema en el mapa"
    const lat = Number(latitud)
    const lng = Number(longitud)
    return lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180 ? null : "La ubicación seleccionada no es válida"
}

const registroHabitante = ({ nombre: n, correo: c, contrasena: p }) => primero(nombre(n), correo(c), contrasena(p))

const registroAdministrador = ({ clave: k, nombre: n, correo: c, contrasena: p }) =>
    primero(clave(k), nombre(n), correo(c), contrasena(p))

const registroRepresentante = ({ nombre: n, correo: c, contrasena: p, vigencia: v }, archivoConstancia) =>
    primero(nombre(n), correo(c), contrasena(p), vigencia(v), documento(archivoConstancia))

const editarRepresentante = ({ vigencia: v }, archivoConstancia) =>
    primero(documento(archivoConstancia), vigencia(v))

const login = ({ correo: c, contrasena: p, clave: k }, esAdministrador = false) =>
    primero(esAdministrador ? clave(k) : null, correo(c), contrasena(p))

const perfil = ({ nombre: n, correo: c, contrasena: p }) =>
    primero(nombre(n), correo(c), vacio(p) ? null : contrasena(p))

const unidadHabitacional = ({ nombre: n, ubicacion: u, maximoHabitantes: m }, foto) =>
    primero(texto(n, "El nombre de la unidad", 50), texto(u, "La ubicación", 255), imagen(foto, "La foto de la unidad habitacional"), maximoHabitantes(m))

const editarComunidad = ({ nombre: n, ubicacion: u, maximoHabitantes: m, descripcion }, foto, esAdministrador = false) => {
    const hayDatos = [n, u, m].some(valor => !vacio(valor)) || (esAdministrador && descripcion !== undefined) || Boolean(foto)
    return primero(
        hayDatos ? null : "No hay datos para actualizar",
        textoOpcional(n, "El nombre", 50),
        textoOpcional(u, "La ubicación", 255),
        vacio(m) ? null : maximoHabitantes(m),
        esAdministrador ? textoOpcional(descripcion, "La descripción", 200) : null
    )
}

const normalizarComunidad = ({ nombre: n, ubicacion: u, maximoHabitantes: m, descripcion }) => ({
    nombre: vacio(n) ? undefined : n.trim(),
    ubicacion: vacio(u) ? undefined : u.trim(),
    maximoHabitantes: vacio(m) ? undefined : m,
    descripcion: descripcion === undefined ? undefined : vacio(descripcion) ? null : descripcion.trim()
})

const solicitudMapa = ({ descripcion }, imagen) =>
    primero(archivo(imagen, REGEX.imagen, "La imagen de la zona"), textoOpcional(descripcion, "La descripción", 1000))

const MAXIMO_EVIDENCIAS = 5

const peticion = ({ idTipoProblema, titulo, descripcion, ubicacion, detalleUbicacion, latitud, longitud }, fotos = []) =>
    primero(
        requerido(idTipoProblema, "El tipo de problema"),
        texto(titulo, "El título", 50),
        sinEtiquetas(titulo, "El título"),
        texto(descripcion, "La descripción", 100),
        sinEtiquetas(descripcion, "La descripción"),
        texto(ubicacion, "La ubicación", 100),
        sinEtiquetas(ubicacion, "La ubicación"),
        textoOpcional(detalleUbicacion, "Los detalles de la ubicación", 200),
        sinEtiquetas(detalleUbicacion, "Los detalles de la ubicación"),
        vacio(latitud) && vacio(longitud) ? null : coordenadas(latitud, longitud),
        fotos.length > MAXIMO_EVIDENCIAS ? `No se pueden adjuntar más de ${MAXIMO_EVIDENCIAS} evidencias` : null,
        ...fotos.map(foto => imagen(foto, "La evidencia"))
    )

const mensaje = contenido => texto(contenido, "El mensaje", 200)

const publicacion = ({ titulo, descripcion, idEstatus }, imagen) =>
    primero(
        texto(titulo, "El título", 150),
        sinEtiquetas(titulo, "El título"),
        texto(descripcion, "La descripción", 1000),
        sinEtiquetas(descripcion, "La descripción"),
        requerido(idEstatus, "El estatus"),
        vacio(imagen) ? null : archivo(imagen, REGEX.imagen, "La imagen")
    )

const MAXIMO_OPCIONES_ENCUESTA = 20

const encuesta = ({ titulo, opciones, fechaCierre }) => {
    if (!Array.isArray(opciones) || opciones.length < 2) return "La encuesta necesita al menos 2 opciones"
    if (opciones.length > MAXIMO_OPCIONES_ENCUESTA) return `La encuesta no puede tener más de ${MAXIMO_OPCIONES_ENCUESTA} opciones`
    const error = primero(
        texto(titulo, "El título", 150),
        sinEtiquetas(titulo, "El título"),
        ...opciones.map(opcion => primero(texto(opcion, "La opción", 120), sinEtiquetas(opcion, "La opción"))),
        vacio(fechaCierre) ? null : fecha(fechaCierre, "La fecha de cierre")
    )
    if (error) return error
    const unicas = new Set(opciones.map(opcion => opcion.trim().toLowerCase()))
    return unicas.size === opciones.length ? null : "Las opciones no pueden repetirse"
}

const evento = ({ titulo, descripcion, idTipoEvento, fechaEvento }) =>
    primero(
        texto(titulo, "El título", 150),
        sinEtiquetas(titulo, "El título"),
        requerido(idTipoEvento, "El tipo de evento"),
        fecha(fechaEvento, "La fecha del evento"),
        textoOpcional(descripcion, "La descripción", 1000),
        sinEtiquetas(descripcion, "La descripción")
    )

const busquedaComunidad = texto_ => textoOpcional(texto_, "La búsqueda", 150)

module.exports = {
    REGEX,
    nombre, correo, normalizar, idEntero, contrasena, clave, maximoHabitantes, vigencia, documento, imagen, geojson,
    registroHabitante, registroAdministrador, registroRepresentante, editarRepresentante,
    login, perfil, unidadHabitacional, editarComunidad, normalizarComunidad, solicitudMapa,
    peticion, mensaje, publicacion, encuesta, evento, busquedaComunidad
}