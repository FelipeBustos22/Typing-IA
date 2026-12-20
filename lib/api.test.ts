import { describe, it, expect, vi, afterEach } from "vitest"
import { ErrorAPI, aErrorAPI, obtenerRetoHoyAPI } from "./api"

// Reemplazamos fetch (la función global del navegador) por una falsa en cada
// test: así simulamos qué responde el servidor sin levantar ninguno.
function simularFetch(implementacion: () => Promise<Response>) {
  vi.stubGlobal("fetch", vi.fn(implementacion))
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("cliente de la API — respuestas correctas", () => {
  it("devuelve el JSON de la respuesta", async () => {
    const reto = { fecha: "2026-12-20", numero: 2, tematica: "historia", texto: "Hola." }
    simularFetch(async () => Response.json(reto))

    await expect(obtenerRetoHoyAPI()).resolves.toEqual(reto)
  })
})

describe("cliente de la API — errores", () => {
  it("un error de nuestra API trae su mensaje, código y referencia", async () => {
    simularFetch(async () =>
      Response.json(
        { error: "hubo un problema al preparar el texto del día.", codigo: "RETO_NO_DISPONIBLE", referencia: "a1b2c3d4" },
        { status: 503 },
      ),
    )

    const error = await obtenerRetoHoyAPI().catch((e: unknown) => e)

    expect(error).toBeInstanceOf(ErrorAPI)
    expect((error as ErrorAPI).message).toBe("hubo un problema al preparar el texto del día.")
    expect((error as ErrorAPI).codigo).toBe("RETO_NO_DISPONIBLE")
    expect((error as ErrorAPI).referencia).toBe("a1b2c3d4")
  })

  it("una respuesta que no es JSON (página de error de la plataforma) da un mensaje genérico", async () => {
    simularFetch(async () => new Response("<html>504 Gateway Timeout</html>", { status: 504 }))

    const error = (await obtenerRetoHoyAPI().catch((e: unknown) => e)) as ErrorAPI

    expect(error.message).toContain("error inesperado")
    expect(error.message).not.toContain("Unexpected token")
    expect(error.codigo).toBeNull()
  })

  it("sin conexión (fetch lanza) avisa que no hay conexión", async () => {
    simularFetch(async () => { throw new TypeError("Failed to fetch") })

    const error = (await obtenerRetoHoyAPI().catch((e: unknown) => e)) as ErrorAPI

    expect(error.message).toContain("no hay conexión")
    expect(error.message).not.toContain("Failed to fetch")
  })
})

describe("aErrorAPI", () => {
  it("deja pasar un ErrorAPI tal cual", () => {
    const original = new ErrorAPI("mensaje", "SIN_SESION")
    expect(aErrorAPI(original)).toBe(original)
  })

  it("convierte cualquier otro error en el mensaje genérico", () => {
    const consola = vi.spyOn(console, "error").mockImplementation(() => {})

    const resultado = aErrorAPI(new TypeError("x is undefined"))

    expect(resultado.message).toContain("error inesperado")
    expect(consola).toHaveBeenCalled() // el detalle queda en la consola del navegador
    consola.mockRestore()
  })
})
