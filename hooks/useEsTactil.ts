// ── Hook useEsTactil ──────────────────────────────────────────────────────────
//
// Devuelve true si el dispositivo es táctil (celular, tablet).
//
// ¿Por qué no un useState + useEffect?
// Así estaba antes: el efecto leía window y luego llamaba a setEsTactil. ESLint
// lo marca como error porque provoca un render extra "en cascada": React dibuja
// con false, ejecuta el efecto, y vuelve a dibujar con el valor real.
//
// useSyncExternalStore es el hook de React pensado justo para esto: leer un
// valor que vive FUERA de React (aquí, una media query del navegador) y
// mantenerlo sincronizado. Recibe tres funciones:
//   1. suscribir         → cómo enterarse de que el valor cambió
//   2. leerEnNavegador   → cómo leer el valor actual en el navegador
//   3. leerEnServidor    → qué valor usar en el servidor, donde no existe window
//
// La tercera importa por la "hidratación": Next.js genera el HTML en el
// servidor y, al llegar al navegador, React lo "hidrata" (le conecta los
// eventos y el estado). Para eso, el primer render en el navegador debe
// coincidir con el del servidor. React usa leerEnServidor durante la
// hidratación y, justo después, cambia al valor real sin errores.

import { useSyncExternalStore } from "react"

const CONSULTA_TACTIL = "(pointer: coarse)"

function suscribir(avisarCambio: () => void) {
  const consulta = window.matchMedia(CONSULTA_TACTIL)
  consulta.addEventListener("change", avisarCambio)
  // La función que se devuelve es la "limpieza": React la llama cuando el
  // componente se desmonta (desaparece de la pantalla).
  return () => consulta.removeEventListener("change", avisarCambio)
}

function leerEnNavegador(): boolean {
  return "ontouchstart" in window || window.matchMedia(CONSULTA_TACTIL).matches
}

function leerEnServidor(): boolean {
  return false
}

export function useEsTactil(): boolean {
  return useSyncExternalStore(suscribir, leerEnNavegador, leerEnServidor)
}
