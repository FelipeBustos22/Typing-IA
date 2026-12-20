// ── AvisoIntentoOficial ──────────────────────────────────────────────────────
// Pantalla previa al intento oficial: explica las reglas para que el jugador
// sepa que tiene una sola oportunidad y empiece atento.
//
// No tiene "use client" propio: solo la usa RetoDelDia, que ya es un Client
// Component, y todo lo que importa un Client Component también se ejecuta en
// el navegador. Recibe el clic como prop (onComenzar).

import { RETO } from "@/lib/config"

interface IAvisoIntentoOficialProps {
  largo: number                 // caracteres del texto
  onComenzar: () => void
}

export default function AvisoIntentoOficial({ largo, onComenzar }: IAvisoIntentoOficialProps) {
  const minutosMaximos = RETO.tiempoMaximoIntentoMs / 60_000

  return (
    <div className="relative w-full rounded-sm border border-borde bg-bg-elevated px-5 py-7 sm:px-8 sm:py-9 sombra-card animar-aparicion">
      <div className="absolute left-0 top-6 bottom-6 w-px bg-acento opacity-50 rounded-full" />

      <h2 className="text-sm text-acento tracking-widest uppercase mb-1">intento oficial</h2>
      <p className="text-xs text-opaco mb-5">{largo} caracteres · el texto se revela al comenzar</p>

      <ul className="flex flex-col gap-2.5 text-sm text-texto leading-relaxed mb-7">
        <li>
          <span className="text-acento" aria-hidden="true">› </span>
          tienes <strong className="text-brillante font-medium">un solo intento oficial</strong> por día: es el que cuenta para el ranking.
        </li>
        <li>
          <span className="text-acento" aria-hidden="true">› </span>
          al pulsar comenzar hay una cuenta regresiva de {RETO.cuentaRegresivaS} segundos. luego aparece el texto
          y <strong className="text-brillante font-medium">el reloj empieza a correr</strong>.
        </li>
        <li>
          <span className="text-acento" aria-hidden="true">› </span>
          si recargas o cierras la página, el reloj <strong className="text-brillante font-medium">no se detiene</strong>.
          tienes hasta {minutosMaximos} minutos para terminar.
        </li>
        <li>
          <span className="text-acento" aria-hidden="true">› </span>
          para entrar al ranking necesitas al menos {RETO.precisionMinimaRanking}% de precisión.
        </li>
        <li>
          <span className="text-acento" aria-hidden="true">› </span>
          después podrás repetir el texto como práctica.
        </li>
      </ul>

      <button
        onClick={onComenzar}
        className="px-5 py-2 text-sm rounded-sm border border-acento/60 text-acento hover:border-acento hover:bg-acento/5 transition-all duration-150"
      >
        comenzar intento oficial
      </button>
    </div>
  )
}
