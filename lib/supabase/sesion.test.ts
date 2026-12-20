// @vitest-environment node

import { describe, it, expect, vi, beforeEach } from "vitest"
import { createServerClient } from "@supabase/ssr"
import { redirect } from "next/navigation"
import { obtenerUsuarioSesion } from "./sesion"

// Supabase y las cookies de Next.js se reemplazan por versiones falsas:
// solo nos interesa qué hace obtenerUsuarioSesion con cada respuesta.
vi.mock("next/headers", () => ({
  cookies: async () => ({ getAll: () => [], set: () => {} }),
}))
vi.mock("@supabase/ssr", () => ({ createServerClient: vi.fn() }))
vi.mock("@/lib/env", () => ({
  SUPABASE_URL: "https://ejemplo.supabase.co",
  SUPABASE_PUBLISHABLE_KEY: "sb_publishable_prueba",
  supabaseConfigurado: true,
}))

/** Hace que el cliente falso de Supabase responda getClaims con la función dada. */
function simularGetClaims(getClaims: () => Promise<unknown>) {
  vi.mocked(createServerClient).mockReturnValue(
    { auth: { getClaims } } as unknown as ReturnType<typeof createServerClient>,
  )
}

beforeEach(() => {
  vi.mocked(createServerClient).mockReset()
})

describe("obtenerUsuarioSesion", () => {
  it("devuelve el usuario con los datos de GitHub", async () => {
    simularGetClaims(async () => ({
      data: { claims: { sub: "abc", user_metadata: { user_name: "octocat", avatar_url: "https://avatars.githubusercontent.com/u/1" } } },
      error: null,
    }))

    await expect(obtenerUsuarioSesion()).resolves.toEqual({
      id: "abc",
      usuario: "octocat",
      avatarUrl: "https://avatars.githubusercontent.com/u/1",
    })
  })

  it("sin sesión devuelve null", async () => {
    simularGetClaims(async () => ({ data: null, error: null }))
    await expect(obtenerUsuarioSesion()).resolves.toBeNull()
  })

  it("si Supabase no responde devuelve null en vez de romper la página", async () => {
    const consola = vi.spyOn(console, "error").mockImplementation(() => {})
    simularGetClaims(async () => { throw new TypeError("fetch failed") })

    await expect(obtenerUsuarioSesion()).resolves.toBeNull()
    expect(consola).toHaveBeenCalled() // la causa queda en el registro del servidor
    consola.mockRestore()
  })

  it("no se traga los errores internos de Next.js (los vuelve a lanzar)", async () => {
    // redirect() funciona lanzando un error especial; sirve como ejemplo de
    // los errores que Next.js necesita recibir de vuelta.
    let errorInterno: unknown
    try { redirect("/otra-pagina") } catch (e) { errorInterno = e }
    simularGetClaims(async () => { throw errorInterno })

    await expect(obtenerUsuarioSesion()).rejects.toBe(errorInterno)
  })
})
