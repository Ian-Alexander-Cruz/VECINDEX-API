const multer = require("multer")
const { REGEX } = require("../validaciones")

const LIMITE_CONSTANCIA = 5 * 1024 * 1024

const subida = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: LIMITE_CONSTANCIA, files: 1 },
    fileFilter: (req, file, cb) => {
        if (REGEX.documento.test(file.originalname)) return cb(null, true)
        const error = new Error("Formato de constancia no válido")
        error.code = "FORMATO_INVALIDO"
        cb(error)
    }
})

function recibirConstancia(req, res, next) {
    subida.single("constancia")(req, res, error => {
        if (!error) return next()
        if (error.code === "LIMIT_FILE_SIZE") return res.status(400).json({ error: "La constancia no puede exceder 5 MB" })
        if (error.code === "FORMATO_INVALIDO") return res.status(400).json({ error: "El documento de constancia tiene un formato no válido" })
        if (error.code === "LIMIT_UNEXPECTED_FILE" || error.code === "LIMIT_FILE_COUNT") return res.status(400).json({ error: "Solo se permite una constancia en el campo constancia" })
        console.error(error)
        res.status(400).json({ error: "No se pudo procesar la constancia" })
    })
}

module.exports = { recibirConstancia, LIMITE_CONSTANCIA }
