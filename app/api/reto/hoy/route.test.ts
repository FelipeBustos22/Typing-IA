// @vitest-environment node

import { describe, it, expect, vi, beforeEach } from "vitest"
import { GET } from "./route"
import { obtenerUsuarioSesion } from "@/lib/supabase/sesion"
import { crearAlmacenRetos } from "@/lib/supabase/retos"
import { crearAlmacenIntentos } from "@/lib/supabase/intentos"
import { generarTexto } from "@/lib/ollama"
import { crearAlmacenIntentosFalso } from "@/lib/pruebas/almacenes"

// Reemplazamos Supabase y la IA por versiones falsas: el test verifica
// las reglas del endpoint (quién puede ver qué), no los servicios.
vi.mock("@/lib/supabase/sesion", () => ({ obtenerUsuarioSesion: vi.fn() }))
vi.mock("@/lib/supabase/retos", () => ({ crearAlmacenRetos: vi.fn() }))
vi.mock("@/lib/supabase/intentos", () => ({ crearAlmacenIntentos: vi.fn() }))
vi.mock("@/lib/ollama", () => ({ generarTexto: vi.fn() }))

const USUARIO = { id: "abc", usuario: "octocat", avatarUrl: null }
const TEXTO_SECRETO = "Texto del día que nadie debe ver antes de empezar."

/** El reto de hoy ya existe en la base de datos. */
function retoGuardado() {
  vi.mocked(crearAlmacenRetos).mockReturnValue({
    buscar: vi.fn(async () => ({ tematica: "historia", texto: TEXTO_SECRETO })),
    insertarSiNoExiste: vi.fn(),
  })
}

beforeEach(() => {
  vi.mocked(obtenerUsuarioSesion).mockReset()
  vi.mocked(crearAlmacenRetos).mockReset()
  vi.mocked(crearAlmacenIntentos).mockReset()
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

  it("antes de empezar el intento devuelve los datos públicos, pero NO el texto", async () => {
    vi.mocked(obtenerUsuarioSesion).mockResolvedValue(USUARIO)
    retoGuardado()
    vi.mocked(crearAlmacenIntentos).mockReturnValue(crearAlmacenIntentosFalso().almacen)

    const respuesta = await GET()
    const cuerpo = await respuesta.text()
    const datos = JSON.parse(cuerpo)

    expect(respuesta.status).toBe(200)
    expect(datos).toMatchObject({ tematica: "historia", largo: TEXTO_SECRETO.length, intento: { estado: "sin_intento" } })
    expect(datos.numero).toBeGreaterThan(0)
    // Ni siquiera un trozo del texto viaja en la respuesta.
    expect(cuerpo).not.toContain("nadie debe ver")
    expect(generarTexto).not.toHaveBeenCalled()
  })

  it("con el intento en curso (recargó la página) sí devuelve el texto", async () => {
    // Fijamos el reloj: las 12:00 en Chile del 20 de diciembre. Así sabemos
    // qué fecha va a calcular el endpoint para "hoy".
    vi.useFakeTimers({ toFake: ["Date"] })
    vi.setSystemTime(new Date("2026-12-20T15:00:00Z"))

    vi.mocked(obtenerUsuarioSesion).mockResolvedValue(USUARIO)
    retoGuardado()
    const { almacen } = crearAlmacenIntentosFalso()
    // Empezó hace 20 segundos.
    await almacen.crearSiNoExiste("abc", "2026-12-20", "2026-12-20T14:59:40Z")
    vi.mocked(crearAlmacenIntentos).mockReturnValue(almacen)

    const datos = await (await GET()).json()

    expect(datos.intento).toEqual({ estado: "en_curso", texto: TEXTO_SECRETO, msTranscurridos: 20_000 })
    vi.useRealTimers()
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
