// ── Cliente de Supabase con la sesión del usuario ─────────────────────────────
//
// Se usa para todo lo relacionado con el LOGIN: saber quién es el usuario,
// iniciar y cerrar sesión. Usa la clave publicable + las cookies de la
// petición, así que solo puede hacer lo que el usuario puede hacer (y como
// las tablas tienen RLS sin políticas, no puede leer datos: para eso está
// lib/supabase/admin.ts).
//
// ¿Por qué cookies? El servidor de Next.js no tiene acceso a localStorage
// (eso vive en el navegador). Guardando la sesión en cookies, el navegador
// la envía con cada petición y el servidor sabe quién está conectado.
//
// Basado en la guía oficial de Supabase para Next.js (@supabase/ssr).

import { createServerClient } from "@supabase/ssr"
import { cookies } from "next/headers"
import { unstable_rethrow } from "next/navigation"
import type { Database } from "@/types/supabase"
import type { IUsuarioSesion } from "@/types"
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, supabaseConfigurado } from "@/lib/env"

/**
 * Crea un cliente nuevo por petición. No se guarda en una variable global:
 * cada petición trae las cookies de un usuario distinto.
 */
export async function crearClienteSesion() {
  // En Next.js 15+ cookies() es asíncrono: hay que esperarlo con await.
  const cookieStore = await cookies()

  return createServerClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll()
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options))
        } catch {
          // Los Server Components no pueden escribir cookies. No pasa nada:
          // proxy.ts renueva la sesión en cada petición antes de llegar aquí.
        }
      },
    },
  })
}

/**
 * Devuelve el usuario con sesión iniciada, o null si no hay sesión.
 *
 * Usa getClaims(), que VERIFICA la firma del token de sesión. Nunca usar
 * getSession() en el servidor para decidir permisos: lee la cookie sin
 * verificarla, y una cookie se puede falsificar.
 *
 * Si Supabase no responde, devuelve null (como si no hubiera sesión) en vez de
 * lanzar el error. La barra de navegación llama a esta función en TODAS las
 * páginas: sin esto, una caída de Supabase rompería también el modo práctica,
 * que no necesita Supabase para nada.
 */
export async function obtenerUsuarioSesion(): Promise<IUsuarioSesion | null> {
  if (!supabaseConfigurado) return null

  try {
    const supabase = await crearClienteSesion()
    const { data } = await supabase.auth.getClaims()
    const claims = data?.claims
    if (!claims) return null

    // GitHub envía estos datos al iniciar sesión; Supabase los guarda en user_metadata.
    const metadatos = claims.user_metadata ?? {}
    return {
      id: claims.sub,
      usuario: String(metadatos.user_name ?? metadatos.preferred_username ?? "usuario"),
      avatarUrl: typeof metadatos.avatar_url === "string" ? metadatos.avatar_url : null,
    }
  } catch (error) {
    // Ojo: Next.js usa errores especiales para funcionar por dentro. Por
    // ejemplo, cookies() lanza uno para avisar "esta página depende de la
    // petición, no la generes de antemano en el build". Si nos tragáramos ese
    // error, Next.js generaría la página una sola vez, sin sesión, para todos.
    // unstable_rethrow vuelve a lanzar esos errores internos y deja pasar
    // solo los errores reales.
    unstable_rethrow(error)
    console.error("[sesion] no se pudo verificar la sesión con Supabase", error)
    return null
  }
}
