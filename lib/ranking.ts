// ── Ranking del día (funciones puras) ────────────────────────────────────────
//
// Orden del ranking:
//   1. Más WPM neto (velocidad útil: solo caracteres correctos).
//   2. Si empatan, más precisión.
//   3. Si siguen empatados, quien terminó antes.
// Solo entran los intentos con la precisión mínima (RETO.precisionMinimaRanking):
// así nadie sube escribiendo rápido pero lleno de errores.
//
// Se calcula en TypeScript (y no en SQL) para poder testear estas reglas sin
// base de datos. Con muchos miles de jugadores por día convendría moverlo a
// una vista SQL con rank(); a la escala de este proyecto no hace falta.

import { RETO } from "@/lib/config"
import type { IFilaRanking } from "@/types"

/** Un intento completado, con los datos públicos de su jugador. */
export interface IIntentoRanking {
  usuarioId: string
  usuario: string
  avatarUrl: string | null
  wpm: number
  precision: number
  terminadoEn: string  // fecha y hora ISO
}

export function entraAlRanking(precision: number): boolean {
  return precision >= RETO.precisionMinimaRanking
}

/** Comparador para .sort(): negativo si `a` va antes que `b`. */
export function compararIntentos(a: IIntentoRanking, b: IIntentoRanking): number {
  if (a.wpm !== b.wpm) return b.wpm - a.wpm
  if (a.precision !== b.precision) return b.precision - a.precision
  return Date.parse(a.terminadoEn) - Date.parse(b.terminadoEn)
}

/** Los intentos que entran al ranking, del #1 al último. */
export function ordenarRanking(intentos: IIntentoRanking[]): IIntentoRanking[] {
  return intentos
    // filter devuelve un array NUEVO; por eso el sort() de abajo (que ordena
    // "en el lugar") no modifica el array que nos pasaron.
    .filter(intento => entraAlRanking(intento.precision))
    .sort(compararIntentos)
}

/**
 * Filtra, ordena y numera los intentos.
 * @param usuarioActualId para marcar la fila del jugador que mira (null sin sesión)
 */
export function armarRanking(intentos: IIntentoRanking[], usuarioActualId: string | null): IFilaRanking[] {
  return ordenarRanking(intentos)
    .map((intento, indice) => ({
      puesto: indice + 1,
      usuario: intento.usuario,
      avatarUrl: intento.avatarUrl,
      wpm: intento.wpm,
      precision: intento.precision,
      esTuyo: intento.usuarioId === usuarioActualId,
    }))
}
