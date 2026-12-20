"use client"

// ── PracticaReto ─────────────────────────────────────────────────────────────
// Repetir el texto del reto como práctica (no cuenta para el ranking),
// opcionalmente contra un fantasma: tu intento oficial o el del #1 del día.
//
// Solo se muestra después de tu intento oficial (lo decide RetoDelDia), y el
// servidor también lo exige al entregar los fantasmas.

import { useEffect, useMemo, useState, type ReactNode } from "react"
import MotorTipeo from "@/componentes/MotorTipeo"
import { aErrorAPI, obtenerFantasmasAPI, type ErrorAPI } from "@/lib/api"
import { calcularRecorrido } from "@/lib/fantasma"
import type { IFantasma, IFantasmasDelDia } from "@/types"

type Eleccion = "ninguno" | "tuyo" | "lider"

interface IPracticaRetoProps {
  texto: string
  onVolver: () => void
}

export default function PracticaReto({ texto, onVolver }: IPracticaRetoProps) {
  const [fantasmas, setFantasmas] = useState<IFantasmasDelDia | null>(null)
  const [error, setError] = useState<ErrorAPI | null>(null)
  const [eleccion, setEleccion] = useState<Eleccion>("ninguno")
  // Cambia la "key" del motor para montarlo de nuevo (limpio) en cada partida.
  const [partida, setPartida] = useState(0)

  // ── Pedir los fantasmas al entrar ─────────────────────────────────────────
  // Igual que la carga del reto: useEffect corre después de montar, y
  // "cancelado" evita actualizar el estado si el componente ya desapareció.
  useEffect(() => {
    let cancelado = false
    obtenerFantasmasAPI()
      .then(respuesta => {
        if (cancelado) return
        setFantasmas(respuesta)
        // Por defecto, el reto más interesante: el #1; si no, tu intento.
        setEleccion(respuesta.lider ? "lider" : respuesta.tuyo ? "tuyo" : "ninguno")
      })
      .catch((err: unknown) => {
        if (!cancelado) setError(aErrorAPI(err))
      })
    return () => { cancelado = true }
  }, [])

  const elegido: IFantasma | null =
    eleccion === "tuyo" ? fantasmas?.tuyo ?? null
    : eleccion === "lider" ? fantasmas?.lider ?? null
    : null

  // ── useMemo: calcular el recorrido una sola vez por fantasma ──────────────
  // useMemo guarda el resultado de una función y solo la vuelve a ejecutar si
  // cambian sus dependencias ([texto, elegido]).
  //
  // Aquí no es solo por ahorrar cálculo: useFantasma reinicia su animación
  // cada vez que recibe un recorrido DISTINTO (objeto nuevo). Sin useMemo,
  // cada re-render (cada tecla) crearía un objeto nuevo y el fantasma
  // volvería a arrancar desde cero en cada pulsación.
  const fantasmaMotor = useMemo(() => {
    if (!elegido) return undefined
    const nombre = eleccion === "tuyo" ? "tu intento oficial" : `${elegido.usuario} (#1)`
    return { nombre, recorrido: calcularRecorrido(texto, elegido.pulsaciones) }
  }, [texto, elegido, eleccion])

  function elegir(nueva: Eleccion) {
    setEleccion(nueva)
    setPartida(n => n + 1)  // empezar de nuevo con el fantasma elegido
  }

  // Mientras llegan los fantasmas no montamos el motor: si apareciera uno a
  // mitad de partida, el motor se reiniciaría y perderías lo escrito.
  const cargando = !fantasmas && !error

  return (
    <section className="w-full animar-aparicion">
      <div className="mb-3 flex items-center justify-between gap-3 text-xs">
        <span className="text-muted tracking-widest uppercase">práctica · no cuenta para el ranking</span>
        <button onClick={onVolver} className="text-opaco hover:text-texto transition-colors duration-150 shrink-0">
          volver a mi resultado
        </button>
      </div>

      {fantasmas && (fantasmas.tuyo || fantasmas.lider) && (
        // role="group" + aria-label: el lector de pantalla anuncia "fantasma"
        // al entrar en los botones. aria-pressed marca el elegido.
        <div role="group" aria-label="fantasma" className="mb-4 flex flex-wrap items-center gap-2 text-xs">
          <span className="text-opaco mr-1">correr contra:</span>
          <BotonEleccion activo={eleccion === "ninguno"} onClick={() => elegir("ninguno")}>
            nadie
          </BotonEleccion>
          {fantasmas.tuyo && (
            <BotonEleccion activo={eleccion === "tuyo"} onClick={() => elegir("tuyo")}>
              tu intento oficial · {fantasmas.tuyo.wpm} wpm
            </BotonEleccion>
          )}
          {fantasmas.lider && (
            <BotonEleccion activo={eleccion === "lider"} onClick={() => elegir("lider")}>
              #1 {fantasmas.lider.usuario} · {fantasmas.lider.wpm} wpm
            </BotonEleccion>
          )}
        </div>
      )}

      {error && (
        <p role="status" className="mb-4 text-xs text-muted">
          no se pudieron cargar los fantasmas: {error.message} puedes practicar igual.
        </p>
      )}

      {cargando ? (
        <p role="status" className="text-xs text-muted motion-safe:animate-pulse">cargando fantasmas...</p>
      ) : (
        <MotorTipeo
          key={`practica-${partida}`}
          textoObjetivo={texto}
          fantasma={fantasmaMotor}
          onReintentar={() => setPartida(n => n + 1)}
        />
      )}
    </section>
  )
}

function BotonEleccion({ activo, onClick, children }: { activo: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={activo}
      className={`px-2.5 py-1 rounded-sm border transition-colors duration-150 ${
        activo
          ? "border-fantasma/60 text-fantasma bg-fantasma/10"
          : "border-borde text-muted hover:border-borde-bright hover:text-texto"
      }`}
    >
      {children}
    </button>
  )
}
