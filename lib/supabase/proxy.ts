// ── Renovación de la sesión en cada petición ─────────────────────────────────
//
// El token de sesión dura 1 hora. Cuando está por vencer hay que renovarlo y
// escribir la cookie nueva, pero los Server Components NO pueden escribir
// cookies. Por eso esta función se ejecuta desde proxy.ts, que corre ANTES de
// cada página y sí puede modificar la respuesta.
//
// Basado en la guía oficial de Supabase para Next.js (@supabase/ssr). A
// diferencia de la guía, no redirige a nadie: aquí el login es opcional.

import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"
import type { Database } from "@/types/supabase"
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, supabaseConfigurado } from "@/lib/env"

export async function actualizarSesion(request: NextRequest) {
  let respuesta = NextResponse.next({ request })
  if (!supabaseConfigurado) return respuesta

  const supabase = createServerClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet, headers) {
        // 1. Actualiza las cookies de la petición (para lo que se ejecute después)
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
        // 2. Crea la respuesta con esa petición actualizada
        respuesta = NextResponse.next({ request })
        // 3. Envía las cookies nuevas al navegador
        cookiesToSet.forEach(({ name, value, options }) => respuesta.cookies.set(name, value, options))
        // 4. Cabeceras anti-caché: una respuesta con la sesión de un usuario
        //    nunca debe guardarse en caché y servirse a otro.
        Object.entries(headers).forEach(([nombre, valor]) => respuesta.headers.set(nombre, valor))
      },
    },
  })

  // La guía de Supabase pide no poner código entre createServerClient y
  // getClaims(): esta llamada es la que renueva el token si hace falta.
  try {
    await supabase.auth.getClaims()
  } catch (error) {
    // Este código corre antes de CADA petición, incluido el modo práctica.
    // Si Supabase no responde, dejamos pasar la petición sin renovar la
    // sesión: el usuario simplemente aparecerá sin sesión hasta que vuelva.
    console.error("[proxy] no se pudo renovar la sesión con Supabase", error)
  }

  return respuesta
}
