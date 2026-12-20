// @vitest-environment node

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { POST } from "./route"
import { obtenerUsuarioSesion } from "@/lib/supabase/sesion"
import { crearAlmacenRetos } from "@/lib/supabase/retos"
import { crearAlmacenIntentos } from "@/lib/supabase/intentos"
import { crearAlmacenIntentosFalso } from "@/lib/pruebas/almacenes"

vi.mock("@/lib/supabase/sesion", () => ({ obtenerUsuarioSesion: vi.fn() }))
vi.mock("@/lib/supabase/retos", () => ({ crearAlmacenRetos: vi.fn() }))
vi.mock("@/lib/supabase/intentos", () => ({ crearAlmacenIntentos: vi.fn() }))
vi.mock("@/lib/ollama", () => ({ generarTexto: vi.fn() }))

const USUARIO = { id: "abc", usuario: "octocat", avatarUrl: null }

beforeEach(() => {
  vi.mocked(obtenerUsuarioSesion).mockReset()
  vi.mocked(crearAlmacenIntentos).mockReset()
  vi.mocked(crearAlmacenRetos).mockReturnValue({
    buscar: vi.fn(async () => ({ tematica: "historia", texto: "hola mundo" })),
    insertarSiNoExiste: vi.fn(),
  })
  // 12:00 en Chile del 20 de diciembre
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date("2026-12-20T15:00:00Z"))
})

afterEach(() => {
  vi.useRealTimers()
})

describe("POST /api/reto/intento", () => {
  it("sin sesión responde 401 y no crea nada", async () => {
    vi.mocked(obtenerUsuarioSesion).mockResolvedValue(null)

    const respuesta = await POST()

    expect(respuesta.status).toBe(401)
    expect(crearAlmacenIntentos).not.toHaveBeenCalled()
  })

  it("empieza el intento: guarda la hora del servidor y entrega el texto", async () => {
    vi.mocked(obtenerUsuarioSesion).mockResolvedValue(USUARIO)
    const { almacen, filas } = crearAlmacenIntentosFalso()
    vi.mocked(crearAlmacenIntentos).mockReturnValue(almacen)

    const datos = await (await POST()).json()

    expect(datos).toEqual({ estado: "en_curso", texto: "hola mundo", msTranscurridos: 0 })
    expect(filas.get("abc|2026-12-20")?.iniciadoEn).toBe("2026-12-20T15:00:00.000Z")
  })

  it("un segundo POST (recarga) no reinicia el reloj", async () => {
    vi.mocked(obtenerUsuarioSesion).mockResolvedValue(USUARIO)
    const { almacen } = crearAlmacenIntentosFalso()
    vi.mocked(crearAlmacenIntentos).mockReturnValue(almacen)
    await POST()

    vi.setSystemTime(new Date("2026-12-20T15:00:45Z"))
    const datos = await (await POST()).json()

    expect(datos.msTranscurridos).toBe(45_000)
  })
})
