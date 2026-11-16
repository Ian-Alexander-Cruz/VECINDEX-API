const bcrypt = require("bcryptjs")
const RepresentanteModel = require("../modelo/representante_modelo")
const validaciones = require("../validaciones")

const COSTO_HASH = 10

const idValido = valor => /^\d+$/.test(valor) && Number(valor) >= 1 && Number(valor) <= 2147483647

