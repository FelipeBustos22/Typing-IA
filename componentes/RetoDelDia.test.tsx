import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, screen, cleanup, fireEvent } from "@testing-library/react"
import RetoDelDia from "./RetoDelDia"
import { ErrorAPI, obtenerRetoHoyAPI } from "@/lib/api"

// Solo reemplazamos la llamada al backend; ErrorAPI y aErrorAPI son los reales.
vi.mock("@/lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api")>()),
  obtenerRetoHoyAPI: vi.fn(),
}))
// La Server Action del login no se ejecuta en estos tests.
vi.mock("@/app/auth/acciones", () => ({ iniciarSesionConGithub: vi.fn() }))

beforeEach(() => {
  vi.mocked(obtenerRetoHoyAPI).mockReset()
})

afterEach(() => {
  cleanup()
})

describe("RetoDelDia — errores", () => {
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
