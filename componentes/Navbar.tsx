// ── Navbar ────────────────────────────────────────────────────────────────────
// Server Component asíncrono: lee la sesión en el servidor antes de generar el
// HTML, así el botón correcto ("entrar" o tu avatar) llega ya dibujado, sin
// parpadeos ni JavaScript extra en el navegador.
//
// Los botones de entrar y salir son <form> con Server Actions
// (ver app/auth/acciones.ts).

import Image from "next/image"
import Link from "next/link"
import { iniciarSesionConGithub, cerrarSesion } from "@/app/auth/acciones"
import { supabaseConfigurado } from "@/lib/env"
import { obtenerUsuarioSesion } from "@/lib/supabase/sesion"

export default async function Navbar() {
  const usuario = await obtenerUsuarioSesion()

  return (
    <header className="w-full border-b border-borde animar-entrada-arriba">
      <nav className="max-w-4xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">

        {/* ── Logo (enlace al inicio) ─────────────────────────────────── */}
        {/* El cursor parpadeante después del nombre es un guiño al contexto
            de la app: estás a punto de escribir. */}
        <Link href="/" className="flex items-center gap-0 select-none rounded-xs">
          <span className="text-xl font-medium text-brillante tracking-tight">
            typing
          </span>
          {/* El acento ámbar sobre "AI" diferencia la palabra clave del resto */}
          <span className="text-md font-medium text-acento tracking-tight">
            AI
          </span>
          <span
            className="text-sm font-medium text-acento ml-0.5 cursor-parpadeo"
            aria-hidden="true"   /* decorativo: los lectores de pantalla lo ignoran */
          >
            _
          </span>
        </Link>

        {/* ── Navegación y sesión ─────────────────────────────────────── */}
        <div className="flex items-center gap-4 text-xs sm:text-sm">
          <Link href="/reto" className="text-muted hover:text-acento transition-colors duration-150">
            reto diario
          </Link>

          {supabaseConfigurado && (usuario ? (
            <div className="flex items-center gap-2">
              {usuario.avatarUrl && (
                // alt="" porque el nombre de usuario ya está al lado: el
                // lector de pantalla no necesita oírlo dos veces.
                <Image
                  src={usuario.avatarUrl}
                  alt=""
                  width={24}
                  height={24}
                  className="rounded-full border border-borde"
                />
              )}
              {/* En pantallas pequeñas el nombre se oculta visualmente,
                  pero sigue disponible para lectores de pantalla (sr-only). */}
              <span className="sr-only sm:not-sr-only text-texto">{usuario.usuario}</span>
              <form action={cerrarSesion}>
                <button type="submit" className="text-opaco hover:text-error transition-colors duration-150">
                  salir
                </button>
              </form>
            </div>
          ) : (
            <form action={iniciarSesionConGithub}>
              {/* En celulares el texto se acorta a "entrar" para que quepa;
                  aria-label mantiene el nombre completo para lectores de pantalla. */}
              <button
                type="submit"
                aria-label="entrar con GitHub"
                className="px-3 py-1 rounded-sm border border-borde text-muted hover:border-borde-bright hover:text-texto transition-colors duration-150"
              >
                <span className="sm:hidden">entrar</span>
                <span className="hidden sm:inline">entrar con GitHub</span>
              </button>
            </form>
          ))}
        </div>

      </nav>
    </header>
  )
}
