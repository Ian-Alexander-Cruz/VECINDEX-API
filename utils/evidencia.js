const multer = require("multer")
const { REGEX } = require("../validaciones")

const LIMITE_FOTO = 5 * 1024 * 1024

const subida = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: LIMITE_FOTO, files: 1 },
    fileFilter: (req, file, cb) => {
        if (REGEX.imagen.test(file.originalname)) return cb(null, true)
        const error = new Error("Formato de foto no válido")
        error.code = "FORMATO_INVALIDO"
        cb(error)
    }
})

function recibirFotoComunidad(req, res, next) {
    subida.single("foto")(req, res, error => {
        if (!error) return next()
        if (error.code === "LIMIT_FILE_SIZE") return res.status(400).json({ error: "La foto de la unidad habitacional no puede exceder 5 MB" })
        if (error.code === "FORMATO_INVALIDO") return res.status(400).json({ error: "La foto de la unidad habitacional tiene un formato no válido" })
        if (error.code === "LIMIT_UNEXPECTED_FILE" || error.code === "LIMIT_FILE_COUNT") return res.status(400).json({ error: "Solo se permite una foto en el campo foto" })
        console.error(error)
        res.status(400).json({ error: "No se pudo procesar la foto de la unidad habitacional" })
    })
}

const LIMITE_GEOJSON = 5 * 1024 * 1024

const subidaPara = (regex, limite) => multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: limite, files: 1 },
    fileFilter: (req, file, cb) => {
        if (regex.test(file.originalname)) return cb(null, true)
        const error = new Error("Formato de archivo no válido")
        error.code = "FORMATO_INVALIDO"
        cb(error)
    }
})

const subidaImagenZona = subidaPara(REGEX.imagen, LIMITE_FOTO)
const subidaMapa = subidaPara(REGEX.geojson, LIMITE_GEOJSON)

function recibirImagenZona(req, res, next) {
    subidaImagenZona.single("imagen")(req, res, error => {
        if (!error) return next()
        if (error.code === "LIMIT_FILE_SIZE") return res.status(400).json({ error: "La imagen de la zona no puede exceder 5 MB" })
        if (error.code === "FORMATO_INVALIDO") return res.status(400).json({ error: "La imagen de la zona tiene un formato no válido" })
        if (error.code === "LIMIT_UNEXPECTED_FILE" || error.code === "LIMIT_FILE_COUNT") return res.status(400).json({ error: "Solo se permite una imagen en el campo imagen" })
        console.error(error)
        res.status(400).json({ error: "No se pudo procesar la imagen de la zona" })
    })
}

function recibirMapa(req, res, next) {
    subidaMapa.single("mapa")(req, res, error => {
        if (!error) return next()
        if (error.code === "LIMIT_FILE_SIZE") return res.status(400).json({ error: "El archivo del mapa no puede exceder 5 MB" })
        if (error.code === "FORMATO_INVALIDO") return res.status(400).json({ error: "El archivo del mapa debe ser .geojson o .json" })
        if (error.code === "LIMIT_UNEXPECTED_FILE" || error.code === "LIMIT_FILE_COUNT") return res.status(400).json({ error: "Solo se permite un archivo en el campo mapa" })
        console.error(error)
        res.status(400).json({ error: "No se pudo procesar el archivo del mapa" })
    })
}

function recibirImagenPublicacion(req, res, next) {
    subidaImagenZona.single("imagen")(req, res, error => {
        if (!error) return next()
        if (error.code === "LIMIT_FILE_SIZE") return res.status(400).json({ error: "La imagen no puede exceder 5 MB" })
        if (error.code === "FORMATO_INVALIDO") return res.status(400).json({ error: "La imagen tiene un formato no válido" })
        if (error.code === "LIMIT_UNEXPECTED_FILE" || error.code === "LIMIT_FILE_COUNT") return res.status(400).json({ error: "Solo se permite una imagen en el campo imagen" })
        console.error(error)
        res.status(400).json({ error: "No se pudo procesar la imagen" })
    })
}

module.exports = { recibirFotoComunidad, recibirImagenZona, recibirMapa, recibirImagenPublicacion, LIMITE_FOTO, LIMITE_GEOJSON }
