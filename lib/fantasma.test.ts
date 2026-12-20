import { describe, it, expect } from "vitest"
import { calcularRecorrido, diferenciaConFantasma, posicionFantasma } from "./fantasma"
import { TECLA_BORRAR } from "./motor"

// "hola" escrito con un error corregido: h, o, x (error), borrar, l, a
const REGISTRO = [
  { t: 800, tecla: "h" },
  { t: 1000, tecla: "o" },
  { t: 1200, tecla: "x" },
  { t: 1500, tecla: TECLA_BORRAR },
  { t: 1700, tecla: "l" },
  { t: 1900, tecla: "a" },
]

describe("calcularRecorrido", () => {
  it("cuenta el tiempo desde la primera tecla, no desde que apareció el texto", () => {
    const recorrido = calcularRecorrido("hola", REGISTRO)

    expect(recorrido.tiempos).toEqual([0, 200, 400, 700, 900, 1100])
    expect(recorrido.duracionMs).toBe(1100)
  })

  it("la posición sigue las reglas del motor, borrados incluidos", () => {
    expect(calcularRecorrido("hola", REGISTRO).posiciones).toEqual([1, 2, 3, 2, 3, 4])
  })

  it("calcula sus cifras desde la primera tecla, igual que tu práctica", () => {
    // 4 letras correctas en 1.1 s → (4 / 5) palabras / (1.1 / 60) min ≈ 44 wpm.
    // 5 teclas de letra con 1 error → 80 % de precisión.
    expect(calcularRecorrido("hola", REGISTRO).resultados).toEqual({
      wpm: 44, wpmBruto: 44, precision: 80, tiempo: 1.1,
    })
  })

  it("sin pulsaciones queda vacío", () => {
    expect(calcularRecorrido("hola", [])).toMatchObject({ tiempos: [], posiciones: [], duracionMs: 0 })
  })
})

describe("posicionFantasma", () => {
  const recorrido = calcularRecorrido("hola", REGISTRO)

  it("al empezar ya escribió su primera tecla (arranca junto contigo)", () => {
    expect(posicionFantasma(recorrido, 0)).toBe(1)
  })

  it("entre dos pulsaciones queda en la anterior", () => {
    expect(posicionFantasma(recorrido, 450)).toBe(3)  // escribió la "x"
    expect(posicionFantasma(recorrido, 750)).toBe(2)  // la borró
  })

  it("después de su última tecla queda al final", () => {
    expect(posicionFantasma(recorrido, 99_999)).toBe(4)
  })

  it("antes de empezar está al principio", () => {
    expect(posicionFantasma(recorrido, -50)).toBe(0)
    expect(posicionFantasma(calcularRecorrido("hola", []), 500)).toBe(0)
  })
})

describe("diferenciaConFantasma", () => {
  const recorrido = calcularRecorrido("hola", REGISTRO) // 1.1 s

  it("negativa si fuiste más rápido, positiva si no", () => {
    expect(diferenciaConFantasma(0.8, recorrido)).toBe(-0.3)
    expect(diferenciaConFantasma(2, recorrido)).toBe(0.9)
  })
})
