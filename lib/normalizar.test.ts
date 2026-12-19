import { describe, it, expect } from "vitest"
import { normalizarTexto } from "./normalizar"

describe("normalizarTexto", () => {
  it("convierte comillas tipográficas en comillas de teclado", () => {
    expect(normalizarTexto("Dijo “hola” y luego «adiós», es ‘raro’"))
      .toBe(`Dijo "hola" y luego "adiós", es 'raro'`)
  })

  it("convierte rayas y guiones largos en guion normal", () => {
    expect(normalizarTexto("El código —bien escrito— funciona – siempre"))
      .toBe("El código -bien escrito- funciona - siempre")
  })

  it("convierte el carácter … en tres puntos", () => {
    expect(normalizarTexto("Y entonces…")).toBe("Y entonces...")
  })

  it("une letras con tilde que vienen separadas (Unicode NFC)", () => {
    // "e" + tilde combinable (U+0301) → "é" como un solo carácter
    const separado = "cafe\u0301"
    const resultado = normalizarTexto(separado)
    expect(resultado).toBe("café")
    expect(resultado.length).toBe(4)
  })

  it("convierte saltos de línea, tabs y espacios dobles en un solo espacio", () => {
    expect(normalizarTexto("  Primera frase.\n\nSegunda\tfrase.   Tercera.  "))
      .toBe("Primera frase. Segunda frase. Tercera.")
  })

  it("convierte espacios especiales (no separables) en espacios normales", () => {
    expect(normalizarTexto("100\u00A0km y 5\u202Fm")).toBe("100 km y 5 m")
  })

  it("elimina caracteres invisibles de ancho cero", () => {
    expect(normalizarTexto("pro\u200Bgra\uFEFFmación")).toBe("programación")
  })

  it("elimina restos de markdown", () => {
    expect(normalizarTexto("La **ciencia** usa `datos`")).toBe("La ciencia usa datos")
  })

  it("quita una introducción en su propia línea que termina en dos puntos", () => {
    expect(normalizarTexto("Aquí tienes un párrafo sobre historia:\n\nLa historia es larga."))
      .toBe("La historia es larga.")
  })

  it("no quita dos puntos que forman parte del párrafo", () => {
    expect(normalizarTexto("Hay dos tipos: rápidos y lentos."))
      .toBe("Hay dos tipos: rápidos y lentos.")
  })

  it("quita comillas que envuelven todo el párrafo", () => {
    expect(normalizarTexto("“La filosofía nace del asombro.”"))
      .toBe("La filosofía nace del asombro.")
  })

  it("no quita comillas si hay citas dentro del párrafo", () => {
    const texto = `"Pienso" dijo, y luego "luego existo"`
    expect(normalizarTexto(texto)).toBe(texto)
  })

  it("conserva los caracteres propios del español", () => {
    const texto = "¿Qué año fue? ¡Pingüino! Ñandú, acción."
    expect(normalizarTexto(texto)).toBe(texto)
  })

  it("devuelve string vacío si solo había espacios", () => {
    expect(normalizarTexto(" \n\t ")).toBe("")
  })
})
