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

  it("responde 503 si falla la base de datos o la IA", async () => {
    vi.mocked(obtenerUsuarioSesion).mockResolvedValue(USUARIO)
    vi.mocked(crearAlmacenRetos).mockReturnValue({
      buscar: vi.fn(async () => null),
      insertarSiNoExiste: vi.fn(),
    })
    vi.mocked(generarTexto).mockRejectedValue(new Error("Ollama no disponible"))

    const respuesta = await GET()

    expect(respuesta.status).toBe(503)
  })
})
