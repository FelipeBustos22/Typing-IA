import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, screen, cleanup, fireEvent, act } from "@testing-library/react"
import RetoDelDia from "./RetoDelDia"
import { ErrorAPI, comenzarIntentoAPI, enviarResultadoAPI, obtenerFantasmasAPI, obtenerRetoHoyAPI } from "@/lib/api"
import type { EstadoIntento, IRetoHoy } from "@/types"

// Solo reemplazamos las llamadas al backend; ErrorAPI y aErrorAPI son los reales.
vi.mock("@/lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api")>()),
  obtenerRetoHoyAPI: vi.fn(),
  comenzarIntentoAPI: vi.fn(),
  enviarResultadoAPI: vi.fn(),
  obtenerFantasmasAPI: vi.fn(),
}))
// La Server Action del login no se ejecuta en estos tests.
vi.mock("@/app/auth/acciones", () => ({ iniciarSesionConGithub: vi.fn() }))
// useRouter necesita el router de Next.js, que no existe en los tests.
const refrescar = vi.fn()
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: refrescar }) }))
// Sin animación de números, para leer el valor final.
vi.mock("@/componentes/ContadorAnimado", () => ({
  default: ({ valor, decimales = 0 }: { valor: number; decimales?: number }) => valor.toFixed(decimales),
}))

const TEXTO = "hola"

function retoHoy(intento: EstadoIntento): IRetoHoy {
  return { fecha: "2026-12-20", numero: 2, tematica: "historia", largo: TEXTO.length, intento }
}

beforeEach(() => {
  vi.mocked(obtenerRetoHoyAPI).mockReset()
  vi.mocked(comenzarIntentoAPI).mockReset()
  vi.mocked(enviarResultadoAPI).mockReset()
  vi.mocked(obtenerFantasmasAPI).mockReset()
  refrescar.mockReset()
  // jsdom no implementa matchMedia (lo usa MotorTipeo al montarse)
  window.matchMedia = vi.fn(() => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe("RetoDelDia — intento oficial", () => {
  it("antes de empezar muestra el aviso con las reglas, sin el texto", async () => {
    vi.mocked(obtenerRetoHoyAPI).mockResolvedValue(retoHoy({ estado: "sin_intento" }))
    render(<RetoDelDia />)

    expect(await screen.findByRole("button", { name: "comenzar intento oficial" })).toBeTruthy()
    expect(screen.getByText(/un solo intento oficial/)).toBeTruthy()
    expect(screen.queryByLabelText("Campo de escritura")).toBeNull()
  })

  it("pide el texto al servidor recién al terminar la cuenta regresiva", async () => {
    vi.mocked(obtenerRetoHoyAPI).mockResolvedValue(retoHoy({ estado: "sin_intento" }))
    vi.mocked(comenzarIntentoAPI).mockResolvedValue({ estado: "en_curso", texto: TEXTO, msTranscurridos: 0 })
    render(<RetoDelDia />)
    const comenzar = await screen.findByRole("button", { name: "comenzar intento oficial" })

    // Reloj falso ANTES del clic: así la cuenta regresiva programa sus
    // segundos con él y podemos adelantarlos a voluntad.
    vi.useFakeTimers()
    fireEvent.click(comenzar)
    expect(screen.getByRole("status").textContent).toBe("3")

    // De a un segundo: cada "tic" se programa después de que React dibuja el
    // número anterior (dentro de act, que espera a que React termine).
    act(() => { vi.advanceTimersByTime(1000) })
    expect(screen.getByRole("status").textContent).toBe("2")
    act(() => { vi.advanceTimersByTime(1000) })
    expect(screen.getByRole("status").textContent).toBe("1")
    expect(comenzarIntentoAPI).not.toHaveBeenCalled()

    await act(async () => { vi.advanceTimersByTime(1000) })
    vi.useRealTimers()

    expect(comenzarIntentoAPI).toHaveBeenCalledTimes(1)
    expect(await screen.findByLabelText("Campo de escritura")).toBeTruthy()
  })

  it("al terminar envía las pulsaciones, muestra el resultado oficial y actualiza el ranking", async () => {
    vi.mocked(obtenerRetoHoyAPI).mockResolvedValue(retoHoy({ estado: "en_curso", texto: TEXTO, msTranscurridos: 0 }))
    vi.mocked(enviarResultadoAPI).mockResolvedValue({
      estado: "completado",
      texto: TEXTO,
      resultado: { wpm: 48, wpmBruto: 50, precision: 96.5, tiempo: 5, puesto: 2, participantes: 7 },
    })
    render(<RetoDelDia />)

    const input = await screen.findByLabelText("Campo de escritura")
    for (const tecla of TEXTO) fireEvent.input(input, { target: { value: tecla } })

    // Se envió el registro (4 pulsaciones), no un resultado calculado aquí.
    expect(enviarResultadoAPI).toHaveBeenCalledWith(
      "2026-12-20",
      [...TEXTO].map(tecla => expect.objectContaining({ tecla })),
    )
    expect(await screen.findByText("#2")).toBeTruthy()
    expect(screen.getByText(/de 7 en el ranking de hoy/)).toBeTruthy()
    expect(refrescar).toHaveBeenCalled()
  })

  it("con el intento ya completado muestra el resultado y permite practicar", async () => {
    vi.mocked(obtenerRetoHoyAPI).mockResolvedValue(retoHoy({
      estado: "completado",
      texto: TEXTO,
      resultado: { wpm: 48, wpmBruto: 50, precision: 75, tiempo: 5, puesto: null, participantes: 3 },
    }))
    render(<RetoDelDia />)

    vi.mocked(obtenerFantasmasAPI).mockResolvedValue({ tuyo: null, lider: null })
    expect(await screen.findByText(/no entraste al ranking/)).toBeTruthy()

    fireEvent.click(screen.getByRole("button", { name: /jugar de nuevo/ }))
    expect(screen.getByText(/práctica · no cuenta para el ranking/)).toBeTruthy()
    expect(await screen.findByLabelText("Campo de escritura")).toBeTruthy()
    // Sin fantasmas disponibles no se muestra el selector.
    expect(screen.queryByRole("group", { name: "fantasma" })).toBeNull()
  })

  it("en la práctica ofrece los fantasmas y elige el #1 por defecto", async () => {
    vi.mocked(obtenerRetoHoyAPI).mockResolvedValue(retoHoy({
      estado: "completado",
      texto: TEXTO,
      resultado: { wpm: 48, wpmBruto: 50, precision: 96, tiempo: 5, puesto: 2, participantes: 2 },
    }))
    const pulsaciones = [...TEXTO].map((tecla, i) => ({ t: 500 + i * 200, tecla }))
    vi.mocked(obtenerFantasmasAPI).mockResolvedValue({
      tuyo: { usuario: "yo", avatarUrl: null, wpm: 48, precision: 96, pulsaciones },
      lider: { usuario: "luis", avatarUrl: null, wpm: 70, precision: 99, pulsaciones },
    })
    render(<RetoDelDia />)
    fireEvent.click(await screen.findByRole("button", { name: /jugar de nuevo/ }))

    const lider = await screen.findByRole("button", { name: "#1 luis · 70 wpm" })
    expect(lider.getAttribute("aria-pressed")).toBe("true")
    expect(screen.getByRole("button", { name: "tu intento oficial · 48 wpm" }).getAttribute("aria-pressed")).toBe("false")
    // El fantasma ya aparece en la primera letra, junto a tu cursor.
    expect(document.querySelector("[data-fantasma]")?.textContent).toBe("h")

    fireEvent.click(screen.getByRole("button", { name: "nadie" }))
    expect(document.querySelector("[data-fantasma]")).toBeNull()
  })

  it("si no se pueden cargar los fantasmas, deja practicar igual", async () => {
    vi.mocked(obtenerRetoHoyAPI).mockResolvedValue(retoHoy({
      estado: "completado",
      texto: TEXTO,
      resultado: { wpm: 48, wpmBruto: 50, precision: 96, tiempo: 5, puesto: 1, participantes: 1 },
    }))
    vi.mocked(obtenerFantasmasAPI).mockRejectedValue(new ErrorAPI("no hay conexión con el servidor."))
    render(<RetoDelDia />)
    fireEvent.click(await screen.findByRole("button", { name: /jugar de nuevo/ }))

    expect(await screen.findByText(/no se pudieron cargar los fantasmas/)).toBeTruthy()
    expect(screen.getByLabelText("Campo de escritura")).toBeTruthy()
  })

  it("si falla el envío, permite reenviar el mismo registro", async () => {
    vi.mocked(obtenerRetoHoyAPI).mockResolvedValue(retoHoy({ estado: "en_curso", texto: TEXTO, msTranscurridos: 0 }))
    vi.mocked(enviarResultadoAPI)
      .mockRejectedValueOnce(new ErrorAPI("no hay conexión con el servidor."))
      .mockReturnValueOnce(new Promise(() => {})) // el reenvío queda "verificando"
    render(<RetoDelDia />)

    const input = await screen.findByLabelText("Campo de escritura")
    for (const tecla of TEXTO) fireEvent.input(input, { target: { value: tecla } })

    expect((await screen.findByRole("alert")).textContent).toContain("no la recargues")
    fireEvent.click(screen.getByRole("button", { name: "reenviar" }))

    expect(enviarResultadoAPI).toHaveBeenCalledTimes(2)
    expect(vi.mocked(enviarResultadoAPI).mock.calls[1]).toEqual(vi.mocked(enviarResultadoAPI).mock.calls[0])
  })
})

describe("RetoDelDia — errores al cargar", () => {
  it("con la sesión vencida ofrece entrar con GitHub en vez de reintentar", async () => {
    vi.mocked(obtenerRetoHoyAPI).mockRejectedValue(
      new ErrorAPI("tu sesión no está iniciada o expiró.", "SIN_SESION"),
    )
    render(<RetoDelDia />)

    const alerta = await screen.findByRole("alert")
    expect(alerta.textContent).toContain("tu sesión no está iniciada o expiró.")
    expect(screen.getByRole("button", { name: "entrar con GitHub" })).toBeTruthy()
    expect(screen.queryByRole("button", { name: "reintentar" })).toBeNull()
  })

  it("con un error del servidor muestra la referencia y permite reintentar", async () => {
    vi.mocked(obtenerRetoHoyAPI)
      .mockRejectedValueOnce(new ErrorAPI("hubo un problema.", "RETO_NO_DISPONIBLE", "a1b2c3d4"))
      .mockReturnValueOnce(new Promise(() => {})) // el reintento queda "cargando"
    render(<RetoDelDia />)

    const alerta = await screen.findByRole("alert")
    expect(alerta.textContent).toContain("referencia: a1b2c3d4")

    fireEvent.click(screen.getByRole("button", { name: "reintentar" }))

    expect(obtenerRetoHoyAPI).toHaveBeenCalledTimes(2)
    expect(await screen.findByText("cargando el reto de hoy...")).toBeTruthy()
  })
})
