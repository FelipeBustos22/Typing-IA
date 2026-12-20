// @vitest-environment node

import { describe, it, expect, vi, beforeEach } from "vitest"
import { GET } from "./route"
import { crearClienteSesion } from "@/lib/supabase/sesion"

vi.mock("@/lib/supabase/sesion", () => ({ crearClienteSesion: vi.fn() }))

// Cliente falso: solo necesitamos auth.exchangeCodeForSession
function clienteFalso(error: { message: string } | null) {
  const exchangeCodeForSession = vi.fn(async () => ({ error }))
  vi.mocked(crearClienteSesion).mockResolvedValue(
    { auth: { exchangeCodeForSession } } as unknown as Awaited<ReturnType<typeof crearClienteSesion>>,
  )
  return exchangeCodeForSession
}

beforeEach(() => {
  vi.mocked(crearClienteSesion).mockReset()
})

describe("GET /auth/callback", () => {
  it("con un código válido crea la sesión y redirige al reto", async () => {
    const intercambiar = clienteFalso(null)

    const respuesta = await GET(new Request("http://localhost:3000/auth/callback?code=abc123"))

    expect(intercambiar).toHaveBeenCalledWith("abc123")
    expect(respuesta.headers.get("location")).toBe("http://localhost:3000/reto")
  })

  it("si el código no es válido, redirige con error", async () => {
    clienteFalso({ message: "código inválido" })

    const respuesta = await GET(new Request("http://localhost:3000/auth/callback?code=malo"))

    expect(respuesta.headers.get("location")).toBe("http://localhost:3000/reto?error=login")
  })

  it("detrás de un proxy usa el host y el protocolo reenviados", async () => {
    clienteFalso(null)
    const cabeceras = (proto: string) => ({ "x-forwarded-host": "typing.ejemplo.com", "x-forwarded-proto": proto })

    const enProduccion = await GET(new Request("http://interno:3000/auth/callback?code=a", { headers: cabeceras("https") }))
    expect(enProduccion.headers.get("location")).toBe("https://typing.ejemplo.com/reto")

    // Así llegan las cabeceras con `next start` en local: no debe forzar https
    const enLocal = await GET(new Request("http://interno:3000/auth/callback?code=a", { headers: cabeceras("http") }))
    expect(enLocal.headers.get("location")).toBe("http://typing.ejemplo.com/reto")
  })

  it("sin código (el usuario canceló en GitHub), redirige con error", async () => {
    const respuesta = await GET(new Request("http://localhost:3000/auth/callback?error=access_denied"))

    expect(crearClienteSesion).not.toHaveBeenCalled()
    expect(respuesta.headers.get("location")).toBe("http://localhost:3000/reto?error=login")
  })
})
