import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, fireEvent, screen, cleanup } from "@testing-library/react"
import SelectorTematica from "./SelectorTematica"
import { ErrorAPI, generarTextoAPI } from "@/lib/api"

// Reemplazamos solo la llamada al backend: el test verifica la interfaz, no
// el servidor. ErrorAPI y aErrorAPI se mantienen reales (importOriginal).
vi.mock("@/lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api")>()),
  generarTextoAPI: vi.fn(),
}))

const TEMATICAS = ["historia", "ciencia"]

beforeEach(() => {
  vi.mocked(generarTextoAPI).mockReset()
  // jsdom no implementa matchMedia (lo usa MotorTipeo al montarse)
  window.matchMedia = vi.fn(() => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia
})

afterEach(() => {
  cleanup()
})

describe("SelectorTematica — accesibilidad", () => {
  it("agrupa los botones bajo el título 'elige una temática'", () => {
    render(<SelectorTematica tematicas={TEMATICAS} />)
    expect(screen.getByRole("group", { name: "elige una temática" })).toBeTruthy()
  })

  it("marca con aria-pressed la temática seleccionada", async () => {
    vi.mocked(generarTextoAPI).mockResolvedValue({ texto: "hola", tematica: "historia" })
    render(<SelectorTematica tematicas={TEMATICAS} />)

    const historia = screen.getByRole("button", { name: "historia" })
    const ciencia = screen.getByRole("button", { name: "ciencia" })
    expect(historia.getAttribute("aria-pressed")).toBe("false")

    fireEvent.click(historia)
    expect(historia.getAttribute("aria-pressed")).toBe("true")
    expect(ciencia.getAttribute("aria-pressed")).toBe("false")

    // Esperamos a que termine la "petición" para no dejar trabajo pendiente
    await screen.findByText("Texto sobre historia listo.")
  })

  it("anuncia la carga y luego que el texto está listo", async () => {
    vi.mocked(generarTextoAPI).mockResolvedValue({ texto: "hola", tematica: "ciencia" })
    render(<SelectorTematica tematicas={TEMATICAS} />)

    fireEvent.click(screen.getByRole("button", { name: "ciencia" }))
    expect(screen.getByText("Generando texto sobre ciencia...")).toBeTruthy()

    expect(await screen.findByText("Texto sobre ciencia listo.")).toBeTruthy()
  })

  it("muestra los errores con role='alert', con su mensaje y referencia", async () => {
    vi.mocked(generarTextoAPI).mockRejectedValue(
      new ErrorAPI("la IA no respondió.", "IA_NO_DISPONIBLE", "a1b2c3d4"),
    )
    render(<SelectorTematica tematicas={TEMATICAS} />)

    fireEvent.click(screen.getByRole("button", { name: "historia" }))

    const alerta = await screen.findByRole("alert")
    expect(alerta.textContent).toContain("la IA no respondió.")
    expect(alerta.textContent).toContain("referencia: a1b2c3d4")
  })
})

describe("SelectorTematica — errores inesperados", () => {
  it("un error que no viene de la API muestra un mensaje genérico, no el técnico", async () => {
    // Simulamos un bug del cliente. aErrorAPI lo escribe en la consola:
    // silenciamos esa salida para que no ensucie el resultado del test.
    const consola = vi.spyOn(console, "error").mockImplementation(() => {})
    vi.mocked(generarTextoAPI).mockRejectedValue(new TypeError("datos.choices is undefined"))
    render(<SelectorTematica tematicas={TEMATICAS} />)

    fireEvent.click(screen.getByRole("button", { name: "historia" }))

    const alerta = await screen.findByRole("alert")
    expect(alerta.textContent).toContain("ocurrió un error inesperado")
    expect(alerta.textContent).not.toContain("choices")
    consola.mockRestore()
  })
})
