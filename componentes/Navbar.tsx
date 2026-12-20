// ── Navbar ────────────────────────────────────────────────────────────────────
// Server Component asíncrono: lee la sesión en el servidor antes de generar el
// HTML, así el botón correcto ("entrar" o tu avatar) llega ya dibujado, sin
// parpadeos ni JavaScript extra en el navegador.
//
// Distribución en dos grupos:
//   izquierda → logo + secciones de la app (dónde puedes ir)
//   derecha   → tu cuenta (quién eres y salir)
// Dentro de cada grupo el espacio es corto; entre grupos, el resto del ancho.
// Así el ojo lee "navegación" y "cuenta" como dos bloques distintos.
//
// Los botones de entrar y salir son <form> con Server Actions
// (ver app/auth/acciones.ts).

import Image from "next/image"
import Link from "next/link"
import EnlaceNav from "@/componentes/EnlaceNav"
import { iniciarSesionConGithub, cerrarSesion } from "@/app/auth/acciones"
import { supabaseConfigurado } from "@/lib/env"
import { obtenerUsuarioSesion } from "@/lib/supabase/sesion"

export default async function Navbar() {
  const usuario = await obtenerUsuarioSesion()

  return (
    <header className="w-full border-b border-borde animar-entrada-arriba">
      <nav
        aria-label="principal"
        className="max-w-4xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4"
      >

        {/* ── Izquierda: logo + secciones ─────────────────────────────── */}
        <div className="flex items-center gap-5 sm:gap-8">
          {/* El cursor parpadeante después del nombre es un guiño al contexto
              de la app: estás a punto de escribir.
              items-baseline alinea las tres partes por la base de las letras
              (no por el centro), porque tienen tamaños distintos. */}
          <Link href="/" className="flex items-baseline select-none rounded-xs">
            <span className="text-xl font-medium text-brillante tracking-tight">
              typing
            </span>
            {/* El acento ámbar sobre "AI" diferencia la palabra clave del resto */}
            <span className="text-xl font-medium text-acento tracking-tight">
              AI
            </span>
            <span
              className="text-sm font-medium text-acento ml-0.5 cursor-parpadeo"
              aria-hidden="true"   /* decorativo: los lectores de pantalla lo ignoran */
            >
              _
            </span>
          </Link>

          {/* Una lista (<ul>) porque son varios enlaces del mismo tipo: los
              lectores de pantalla anuncian "lista, 2 elementos". */}
          <ul className="flex items-center gap-4 sm:gap-6 text-xs sm:text-sm">
            <li>
              <EnlaceNav href="/">práctica</EnlaceNav>
            </li>
            <li>
              {/* En celulares el texto se acorta para que todo quepa en una línea. */}
              <EnlaceNav href="/reto">
                <span className="sm:hidden">reto</span>
                <span className="hidden sm:inline">reto diario</span>
              </EnlaceNav>
            </li>
          </ul>
        </div>

        {/* ── Derecha: cuenta ─────────────────────────────────────────── */}
        {supabaseConfigurado && (usuario ? (
          <div className="flex items-center gap-3 text-xs sm:text-sm">
            <span className="flex items-center gap-2">
              {usuario.avatarUrl && (
                // alt="" porque el nombre de usuario ya está al lado: el
                // lector de pantalla no necesita oírlo dos veces.
                <Image
                  src={usuario.avatarUrl}
                  alt=""
                  width={22}
                  height={22}
                  className="rounded-full border border-borde-bright"
                />
              )}
              {/* En pantallas pequeñas el nombre se oculta visualmente,
                  pero sigue disponible para lectores de pantalla (sr-only). */}
              <span className="sr-only sm:not-sr-only text-texto">{usuario.usuario}</span>
            </span>

            {/* Separador vertical: decorativo, por eso aria-hidden. */}
            <span aria-hidden="true" className="h-4 w-px bg-borde-bright" />

            <form action={cerrarSesion}>
              <button type="submit" className="text-muted hover:text-error transition-colors duration-150">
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
              className="px-3 py-1 rounded-sm border border-borde text-xs sm:text-sm text-muted hover:border-borde-bright hover:text-texto transition-colors duration-150"
            >
              <span className="sm:hidden">entrar</span>
              <span className="hidden sm:inline">entrar con GitHub</span>
            </button>
          </form>
        ))}

      </nav>
    </header>
  )
}
