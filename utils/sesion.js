const NOMBRE_COOKIE = process.env.COOKIE_NOMBRE || "vecindex_token"
const DURACION_SESION = 60 * 60

const ES_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const esUuid = valor => typeof valor === "string" && ES_UUID.test(valor)

const secure = process.env.COOKIE_SECURE !== "false"
const sameSite = (process.env.COOKIE_SAMESITE || "none").toLowerCase()
if (sameSite === "none" && !secure) throw new Error("SameSite=none requiere una cookie segura")

const OPCIONES_COOKIE = Object.freeze({
    httpOnly: true,
    secure,
    sameSite,
    path: "/api",
    maxAge: DURACION_SESION * 1000
})

const opcionesCookie = () => ({ ...OPCIONES_COOKIE })

function leerToken(req) {
    const cabecera = req.headers.authorization || ""
    if (cabecera.startsWith("Bearer ")) {
        const token = cabecera.slice(7).trim()
        if (token) return { token, origen: "cabecera" }
    }
    if (process.env.COOKIE_ACTIVA !== "true") return null
    const cookie = req.cookies?.[NOMBRE_COOKIE]
    return cookie ? { token: cookie, origen: "cookie" } : null
}

const ponerCookie = (res, token) => res.cookie(NOMBRE_COOKIE, token, opcionesCookie())

function limpiarCookie(res) {
    const { maxAge, ...resto } = opcionesCookie()
    return res.clearCookie(NOMBRE_COOKIE, resto)
}

module.exports = { NOMBRE_COOKIE, DURACION_SESION, esUuid, opcionesCookie, leerToken, ponerCookie, limpiarCookie }
