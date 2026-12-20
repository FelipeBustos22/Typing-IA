// ── Página /reto ──────────────────────────────────────────────────────────────
//
// Server Component: se ejecuta en el servidor en cada petición. Puede ser
// "async" y esperar datos antes de generar el HTML (algo que un Client
// Component no puede hacer).
//
// Calcula aquí lo que es público (número, temática y fecha del reto) y revisa
// si hay sesión. El texto del reto NO se envía desde aquí: lo entrega la API
// solo cuando empiezas el intento oficial (ver RetoDelDia).
//
// El ranking se muestra a todos, con o sin sesión.

import type { Metadata } from "next"
import RetoDelDia from "@/componentes/RetoDelDia"
import RankingDelDia from "@/componentes/RankingDelDia"
import { iniciarSesionConGithub } from "@/app/auth/acciones"
import { supabaseConfigurado } from "@/lib/env"
import { obtenerUsuarioSesion } from "@/lib/supabase/sesion"
import {
  calcularFechaReto,
  calcularNumeroReto,
  calcularTematicaReto,
  formatearFechaReto,
} from "@/lib/reto"

export const metadata: Metadata = {
  title: "reto diario — typingAI",
}

interface IPaginaRetoProps {
  // En Next.js 15+ searchParams llega como Promise: hay que esperarla con await.
  searchParams: Promise<{ error?: string }>
}

export default async function PaginaReto({ searchParams }: IPaginaRetoProps) {
  const { error } = await searchParams

  const fecha = calcularFechaReto(new Date())
  const numero = calcularNumeroReto(fecha)
  const tematica = calcularTematicaReto(fecha)
  const usuario = await obtenerUsuarioSesion()

  return (
    <div className="flex-1 flex flex-col items-center pt-[8vh] sm:pt-[12vh] pb-10 sm:pb-16 px-4 sm:px-6 max-w-4xl mx-auto w-full">

      {/* ── Encabezado del reto ─────────────────────────────────────────── */}
      <div className="mb-10 sm:mb-14 text-center animar-entrada select-none">
        <h1 className="text-base sm:text-lg text-texto tracking-tight font-normal">
          reto diario
          <span className="text-acento font-medium ml-2">#{numero}</span>
        </h1>
        <p className="text-[11px] text-acento/70 mt-2.5 tracking-widest uppercase">
          {tematica} · {formatearFechaReto(fecha)}
        </p>
        <div className="w-10 h-px bg-borde-bright/50 mx-auto mt-5" />
      </div>

      {error === "login" && (
        <p role="alert" className="mb-6 text-sm text-error text-center animar-aparicion">
          no se pudo iniciar sesión con GitHub. intenta de nuevo.
        </p>
      )}

      {!supabaseConfigurado ? (
        // Quien clone el repo sin configurar Supabase ve esto en vez de un error.
        <p className="text-sm text-muted text-center max-w-md">
          el reto diario necesita Supabase configurado. revisa la sección
          &quot;Reto diario&quot; del README.
        </p>
      ) : usuario ? (
        <RetoDelDia />
      ) : (
        // ── Invitación a entrar ─────────────────────────────────────────────
        <section className="w-full animar-entrada retraso-1">
          <div className="relative w-full rounded-sm border border-borde bg-bg-elevated px-5 py-8 sm:px-8 sm:py-10 flex flex-col items-center gap-5 text-center sombra-card">
            <div className="absolute left-0 top-6 bottom-6 w-px bg-acento opacity-30 rounded-full" />
            <p className="text-sm sm:text-base text-texto leading-relaxed max-w-md">
              un texto al día, el mismo para todos.
              <span className="text-muted"> entra con tu cuenta de GitHub para jugarlo.</span>
            </p>
            {/* Un <form> con una Server Action: funciona incluso sin JavaScript. */}
            <form action={iniciarSesionConGithub}>
              <button
                type="submit"
                className="px-5 py-2 text-sm rounded-sm border border-acento/50 text-acento hover:border-acento hover:bg-acento/5 transition-all duration-150"
              >
                entrar con GitHub
              </button>
            </form>
            <p className="text-[11px] text-opaco">
              solo usamos tu nombre de usuario y tu avatar públicos.
            </p>
          </div>
        </section>
      )}

      {supabaseConfigurado && <RankingDelDia fecha={fecha} usuarioId={usuario?.id ?? null} />}
    </div>
  )
}
