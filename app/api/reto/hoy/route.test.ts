// @vitest-environment node

import { describe, it, expect, vi, beforeEach } from "vitest"
import { GET } from "./route"
import { obtenerUsuarioSesion } from "@/lib/supabase/sesion"
import { crearAlmacenRetos } from "@/lib/supabase/retos"
import { generarTexto } from "@/lib/ollama"

// Reemplazamos Supabase y la IA por versiones falsas: el test verifica
// las reglas del endpoint (quién puede ver el texto), no los servicios.
vi.mock("@/lib/supabase/sesion", () => ({ obtenerUsuarioSesion: vi.fn() }))
vi.mock("@/lib/supabase/retos", () => ({ crearAlmacenRetos: vi.fn() }))
vi.mock("@/lib/ollama", () => ({ generarTexto: vi.fn() }))

const USUARIO = { id: "abc", usuario: "octocat", avatarUrl: null }

beforeEach(() => {
  vi.mocked(obtenerUsuarioSesion).mockReset()
  vi.mocked(crearAlmacenRetos).mockReset()
  vi.mocked(generarTexto).mockReset()
})

describe("GET /api/reto/hoy", () => {
  it("sin sesión responde 401 y no toca la base de datos ni la IA", async () => {
    vi.mocked(obtenerUsuarioSesion).mockResolvedValue(null)

    const respuesta = await GET()

    expect(respuesta.status).toBe(401)
    expect((await respuesta.json()).codigo).toBe("SIN_SESION")
    expect(crearAlmacenRetos).not.toHaveBeenCalled()
    expect(generarTexto).not.toHaveBeenCalled()
  })

  it("con sesión devuelve el reto guardado", async () => {
    vi.mocked(obtenerUsuarioSesion).mockResolvedValue(USUARIO)
    vi.mocked(crearAlmacenRetos).mockReturnValue({
      buscar: vi.fn(async () => ({ tematica: "historia", texto: "Texto del día." })),
      insertarSiNoExiste: vi.fn(),
    })

    const respuesta = await GET()
    const datos = await respuesta.json()

    expect(respuesta.status).toBe(200)
    expect(datos.texto).toBe("Texto del día.")
    expect(datos.numero).toBeGreaterThan(0)
    expect(generarTexto).not.toHaveBeenCalled()
  })

  it("responde 503 si falla la IA, sin mostrar el detalle interno", async () => {
    const consola = vi.spyOn(console, "error").mockImplementation(() => {})
    vi.mocked(obtenerUsuarioSesion).mockResolvedValue(USUARIO)
    vi.mocked(crearAlmacenRetos).mockReturnValue({
      buscar: vi.fn(async () => null),
      insertarSiNoExiste: vi.fn(),
    })
    vi.mocked(generarTexto).mockRejectedValue(new Error("Groq respondió con error: 401"))

    const respuesta = await GET()
    const datos = await respuesta.json()

    expect(respuesta.status).toBe(503)
    expect(datos.codigo).toBe("RETO_NO_DISPONIBLE")
    expect(datos.error).not.toContain("Groq")
    // La referencia que ve el usuario es la misma que quedó en el registro.
    expect(datos.referencia).toMatch(/^[0-9a-f]{8}$/)
    expect(consola).toHaveBeenCalledWith(
      expect.stringContaining(datos.referencia),
      expect.any(Error),
    )
    consola.mockRestore()
  })

  it("responde 503 si falla la base de datos, sin mostrar el detalle interno", async () => {
    const consola = vi.spyOn(console, "error").mockImplementation(() => {})
    vi.mocked(obtenerUsuarioSesion).mockResolvedValue(USUARIO)
    vi.mocked(crearAlmacenRetos).mockReturnValue({
      // El error real que vimos al probar con la clave secreta incompleta.
      buscar: vi.fn(async () => { throw new Error("No se pudo leer el reto: Invalid API key") }),
      insertarSiNoExiste: vi.fn(),
    })

    const respuesta = await GET()
    const datos = await respuesta.json()

    expect(respuesta.status).toBe(503)
    expect(datos.error).not.toContain("Invalid API key")
    expect(generarTexto).not.toHaveBeenCalled()
    consola.mockRestore()
  })
})
