"use client"

// ── RetoDelDia ───────────────────────────────────────────────────────────────
// Carga el texto del reto de hoy desde /api/reto/hoy y monta el motor de tipeo.
// Solo se renderiza cuando hay sesión iniciada (lo decide app/reto/page.tsx).
//
// ¿Por qué un Client Component que pide el texto, y no la página directamente?
// La primera visita del día genera el texto con la IA, y la regla 4.1 del
// proyecto dice que la IA solo se llama desde Route Handlers.

import { useEffect, useState } from "react"
import type { IReto } from "@/types"
import MotorTipeo from "@/componentes/MotorTipeo"
import { aErrorAPI, obtenerRetoHoyAPI, type ErrorAPI } from "@/lib/api"
// Un Client Component puede importar una Server Action y usarla en un <form>:
// la función se sigue ejecutando en el servidor.
import { iniciarSesionConGithub } from "@/app/auth/acciones"

export default function RetoDelDia() {
  const [reto, setReto] = useState<IReto | null>(null)
  // Guardamos el error completo (no solo el texto) para saber su código.
  const [error, setError] = useState<ErrorAPI | null>(null)

  // Contador de intentos de carga: cambiarlo vuelve a ejecutar el efecto de
  // abajo (es su dependencia). Lo usa el botón "reintentar".
  const [intentoCarga, setIntentoCarga] = useState(0)

  // ── Carga del reto ─────────────────────────────────────────────────────────
  // useEffect ejecuta código DESPUÉS de que el componente aparece en pantalla
  // ("se monta"). Es el lugar para hablar con el exterior, como pedir datos.
  //
  // La variable "cancelado" evita un error sutil: si el componente desaparece
  // antes de que llegue la respuesta, React ejecuta la función de limpieza
  // (el return) y ya no actualizamos un estado que nadie va a mostrar.
  useEffect(() => {
    let cancelado = false

    obtenerRetoHoyAPI()
      .then(datos => {
        if (!cancelado) setReto(datos)
      })
      .catch((err: unknown) => {
        if (!cancelado) setError(aErrorAPI(err))
      })

    return () => { cancelado = true }
  }, [intentoCarga])

  function reintentar() {
    setError(null)
    setIntentoCarga(n => n + 1)
  }

  // ── Render ─────────────────────────────────────────────────────────────────

  if (reto) {
    return (
      <section className="w-full animar-aparicion">
        <MotorTipeo key={reto.fecha} textoObjetivo={reto.texto} />
      </section>
    )
  }

  return (
    <section className="w-full" aria-busy={!error}>
      <div className="relative w-full rounded-sm border border-borde bg-bg-elevated px-5 py-6 sm:px-8 sm:py-8 min-h-36 flex items-center sombra-card">
        <div className={`absolute left-0 top-6 bottom-6 w-px rounded-full ${error ? "bg-error opacity-70" : "bg-acento opacity-30"}`} />

        {error ? (
          <div role="alert" className="flex flex-col gap-3 animar-aparicion">
            <p className="text-sm text-error">no se pudo cargar el reto de hoy</p>
            <p className="text-xs text-muted">{error.message}</p>
            {error.referencia && (
              <p className="text-[11px] text-opaco">referencia: {error.referencia}</p>
            )}

            {/* Con la sesión vencida, "reintentar" fallaría igual: ofrecemos
                volver a entrar. Para cualquier otro error, reintentar. */}
            {error.codigo === "SIN_SESION" ? (
              <form action={iniciarSesionConGithub}>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-sm rounded-sm border border-acento/50 text-acento hover:border-acento hover:bg-acento/5 transition-all duration-150"
                >
                  entrar con GitHub
                </button>
              </form>
            ) : (
              <button
                onClick={reintentar}
                className="self-start px-4 py-1.5 text-sm rounded-sm border border-acento/50 text-acento hover:border-acento hover:bg-acento/5 transition-all duration-150"
              >
                reintentar
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-3 w-full animar-aparicion">
            <div aria-hidden="true" className="flex flex-col gap-3">
              <div className="h-5 rounded-sm bg-borde-bright animar-pulso w-full" />
              <div className="h-5 rounded-sm bg-borde-bright animar-pulso w-4/5" style={{ animationDelay: "0.15s" }} />
              <div className="h-5 rounded-sm bg-borde-bright animar-pulso w-3/5" style={{ animationDelay: "0.3s" }} />
            </div>
            <p role="status" className="text-xs text-muted mt-1 tracking-wide">
              cargando el reto de hoy...
            </p>
          </div>
        )}
      </div>
    </section>
  )
}
