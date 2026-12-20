// ── Intento oficial del reto diario ───────────────────────────────────────────
//
// Reglas del intento oficial (decididas con el dueño del proyecto):
// - Uno por usuario y día. Se "gasta" cuando el servidor muestra el texto,
//   no cuando se termina: así nadie puede ver el texto, abandonar y volver.
// - El reloj es del servidor: corre desde que mostró el texto. Si recargas la
//   página, el intento sigue en curso y el reloj no se detiene.
// - El resultado lo calcula el servidor reproduciendo las pulsaciones
//   (lib/verificacion.ts).
// - Después se puede jugar el mismo texto como práctica, sin que cuente.
//
// Igual que lib/reto.ts, estas funciones reciben el "almacén" como parámetro
// (inyección de dependencias): en producción es Supabase y en los tests un
// objeto en memoria.

import { RETO } from "@/lib/config"
import type { IPulsacion, IResultadosFinales } from "@/lib/motor"
import { armarRanking, type IIntentoRanking } from "@/lib/ranking"
import { verificarIntento } from "@/lib/verificacion"
import type { EstadoIntento, IReto } from "@/types"

// ── Contrato del almacén ─────────────────────────────────────────────────────

export interface IIntentoGuardado {
  estado: "en_curso" | "completado" | "rechazado"
  iniciadoEn: string  // fecha y hora ISO, del reloj del servidor
  wpm: number | null
  wpmBruto: number | null
  precision: number | null
  tiempoMs: number | null
  motivoRechazo: string | null
}

export interface IFinalizacion {
  estado: "completado" | "rechazado"
  terminadoEn: string
  tiempoMs: number
  pulsaciones: IPulsacion[]
  resultado: IResultadosFinales | null    // solo si es válido
  motivoRechazo: string | null            // solo si se rechazó
}

export interface IAlmacenIntentos {
  buscar(usuarioId: string, fecha: string): Promise<IIntentoGuardado | null>
  /** Crea el intento si no existe; si ya existe, no hace nada. */
  crearSiNoExiste(usuarioId: string, fecha: string, iniciadoEn: string): Promise<void>
  /** Guarda el resultado, solo si el intento sigue "en_curso". */
  finalizar(usuarioId: string, fecha: string, datos: IFinalizacion): Promise<void>
  /** Intentos completados del día, con los datos públicos de cada jugador. */
  listarCompletados(fecha: string): Promise<IIntentoRanking[]>
}

// ── Funciones ────────────────────────────────────────────────────────────────

/** Traduce lo guardado al estado que ve el jugador. */
export async function consultarIntento(
  usuarioId: string,
  reto: IReto,
  almacen: IAlmacenIntentos,
  ahora: Date,
): Promise<EstadoIntento> {
  const intento = await almacen.buscar(usuarioId, reto.fecha)
  if (!intento) return { estado: "sin_intento" }

  if (intento.estado === "en_curso") {
    const msTranscurridos = ahora.getTime() - Date.parse(intento.iniciadoEn)
    // "Vencido" no se guarda: se deduce del reloj cada vez que se consulta.
    if (msTranscurridos > RETO.tiempoMaximoIntentoMs) {
      return { estado: "vencido", texto: reto.texto }
    }
    return { estado: "en_curso", texto: reto.texto, msTranscurridos }
  }

  if (intento.estado === "rechazado") {
    return {
      estado: "rechazado",
      texto: reto.texto,
      motivo: intento.motivoRechazo ?? "no se pudo verificar el intento.",
    }
  }

  // Completado: el puesto se calcula en el momento, porque cambia a medida
  // que juegan los demás.
  const ranking = armarRanking(await almacen.listarCompletados(reto.fecha), usuarioId)

  return {
    estado: "completado",
    texto: reto.texto,
    resultado: {
      wpm: intento.wpm ?? 0,
      wpmBruto: intento.wpmBruto ?? 0,
      precision: intento.precision ?? 0,
      tiempo: Math.round((intento.tiempoMs ?? 0) / 100) / 10,
      puesto: ranking.find(fila => fila.esTuyo)?.puesto ?? null,
      participantes: ranking.length,
    },
  }
}

/**
 * Empieza el intento oficial: anota la hora del servidor y devuelve el estado.
 * Si ya existía (por ejemplo, el jugador recargó la página), NO lo reinicia:
 * devuelve el que hay, con el reloj corriendo desde el primer inicio.
 */
export async function comenzarIntento(
  usuarioId: string,
  reto: IReto,
  almacen: IAlmacenIntentos,
  ahora: Date,
): Promise<EstadoIntento> {
  await almacen.crearSiNoExiste(usuarioId, reto.fecha, ahora.toISOString())
  return consultarIntento(usuarioId, reto, almacen, ahora)
}

/**
 * Recibe el registro de pulsaciones, lo verifica y guarda el resultado.
 * Si no hay un intento en curso (no empezó, o ya terminó), no cambia nada y
 * devuelve el estado actual.
 */
export async function finalizarIntento(
  usuarioId: string,
  reto: IReto,
  pulsaciones: IPulsacion[],
  almacen: IAlmacenIntentos,
  ahora: Date,
): Promise<EstadoIntento> {
  const intento = await almacen.buscar(usuarioId, reto.fecha)

  if (intento?.estado === "en_curso") {
    const tiempoMs = ahora.getTime() - Date.parse(intento.iniciadoEn)
    const verificacion = verificarIntento(reto.texto, pulsaciones, tiempoMs)

    await almacen.finalizar(usuarioId, reto.fecha, {
      estado: verificacion.valido ? "completado" : "rechazado",
      terminadoEn: ahora.toISOString(),
      tiempoMs,
      pulsaciones,
      resultado: verificacion.valido ? verificacion.resultado : null,
      motivoRechazo: verificacion.valido ? null : verificacion.motivo,
    })
  }

  return consultarIntento(usuarioId, reto, almacen, ahora)
}
