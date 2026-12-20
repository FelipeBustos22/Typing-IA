import { describe, it, expect } from "vitest"
import { verificarIntento } from "./verificacion"
import { TECLA_BORRAR, type IPulsacion } from "./motor"

const TEXTO = "hola mundo" // 10 caracteres = 2 "palabras" estándar

/** Registro de alguien que escribe el texto sin errores, una tecla cada `intervalo` ms. */
function escribirPerfecto(texto: string, intervalo = 300): IPulsacion[] {
  return [...texto].map((tecla, i) => ({ t: 1000 + i * intervalo, tecla }))
}

describe("verificarIntento — intentos válidos", () => {
  it("calcula el resultado con el tiempo del servidor, no el del registro", () => {
    // El registro dura ~3,7 s, pero el servidor midió 12 s (incluye leer el
    // texto antes de empezar y la red). Vale el del servidor.
    const verificacion = verificarIntento(TEXTO, escribirPerfecto(TEXTO), 12_000)

    // 2 palabras en 12 s → 10 wpm
    expect(verificacion).toEqual({
      valido: true,
      resultado: { wpm: 10, wpmBruto: 10, precision: 100, tiempo: 12 },
    })
  })

  it("los errores corregidos bajan la precisión, no el wpm", () => {
    const registro: IPulsacion[] = [
      { t: 100, tecla: "h" },
      { t: 200, tecla: "x" },          // error
      { t: 300, tecla: TECLA_BORRAR }, // lo corrige
      ...escribirPerfecto("ola mundo").map(p => ({ ...p, t: p.t + 300 })),
    ]

    const verificacion = verificarIntento(TEXTO, registro, 12_000)

    expect(verificacion.valido && verificacion.resultado.wpm).toBe(10)
    expect(verificacion.valido && verificacion.resultado.precision).toBe(90.9)
  })
})

describe("verificarIntento — trampas y errores rechazados", () => {
  it("rechaza un registro que no completa el texto", () => {
    const verificacion = verificarIntento(TEXTO, escribirPerfecto("hola"), 12_000)
    expect(verificacion).toEqual({ valido: false, motivo: "el registro no completa el texto." })
  })

  it("rechaza un registro desordenado", () => {
    const registro = escribirPerfecto(TEXTO)
    registro[3] = { t: 50, tecla: "a" } // vuelve atrás en el tiempo

    expect(verificarIntento(TEXTO, registro, 12_000).valido).toBe(false)
  })

  it("rechaza un registro que dura más que el tiempo real (más el margen)", () => {
    // El registro dice 1 s + 9 × 300 ms = 3,7 s, pero el servidor solo vio 1 s.
    const verificacion = verificarIntento(TEXTO, escribirPerfecto(TEXTO), 1_000)
    expect(verificacion).toEqual({
      valido: false,
      motivo: "el registro dura más que el tiempo real del intento.",
    })
  })

  it("acepta una diferencia pequeña de reloj (dentro del margen)", () => {
    // Registro de 3,7 s, servidor 3 s: 0,7 s de diferencia < 2 s de margen.
    expect(verificarIntento(TEXTO, escribirPerfecto(TEXTO), 3_000).valido).toBe(true)
  })

  it("rechaza una velocidad sobrehumana", () => {
    // 200 caracteres en 6 s → 400 wpm. Las pulsaciones van cada 10 ms.
    const textoLargo = "a".repeat(200)
    const registro = [...textoLargo].map((tecla, i) => ({ t: i * 10, tecla }))

    expect(verificarIntento(textoLargo, registro, 6_000)).toEqual({
      valido: false,
      motivo: "la velocidad supera lo humanamente posible.",
    })
  })

  it("rechaza un intento enviado después del tiempo máximo", () => {
    const verificacion = verificarIntento(TEXTO, escribirPerfecto(TEXTO), 11 * 60_000)
    expect(verificacion).toEqual({ valido: false, motivo: "se agotó el tiempo máximo del intento." })
  })
})
