// @vitest-environment node

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { GET } from "./route"
import { obtenerUsuarioSesion } from "@/lib/supabase/sesion"
import { crearAlmacenRetos } from "@/lib/supabase/retos"
import { crearAlmacenIntentos } from "@/lib/supabase/intentos"
import { crearAlmacenIntentosFalso, escribirTexto } from "@/lib/pruebas/almacenes"
import { finalizarIntento } from "@/lib/intentos"

vi.mock("@/lib/supabase/sesion", () => ({ obtenerUsuarioSesion: vi.fn() }))
vi.mock("@/lib/supabase/retos", () => ({ crearAlmacenRetos: vi.fn() }))
vi.mock("@/lib/supabase/intentos", () => ({ crearAlmacenIntentos: vi.fn() }))
vi.mock("@/lib/ollama", () => ({ generarTexto: vi.fn() }))

const FECHA = "2026-12-20"
const TEXTO = "hola mundo"

let falso: ReturnType<typeof crearAlmacenIntentosFalso>

/** Un jugador que hace su intento oficial completo. */
async function jugar(usuarioId: string, segundos: number) {
  await falso.almacen.crearSiNoExiste(usuarioId, FECHA, "2026-12-20T14:00:00Z")
  const fin = new Date(Date.parse("2026-12-20T14:00:00Z") + segundos * 1000)
  await finalizarIntento(usuarioId, { fecha: FECHA, numero: 2, tematica: "historia", texto: TEXTO }, escribirTexto(TEXTO), falso.almacen, fin)
}

beforeEach(() => {
  vi.mocked(obtenerUsuarioSesion).mockResolvedValue({ id: "ana", usuario: "ana", avatarUrl: null })
  vi.mocked(crearAlmacenRetos).mockReturnValue({
    buscar: vi.fn(async () => ({ tematica: "historia", texto: TEXTO })),
    insertarSiNoExiste: vi.fn(),
  })
  falso = crearAlmacenIntentosFalso()
  vi.mocked(crearAlmacenIntentos).mockReturnValue(falso.almacen)
  // 12:00 en Chile del 20 de diciembre
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date("2026-12-20T15:00:00Z"))
})

afterEach(() => {
  vi.useRealTimers()
})

describe("GET /api/reto/fantasmas", () => {
  it("sin sesión responde 401", async () => {
    vi.mocked(obtenerUsuarioSesion).mockResolvedValue(null)
    expect((await GET()).status).toBe(401)
  })

  it("sin haber jugado el intento oficial responde 403 (no revela el texto)", async () => {
    const respuesta = await GET()

    expect(respuesta.status).toBe(403)
    const cuerpo = await respuesta.text()
    expect(cuerpo).toContain("INTENTO_PENDIENTE")
    expect(cuerpo).not.toContain(TEXTO)
  })

  it("con el intento terminado entrega tu fantasma y el del #1", async () => {
    await jugar("ana", 12)  // 10 wpm
    await jugar("luis", 6)  // 20 wpm: el #1

    const respuesta = await GET()
    const datos = await respuesta.json()

    expect(respuesta.status).toBe(200)
    expect(datos.tuyo).toMatchObject({ usuario: "ana", wpm: 10 })
    expect(datos.lider).toMatchObject({ usuario: "luis", wpm: 20 })
    expect(datos.lider.pulsaciones).toHaveLength(TEXTO.length)
  })

  it("si el #1 eres tú, no repite el fantasma", async () => {
    await jugar("ana", 6)
    await jugar("luis", 12)

    const datos = await (await GET()).json()

    expect(datos.tuyo).toMatchObject({ usuario: "ana" })
    expect(datos.lider).toBeNull()
  })
})
