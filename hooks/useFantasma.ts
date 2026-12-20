// ── Hook useFantasma ──────────────────────────────────────────────────────────
//
// Devuelve la posición del fantasma en el texto mientras juegas, o null si
// no hay fantasma. El fantasma arranca con tu primera tecla (cuando la fase
// pasa a "jugando") y se detiene cuando terminas.

import { useEffect, useState } from "react"
import { posicionFantasma, type IRecorridoFantasma } from "@/lib/fantasma"
import type { FaseJuego } from "@/hooks/useMotorTipeo"

export function useFantasma(recorrido: IRecorridoFantasma | null, faseJuego: FaseJuego): number | null {
  // useState y no useRef: la posición SE DIBUJA (mueve el cursor del
  // fantasma), así que cambiarla tiene que provocar un re-render.
  const [posicion, setPosicion] = useState(0)

  // ── Animación ──────────────────────────────────────────────────────────────
  // requestAnimationFrame le pide al navegador "ejecuta esto antes de pintar
  // el próximo cuadro" (~60 veces por segundo, y se pausa solo si la pestaña
  // no está visible). En cada cuadro calculamos dónde va el fantasma.
  //
  // Llamar a setPosicion 60 veces por segundo no significa 60 re-renders: si
  // el valor nuevo es igual al actual, React no vuelve a dibujar. Solo hay
  // re-render cuando el fantasma avanza o retrocede una letra.
  //
  // El efecto depende de faseJuego: arranca al pasar a "jugando", y al pasar
  // a "terminado" la función de limpieza (return) cancela la animación, así
  // que el fantasma queda quieto donde iba cuando terminaste.
  useEffect(() => {
    if (!recorrido || faseJuego !== "jugando") return

    const inicio = performance.now()
    let cuadro = 0

    const avanzar = () => {
      const ms = performance.now() - inicio
      setPosicion(posicionFantasma(recorrido, ms))
      // Cuando el fantasma ya terminó, no hace falta seguir animando.
      if (ms <= recorrido.duracionMs) cuadro = requestAnimationFrame(avanzar)
    }
    avanzar()

    return () => cancelAnimationFrame(cuadro)
  }, [recorrido, faseJuego])

  return recorrido ? posicion : null
}
