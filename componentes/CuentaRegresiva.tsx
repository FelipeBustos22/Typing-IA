"use client"

// ── CuentaRegresiva ──────────────────────────────────────────────────────────
// Muestra 3, 2, 1 y avisa al terminar (onTerminar). La usa el intento oficial
// para que el jugador tenga unos segundos de atención antes de que aparezca
// el texto y empiece el reloj del servidor.

import { useEffect, useRef, useState } from "react"

interface ICuentaRegresivaProps {
  segundos: number
  onTerminar: () => void
}

export default function CuentaRegresiva({ segundos, onTerminar }: ICuentaRegresivaProps) {
  const [restantes, setRestantes] = useState(segundos)

  // Guardamos onTerminar en un ref para que el efecto de abajo no tenga que
  // volver a ejecutarse si el padre pasa una función nueva en cada render.
  const onTerminarRef = useRef(onTerminar)
  useEffect(() => { onTerminarRef.current = onTerminar }, [onTerminar])

  // ── El "tic" de cada segundo ───────────────────────────────────────────────
  // useEffect se ejecuta después de cada render en que cambió `restantes`.
  // Programa UN tic (setTimeout); el tic cambia `restantes`, eso provoca otro
  // render, y el efecto programa el siguiente. La función de limpieza
  // (return) cancela el tic pendiente si el componente desaparece antes.
  useEffect(() => {
    const tic = setTimeout(() => {
      if (restantes <= 1) onTerminarRef.current()
      else setRestantes(restantes - 1)
    }, 1000)
    return () => clearTimeout(tic)
  }, [restantes])

  return (
    // px-5 + text-center: en el celular la frase de abajo no cabe en una línea;
    // sin esto, sus dos líneas quedaban alineadas a la izquierda y pegadas al
    // borde, y todo se veía corrido. text-balance reparte las palabras entre
    // las líneas para que queden de largo parecido.
    <div className="w-full rounded-sm border border-borde bg-bg-elevated min-h-48 px-5 flex flex-col items-center justify-center gap-3 text-center sombra-card">
      {/* role="status": el lector de pantalla anuncia cada número. */}
      <p role="status" className="text-5xl font-semibold text-acento tabular-nums">
        {restantes}
      </p>
      <p className="text-xs text-muted tracking-wide text-balance">prepárate: el reloj empieza cuando aparezca el texto</p>
    </div>
  )
}
