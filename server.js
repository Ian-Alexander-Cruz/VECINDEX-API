require("dotenv").config()
const express = require("express")
const usuarioRuta = require("./rutas/usuario_ruta")
const habitanteRuta = require("./rutas/habitante_ruta")
const representanteRuta = require("./rutas/representante_ruta")
const administradorRuta = require("./rutas/administrador_ruta")
const comunidadRuta = require("./rutas/comunidad_ruta")
const integranteRuta = require("./rutas/integrante_ruta")
const mapaRuta = require("./rutas/mapa_ruta")
const publicacionRuta = require("./rutas/publicacion_ruta")
const eventoRuta = require("./rutas/evento_ruta")
const encuestaRuta = require("./rutas/encuesta_ruta")
const peticionRuta = require("./rutas/peticion_ruta")
const cors = require("cors")
const cookieParser = require("cookie-parser")

const app = express()
const PORT = process.env.PORT || 4000

app.set("trust proxy", 1)
app.use(cors({ origin: true, credentials: true}))
app.use(express.json())
app.use(cookieParser())

app.use((req, res, next) => {
    req.body ??= {}
    next()
})

app.get("/", (req, res) => {
    res.json({ mensaje: "API de VECINDEX funcionando correctamente" })
})

app.use("/api/usuario", usuarioRuta)
app.use("/api/habitante", habitanteRuta)
app.use("/api/representante", representanteRuta)
app.use("/api/administrador", administradorRuta)
app.use("/api/comunidad", comunidadRuta)
app.use("/api/integrante", integranteRuta)
app.use("/api/mapa", mapaRuta)
app.use("/api/publicacion", publicacionRuta)
app.use("/api/evento", eventoRuta)
app.use("/api/encuesta", encuestaRuta)
app.use("/api/peticion", peticionRuta)


app.use((req, res) => {
    res.status(404).json({ error: "Ruta no encontrada" })
})


app.use((error, req, res, next) => {
    if (error.type === "entity.parse.failed") return res.status(400).json({ error: "El cuerpo de la petición no es un JSON válido" })
    console.error(error)
    res.status(500).json({ error: "Ocurrió un error interno, intenta de nuevo" })
})

app.listen(PORT, () => {
    console.log(`Servidor escuchando en el puerto ${PORT}`)
})