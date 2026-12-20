// ── Verificación de un intento oficial (función pura) ────────────────────────
//
// El navegador no es de confianza: cualquiera puede abrir las herramientas de
// desarrollo y enviar lo que quiera. Por eso el servidor NO recibe "saqué
// 120 WPM", sino la lista de pulsaciones, y calcula él mismo el resultado:
//
// 1. El TIEMPO lo mide el servidor: desde que mostró el texto hasta que llegó
//    el registro. El navegador no puede acortarlo.
// 2. El registro se REPRODUCE con las mismas reglas del motor (lib/motor.ts):
//    de ahí salen los caracteres correctos, los errores y la precisión.
// 3. Se rechaza lo imposible: registro desordenado o más largo que el tiempo
//    real, texto sin terminar, velocidad sobrehumana o fuera de plazo.
//
// Límite honesto: un programa que tecleara de verdad en el navegador, a
// velocidad humana, pasaría estas pruebas. Detectar eso exige técnicas mucho
// más complejas; para un ranking de este tamaño, esto cierra las trampas
// fáciles (inventar el resultado, el tiempo o el texto).

import { RETO } from "@/lib/config"
import {
  calcularMetricas,
  estaTerminado,
  reproducirPulsaciones,
  type IPulsacion,
  type IResultadosFinales,
} from "@/lib/motor"

export type ResultadoVerificacion =
  | { valido: true; resultado: IResultadosFinales }
  | { valido: false; motivo: string }

/**
 * @param texto           texto oficial del reto
 * @param pulsaciones     registro enviado por el navegador
 * @param msTranscurridos tiempo real medido por el servidor (fin - inicio)
 */
export function verificarIntento(
  texto: string,
  pulsaciones: IPulsacion[],
  msTranscurridos: number,
): ResultadoVerificacion {
  if (msTranscurridos > RETO.tiempoMaximoIntentoMs) {
    return { valido: false, motivo: "se agotó el tiempo máximo del intento." }
  }

  // Los momentos de las pulsaciones tienen que ir en orden...
  let ultimoMomento = 0
  for (const pulsacion of pulsaciones) {
    if (pulsacion.t < ultimoMomento) {
      return { valido: false, motivo: "el registro de pulsaciones está desordenado." }
    }
    ultimoMomento = pulsacion.t
  }

  // ...y no pueden durar más que el tiempo real (con un margen por la red).
  if (ultimoMomento > msTranscurridos + RETO.toleranciaRelojMs) {
    return { valido: false, motivo: "el registro dura más que el tiempo real del intento." }
  }

  const estadoFinal = reproducirPulsaciones(texto, pulsaciones)
  if (!estaTerminado(estadoFinal)) {
    return { valido: false, motivo: "el registro no completa el texto." }
  }

  const segundos = msTranscurridos / 1000
  const metricas = calcularMetricas(estadoFinal, segundos)

  if (metricas.wpmBruto > RETO.wpmMaximo) {
    return { valido: false, motivo: "la velocidad supera lo humanamente posible." }
  }

  return {
    valido: true,
    resultado: { ...metricas, tiempo: Math.round(segundos * 10) / 10 },
  }
}
