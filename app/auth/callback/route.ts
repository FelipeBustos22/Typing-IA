// ── Callback del login con GitHub ─────────────────────────────────────────────
//
// GitHub (pasando por Supabase) redirige aquí con ?code=... después de que el
// usuario autoriza la app. Cambiamos ese código de un solo uso por una sesión,
// que queda guardada en cookies, y enviamos al usuario al reto del día.
//
// Basado en la guía oficial de Supabase para Next.js.

import { NextResponse } from "next/server"
import { crearClienteSesion } from "@/lib/supabase/sesion"

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const codigo = searchParams.get("code")

  // Detrás de un proxy (por ejemplo en Vercel) el dominio y el protocolo
  // reales llegan en las cabeceras x-forwarded-host y x-forwarded-proto.
  // Next.js también las agrega al correr en local, con "http": por eso se usa
  // el protocolo de la cabecera en vez de asumir siempre "https".
  const hostReenviado = request.headers.get("x-forwarded-host")
  const protocolo = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() ?? "https"
  const base = hostReenviado ? `${protocolo}://${hostReenviado}` : origin

  if (codigo) {
    try {
      const supabase = await crearClienteSesion()
      const { error } = await supabase.auth.exchangeCodeForSession(codigo)
      if (!error) {
        return NextResponse.redirect(`${base}/reto`)
      }
      console.error("[auth/callback] Supabase rechazó el código", error)
    } catch (error) {
      // Supabase no respondió (caído, sin red...). Mismo destino que un código inválido.
      console.error("[auth/callback] no se pudo canjear el código", error)
    }
  }

  // Sin código (por ejemplo, el usuario canceló en GitHub) o código inválido.
  // La página muestra un mensaje genérico; la causa queda en el registro.
  return NextResponse.redirect(`${base}/reto?error=login`)
}
