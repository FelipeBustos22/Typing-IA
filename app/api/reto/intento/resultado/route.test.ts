// @vitest-environment node

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { POST } from "./route"
import { obtenerUsuarioSesion } from "@/lib/supabase/sesion"
import { crearAlmacenRetos } from "@/lib/supabase/retos"
import { crearAlmacenIntentos } from "@/lib/supabase/intentos"
import { crearAlmacenIntentosFalso, escribirTexto } from "@/lib/pruebas/almacenes"

vi.mock("@/lib/supabase/sesion", () => ({ obtenerUsuarioSesion: vi.fn() }))
vi.mock("@/lib/supabase/retos", () => ({ crearAlmacenRetos: vi.fn() }))
vi.mock("@/lib/supabase/intentos", () => ({ crearAlmacenIntentos: vi.fn() }))

const USUARIO = { id: "abc", usuario: "octocat", avatarUrl: null }
const FECHA = "2026-12-20"

function peticion(cuerpo: unknown) {
  return new Request("http://localhost/api/reto/intento/resultado", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: typeof cuerpo === "string" ? cuerpo : JSON.stringify(cuerpo),
  })
}

let almacenFalso: ReturnType<typeof crearAlmacenIntentosFalso>

beforeEach(async () => {
  vi.mocked(obtenerUsuarioSesion).mockResolvedValue(USUARIO)
  vi.mocked(crearAlmacenRetos).mockReturnValue({
    buscar: vi.fn(async (fecha: string) => (fecha === FECHA ? { tematica: "historia", texto: "hola mundo" } : null)),
    insertarSiNoExiste: vi.fn(),
  })
  almacenFalso = crearAlmacenIntentosFalso()
  vi.mocked(crearAlmacenIntentos).mockReturnValue(almacenFalso.almacen)

  // El intento empezó a las 15:00:00 (UTC) y el resultado llega 12 s después.
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date("2026-12-20T15:00:12Z"))
  await almacenFalso.almacen.crearSiNoExiste("abc", FECHA, "2026-12-20T15:00:00Z")
})

afterEach(() => {
  vi.useRealTimers()
})

describe("POST /api/reto/intento/resultado", () => {
  it("sin sesión responde 401", async () => {
    vi.mocked(obtenerUsuarioSesion).mockResolvedValue(null)
    const respuesta = await POST(peticion({ fecha: FECHA, pulsaciones: escribirTexto("hola mundo") }))
    expect(respuesta.status).toBe(401)
  })

  it("verifica el registro y devuelve el resultado oficial con el tiempo del servidor", async () => {
    const respuesta = await POST(peticion({ fecha: FECHA, pulsaciones: escribirTexto("hola mundo") }))

    expect(respuesta.status).toBe(200)
    expect(await respuesta.json()).toEqual({
      estado: "completado",
      texto: "hola mundo",
      // 2 palabras en 12 s (medidos por el servidor) → 10 wpm
      resultado: { wpm: 10, wpmBruto: 10, precision: 100, tiempo: 12, puesto: 1, participantes: 1 },
    })
  })

  it("ignora cifras inventadas por el navegador: solo usa las pulsaciones", async () => {
    const trampa = { fecha: FECHA, pulsaciones: escribirTexto("hola mundo"), wpm: 999, precision: 100 }

    const datos = await (await POST(peticion(trampa))).json()

    expect(datos.resultado.wpm).toBe(10)
  })

  it("un registro incompleto queda rechazado (el intento se gasta igual)", async () => {
    const datos = await (await POST(peticion({ fecha: FECHA, pulsaciones: escribirTexto("hola") }))).json()

    expect(datos).toEqual({ estado: "rechazado", texto: "hola mundo", motivo: "el registro no completa el texto." })
    expect(almacenFalso.filas.get(`abc|${FECHA}`)?.estado).toBe("rechazado")
  })

  it("rechaza datos con forma inválida sin tocar el intento", async () => {
    const casos = [
      "esto no es json",
      { fecha: FECHA, pulsaciones: [] },                              // vacío
      { fecha: FECHA, pulsaciones: [{ t: -5, tecla: "h" }] },          // tiempo negativo
      { fecha: FECHA, pulsaciones: [{ t: 100, tecla: "hola" }] },      // "tecla" de varias letras
      { fecha: "ayer", pulsaciones: escribirTexto("hola mundo") },     // fecha mal escrita
    ]

    for (const cuerpo of casos) {
      const respuesta = await POST(peticion(cuerpo))
      expect(respuesta.status).toBe(400)
      expect((await respuesta.json()).codigo).toBe("DATOS_INVALIDOS")
    }
    expect(almacenFalso.filas.get(`abc|${FECHA}`)?.estado).toBe("en_curso")
  })

  it("una fecha sin reto responde 400", async () => {
    const respuesta = await POST(peticion({ fecha: "2026-01-01", pulsaciones: escribirTexto("hola mundo") }))
    expect(respuesta.status).toBe(400)
  })
})
