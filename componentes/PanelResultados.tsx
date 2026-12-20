"use client"

// ── PanelResultados ──────────────────────────────────────────────────────────
// Las cuatro cifras de una partida (wpm, bruto, precisión, tiempo).
// Lo usan el modo práctica (resultado calculado en el navegador) y el reto
// diario (resultado oficial verificado por el servidor).
//
// "use client" porque ContadorAnimado anima los números en el navegador.
//
// children: lo que cada pantalla agrega debajo de las cifras (botones,
// puesto en el ranking...). Es la forma estándar de React de "dejar un hueco"
// en un componente para que quien lo usa lo rellene.

import type { ReactNode } from "react"
import ContadorAnimado from "@/componentes/ContadorAnimado"
import type { IResultadosFinales } from "@/lib/motor"

interface IPanelResultadosProps {
  titulo: string
  resultados: IResultadosFinales
  children?: ReactNode
}

export default function PanelResultados({ titulo, resultados, children }: IPanelResultadosProps) {
  return (
    <div className="mt-4 w-full rounded-sm border border-borde bg-bg-elevated px-4 sm:px-6 py-5 animar-aparicion sombra-card">
      <p className="text-xs text-muted tracking-widest uppercase mb-3">{titulo}</p>
      {/* El atributo title muestra un tooltip nativo al pasar el mouse:
          explica la diferencia entre WPM neto y bruto sin ocupar espacio. */}
      <div className="flex items-center justify-center gap-3 sm:gap-8">
        <div
          className="flex flex-col items-center gap-1"
          title="solo cuenta los caracteres correctos"
        >
          <span className="text-xl sm:text-2xl font-semibold text-acento tabular-nums">
            <ContadorAnimado valor={resultados.wpm} />
          </span>
          <span className="text-xs text-opaco">wpm</span>
        </div>
        <div className="w-px h-8 bg-borde" />
        <div
          className="flex flex-col items-center gap-1"
          title="cuenta todos los caracteres escritos, también los errores"
        >
          <span className="text-xl sm:text-2xl font-semibold text-muted tabular-nums">
            <ContadorAnimado valor={resultados.wpmBruto} />
          </span>
          <span className="text-xs text-opaco">bruto</span>
        </div>
        <div className="w-px h-8 bg-borde" />
        <div className="flex flex-col items-center gap-1">
          <span className="text-xl sm:text-2xl font-semibold text-brillante tabular-nums">
            <ContadorAnimado valor={resultados.precision} decimales={1} />%
          </span>
          <span className="text-xs text-opaco">precisión</span>
        </div>
        <div className="w-px h-8 bg-borde" />
        <div className="flex flex-col items-center gap-1">
          <span className="text-xl sm:text-2xl font-semibold text-texto tabular-nums">
            <ContadorAnimado valor={resultados.tiempo} decimales={1} />s
          </span>
          <span className="text-xs text-opaco">tiempo</span>
        </div>
      </div>

      {children}
    </div>
  )
}
