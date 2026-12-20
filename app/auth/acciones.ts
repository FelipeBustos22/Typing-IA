"use server"

// ── Server Actions de autenticación ───────────────────────────────────────────
//
// "use server" marca estas funciones como Server Actions: funciones que se
// ejecutan en el servidor pero se pueden usar directamente como `action` de
// un <form>. Al enviar el formulario, Next.js hace la petición por nosotros:
// no hace falta crear un Route Handler ni escribir fetch.
//
// Bonus: un <form action={...}> funciona incluso antes de que cargue el
// JavaScript de la página, porque es un formulario HTML normal.

import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { crearClienteSesion } from "@/lib/supabase/sesion"

/**
 * Inicia el login con GitHub (flujo OAuth con PKCE):
 * 1. Supabase genera la URL de autorización de GitHub y guarda en una cookie
 *    un "verificador" secreto (eso es PKCE).
 * 2. Redirigimos al usuario a GitHub para que autorice la app.
 * 3. GitHub lo devuelve a /auth/callback con un código de un solo uso, que
 *    solo sirve junto con el verificador de la cookie.
 */
export async function iniciarSesionConGithub() {
  const supabase = await crearClienteSesion()

  // El origen (http://localhost:3000 en local, el dominio real en producción)
  // viene en la cabecera de la petición. Next.js comprueba que coincida con el
  // host en las Server Actions, y Supabase solo acepta las URLs de redirección
  // configuradas en supabase/config.jsonc.
  const origen = (await headers()).get("origin") ?? "http://localhost:3000"

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "github",
    options: { redirectTo: `${origen}/auth/callback` },
  })

  if (error || !data.url) {
    console.error("[auth/login] Supabase no generó la URL de GitHub", error)
    redirect("/reto?error=login")
  }
  // Ojo: redirect() funciona LANZANDO un error especial que Next.js atrapa.
  // Por eso nunca va dentro de un try/catch: el catch se lo "tragaría".
  redirect(data.url)
}

/** Cierra la sesión (borra las cookies) y vuelve al inicio. */
export async function cerrarSesion() {
  const supabase = await crearClienteSesion()
  const { error } = await supabase.auth.signOut()
  if (error) console.error("[auth/logout] Supabase no pudo cerrar la sesión", error)
  redirect("/")
}
