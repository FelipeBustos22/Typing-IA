// ── Fantasma: un intento repetido a su ritmo original ─────────────────────────
//
// Un fantasma es el registro de pulsaciones de un intento oficial. Para
// dibujarlo mientras juegas hace falta saber "dónde iba el fantasma a los N
// milisegundos". Lo calculamos en dos pasos:
//
//   1. calcularRecorrido: reproduce el registro UNA vez con las reglas del
//      motor (lib/motor.ts) y anota la posición tras cada pulsación.
//   2. posicionFantasma: en cada cuadro de la animación, busca en ese
//      recorrido la última pulsación que ya "ocurrió".
//
// Funciones puras, sin React: se testean solas.

import {
  accionDesdePulsacion,
  aplicarAccion,
  calcularMetricas,
  crearEstadoInicial,
  type IPulsacion,
  type IResultadosFinales,
} from "@/lib/motor"

export interface IRecorridoFantasma {
  /** Momento de cada pulsación, en ms desde la PRIMERA (que vale 0). */
  tiempos: number[]
  /** Posición del cursor del fantasma justo después de cada pulsación. */
  posiciones: number[]
  /** Lo que tardó en escribir: de la primera a la última pulsación. */
  duracionMs: number
  /**
   * Sus cifras medidas igual que tu práctica (desde la primera tecla), para
   * compararlas lado a lado. Pueden diferir un poco de su resultado oficial,
   * que cuenta desde que apareció el texto.
   */
  resultados: IResultadosFinales
}

/**
 * Reproduce el registro y anota el recorrido del fantasma.
 *
 * Los tiempos se cuentan desde su primera tecla (no desde que apareció el
 * texto): así el fantasma arranca junto con tu primera tecla y la carrera
 * compara solo la escritura, sin el tiempo de reacción.
 */
export function calcularRecorrido(texto: string, pulsaciones: IPulsacion[]): IRecorridoFantasma {
  const origen = pulsaciones[0]?.t ?? 0
  let estado = crearEstadoInicial(texto)
  const tiempos: number[] = []
  const posiciones: number[] = []

  for (const pulsacion of pulsaciones) {
    estado = aplicarAccion(estado, accionDesdePulsacion(pulsacion), texto)
    tiempos.push(pulsacion.t - origen)
    posiciones.push(estado.indice)
  }

  const duracionMs = tiempos.at(-1) ?? 0
  const segundos = duracionMs / 1000
  return {
    tiempos,
    posiciones,
    duracionMs,
    resultados: { ...calcularMetricas(estado, segundos), tiempo: Math.round(segundos * 10) / 10 },
  }
}

/** Posición del fantasma `ms` milisegundos después de su primera tecla. */
export function posicionFantasma(recorrido: IRecorridoFantasma, ms: number): number {
  // Búsqueda binaria de la última pulsación con tiempo <= ms. Se llama unas
  // 60 veces por segundo: con un texto de 400 pulsaciones son ~9 pasos en vez
  // de recorrer las 400.
  let bajo = 0
  let alto = recorrido.tiempos.length - 1
  let encontrada = -1

  while (bajo <= alto) {
    const medio = Math.floor((bajo + alto) / 2)
    if ((recorrido.tiempos[medio] ?? Infinity) <= ms) {
      encontrada = medio
      bajo = medio + 1
    } else {
      alto = medio - 1
    }
  }

  return encontrada === -1 ? 0 : (recorrido.posiciones[encontrada] ?? 0)
}

/**
 * Diferencia de tiempo al terminar, en segundos con un decimal.
 * Negativa: le ganaste al fantasma. Positiva: el fantasma fue más rápido.
 */
export function diferenciaConFantasma(tuTiempoS: number, recorrido: IRecorridoFantasma): number {
  // Con su tiempo ya redondeado (el que se muestra): así la diferencia
  // coincide con la resta de las dos cifras que ve el jugador.
  return Math.round((tuTiempoS - recorrido.resultados.tiempo) * 10) / 10
}
