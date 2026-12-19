import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, fireEvent, screen, cleanup } from "@testing-library/react"
import SelectorTematica from "./SelectorTematica"
import { generarTextoAPI } from "@/lib/api"

// Reemplazamos el cliente de la API: el test verifica la interfaz, no el backend.
vi.mock("@/lib/api", () => ({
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

  it("muestra los errores con role='alert'", async () => {
    vi.mocked(generarTextoAPI).mockRejectedValue(new Error("Ollama no disponible"))
    render(<SelectorTematica tematicas={TEMATICAS} />)

    fireEvent.click(screen.getByRole("button", { name: "historia" }))

    const alerta = await screen.findByRole("alert")
    expect(alerta.textContent).toContain("Ollama no disponible")
  })
})
