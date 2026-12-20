// ── Lógica del reto diario ────────────────────────────────────────────────────
//
// Dos partes:
// 1. Funciones puras (fecha, número y temática del día): no tocan la red ni
//    la base de datos, así que son fáciles de testear.
// 2. obtenerRetoDelDia: decide si hay que generar el texto o leerlo. No sabe
//    nada de Supabase ni de la IA: recibe el "almacén" y el "generador" como
//    parámetros (inyección de dependencias). En los tests se le pasan versiones
//    falsas; en producción, las reales (lib/supabase/retos.ts y generarTexto).

import { RETO, TEMATICAS, type Tematica } from "@/lib/config"
import type { IReto } from "@/types"

const MS_POR_DIA = 24 * 60 * 60 * 1000

// ─── Funciones puras ─────────────────────────────────────────────────────────

/**
 * Fecha del reto ("AAAA-MM-DD") en la zona horaria del reto.
 *
 * No sirve new Date().toISOString(): esa fecha está en UTC. A las 22:00 de
 * Chile ya es el día siguiente en UTC, y el reto cambiaría antes de tiempo.
 * Intl.DateTimeFormat convierte a cualquier zona horaria, horario de verano
 * incluido. El formato "en-CA" produce justo AAAA-MM-DD.
 */
export function calcularFechaReto(ahora: Date, zonaHoraria: string = RETO.zonaHoraria): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: zonaHoraria,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(ahora)
}

/** Número del reto: #1 el día de inicio, #2 el siguiente, etc. */
export function calcularNumeroReto(fecha: string): number {
  // Date.parse de "AAAA-MM-DD" interpreta la fecha en UTC: ambas fechas se
  // miden igual, así que la resta da días exactos.
  const dias = Math.round((Date.parse(fecha) - Date.parse(RETO.fechaInicio)) / MS_POR_DIA)
  return dias + 1
}

/** Temática del día: rota por la lista de TEMATICAS, una por día. */
export function calcularTematicaReto(fecha: string): Tematica {
  const indice = calcularNumeroReto(fecha) - 1
  const total = TEMATICAS.length
  // El doble módulo da un índice válido incluso para fechas anteriores al inicio.
  return TEMATICAS[((indice % total) + total) % total]!
}

// ─── Obtener (o crear) el reto del día ───────────────────────────────────────

/** Contrato de dónde se guardan los retos. Lo implementa lib/supabase/retos.ts. */
export interface IAlmacenRetos {
  buscar(fecha: string): Promise<{ tematica: string; texto: string } | null>
  /** Guarda el reto. Si ya existe uno para esa fecha, no hace nada. */
  insertarSiNoExiste(reto: { fecha: string; tematica: string; texto: string }): Promise<void>
}

/**
 * Devuelve el reto de la fecha indicada. La primera petición del día lo
 * genera con la IA y lo guarda; las siguientes lo leen de la base de datos.
 */
export async function obtenerRetoDelDia(
  fecha: string,
  almacen: IAlmacenRetos,
  generar: (tematica: string) => Promise<string>,
): Promise<IReto> {
  const numero = calcularNumeroReto(fecha)

  const existente = await almacen.buscar(fecha)
  if (existente) {
    return { fecha, numero, ...existente }
  }

  const tematica = calcularTematicaReto(fecha)
  const texto = await generar(tematica)
  await almacen.insertarSiNoExiste({ fecha, tematica, texto })

  // Volvemos a leer en vez de devolver el texto recién generado: si otra
  // visita creó el reto al mismo tiempo, la base de datos se quedó con el
  // SUYO (la fecha es clave primaria) y todos deben recibir ese mismo texto.
  const guardado = await almacen.buscar(fecha)
  if (!guardado) {
    throw new Error("No se pudo guardar el reto del día.")
  }
  return { fecha, numero, ...guardado }
}

/** Fecha legible para la interfaz: "2026-12-19" → "19 de diciembre". */
export function formatearFechaReto(fecha: string): string {
  // timeZone "UTC" porque new Date("AAAA-MM-DD") crea la fecha a medianoche
  // UTC; formatearla en otra zona podría mostrar el día anterior.
  return new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "long", timeZone: "UTC" })
    .format(new Date(fecha))
}
