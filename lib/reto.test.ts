import { describe, it, expect, vi } from "vitest"
import {
  calcularFechaReto,
  calcularNumeroReto,
  calcularTematicaReto,
  formatearFechaReto,
  obtenerRetoDelDia,
  type IAlmacenRetos,
} from "./reto"

describe("calcularFechaReto", () => {
  it("usa la fecha de Chile, no la de UTC", () => {
    // 02:30 UTC del 20 de diciembre = 23:30 del 19 en Chile (UTC-3 en verano)
    expect(calcularFechaReto(new Date("2026-12-20T02:30:00Z"))).toBe("2026-12-19")
  })

  it("cambia de día a la medianoche de Chile", () => {
    // 03:30 UTC del 20 de diciembre = 00:30 del 20 en Chile
    expect(calcularFechaReto(new Date("2026-12-20T03:30:00Z"))).toBe("2026-12-20")
  })

  it("respeta el horario de invierno (UTC-4)", () => {
    // 03:30 UTC del 15 de julio = 23:30 del 14 en Chile
    expect(calcularFechaReto(new Date("2026-07-15T03:30:00Z"))).toBe("2026-07-14")
  })
})

describe("calcularNumeroReto", () => {
  it("el día de inicio es el reto #1", () => {
    expect(calcularNumeroReto("2026-12-19")).toBe(1)
  })

  it("cuenta días aunque cambie el mes o el año", () => {
    expect(calcularNumeroReto("2026-12-25")).toBe(7)
    expect(calcularNumeroReto("2027-01-01")).toBe(14)
  })
})

describe("calcularTematicaReto", () => {
  it("rota por las temáticas, una por día", () => {
    expect(calcularTematicaReto("2026-12-19")).toBe("programación") // #1
    expect(calcularTematicaReto("2026-12-20")).toBe("historia")     // #2
    expect(calcularTematicaReto("2026-12-23")).toBe("literatura")   // #5
    expect(calcularTematicaReto("2026-12-24")).toBe("programación") // #6: vuelve a empezar
  })
})

// ─── obtenerRetoDelDia con un almacén falso en memoria ───────────────────────

function crearAlmacenFalso(inicial: Record<string, { tematica: string; texto: string }> = {}) {
  const datos = { ...inicial }
  const almacen: IAlmacenRetos = {
    buscar: vi.fn(async (fecha: string) => datos[fecha] ?? null),
    insertarSiNoExiste: vi.fn(async ({ fecha, tematica, texto }) => {
      if (!datos[fecha]) datos[fecha] = { tematica, texto }
    }),
  }
  return { almacen, datos }
}

describe("obtenerRetoDelDia", () => {
  it("si el reto ya existe, lo devuelve sin llamar a la IA", async () => {
    const { almacen } = crearAlmacenFalso({
      "2026-12-20": { tematica: "historia", texto: "Texto guardado." },
    })
    const generar = vi.fn()

    const reto = await obtenerRetoDelDia("2026-12-20", almacen, generar)

    expect(reto).toEqual({ fecha: "2026-12-20", numero: 2, tematica: "historia", texto: "Texto guardado." })
    expect(generar).not.toHaveBeenCalled()
  })

  it("si no existe, lo genera con la temática del día y lo guarda", async () => {
    const { almacen, datos } = crearAlmacenFalso()
    const generar = vi.fn(async (tematica: string) => `Texto sobre ${tematica}.`)

    const reto = await obtenerRetoDelDia("2026-12-20", almacen, generar)

    expect(generar).toHaveBeenCalledWith("historia")
    expect(reto.texto).toBe("Texto sobre historia.")
    expect(datos["2026-12-20"]).toEqual({ tematica: "historia", texto: "Texto sobre historia." })
  })

  it("si otra visita lo creó al mismo tiempo, devuelve el texto guardado y no el propio", async () => {
    const { almacen, datos } = crearAlmacenFalso()
    // Simula la carrera: mientras esta petición genera su texto, otra
    // petición guarda el suyo primero.
    const generar = vi.fn(async () => {
      datos["2026-12-20"] = { tematica: "historia", texto: "Texto de la otra visita." }
      return "Texto de esta visita."
    })

    const reto = await obtenerRetoDelDia("2026-12-20", almacen, generar)

    expect(reto.texto).toBe("Texto de la otra visita.")
  })

  it("si la IA falla, no guarda nada y propaga el error", async () => {
    const { almacen, datos } = crearAlmacenFalso()
    const generar = vi.fn(async () => { throw new Error("Ollama no disponible") })

    await expect(obtenerRetoDelDia("2026-12-20", almacen, generar)).rejects.toThrow("Ollama no disponible")
    expect(datos).toEqual({})
  })
})

describe("formatearFechaReto", () => {
  it("muestra la fecha en español sin correrse de día", () => {
    expect(formatearFechaReto("2026-12-19")).toBe("19 de diciembre")
    expect(formatearFechaReto("2027-01-01")).toBe("1 de enero")
  })
})
