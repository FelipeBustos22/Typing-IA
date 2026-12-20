// ── Cliente API tipado ────────────────────────────────────────────────────────
//
// Centraliza todas las llamadas al backend en funciones tipadas.
// Los componentes importan estas funciones en vez de hacer fetch inline.
//
// Beneficios:
// - Un solo lugar para cambiar URLs, headers, manejo de errores
// - Fácil de mockear en tests
// - Agregar nuevos endpoints solo requiere una nueva función aquí

import type { IPulsacion } from "@/lib/motor"
import type { CodigoError, EstadoIntento, IFantasmasDelDia, IRespuestaError, IRetoHoy, ITextoGenerado } from "@/types"

// ── Errores ───────────────────────────────────────────────────────────────────

const MENSAJE_SIN_CONEXION = "no hay conexión con el servidor. revisa tu internet e intenta de nuevo."
const MENSAJE_INESPERADO = "ocurrió un error inesperado. intenta de nuevo en unos segundos."

/**
 * Error de una llamada a nuestra API. Su `message` siempre se puede mostrar
 * al usuario tal cual (nunca trae detalles técnicos).
 *
 * ¿Por qué una clase propia y no un Error normal? Porque además del mensaje
 * trae el `codigo`, y con él el componente decide QUÉ HACER: por ejemplo,
 * con "SIN_SESION" muestra el botón de entrar en vez de "reintentar".
 */
export class ErrorAPI extends Error {
  /** null cuando el error no vino de nuestra API (sin conexión, error de la plataforma...). */
  codigo: CodigoError | null
  /** Para buscar el error en el registro del servidor (solo en errores inesperados). */
  referencia: string | null

  constructor(mensaje: string, codigo: CodigoError | null = null, referencia: string | null = null) {
    super(mensaje)
    this.name = "ErrorAPI"
    this.codigo = codigo
    this.referencia = referencia
  }
}

/**
 * Convierte cualquier error atrapado en un ErrorAPI mostrable.
 * Si no es un ErrorAPI (un bug nuestro en el cliente, por ejemplo), lo
 * escribe en la consola del navegador y devuelve el mensaje genérico.
 */
export function aErrorAPI(error: unknown): ErrorAPI {
  if (error instanceof ErrorAPI) return error
  console.error(error)
  return new ErrorAPI(MENSAJE_INESPERADO)
}

/**
 * Hace la petición y devuelve el JSON, o lanza un ErrorAPI.
 * Todas las funciones de abajo pasan por aquí: el manejo de errores vive en
 * un solo lugar.
 */
async function pedirJSON<T>(url: string, opciones?: RequestInit): Promise<T> {
  let respuesta: Response
  try {
    respuesta = await fetch(url, opciones)
  } catch {
    // fetch solo LANZA cuando no llegó ninguna respuesta: sin internet,
    // servidor apagado, DNS... Un 500 o un 404 NO lanzan: llegan como
    // respuesta con ok = false (eso se maneja abajo).
    throw new ErrorAPI(MENSAJE_SIN_CONEXION)
  }

  if (respuesta.ok) return respuesta.json() as Promise<T>

  // Intentamos leer nuestro formato de error (IRespuestaError). Puede no
  // venir: si falla la plataforma (ej: Vercel corta una función que tardó
  // demasiado) la respuesta es una página HTML, y .json() lanzaría
  // "Unexpected token <". En ese caso usamos el mensaje genérico.
  const datos = (await respuesta.json().catch(() => null)) as Partial<IRespuestaError> | null

  throw new ErrorAPI(
    typeof datos?.error === "string" ? datos.error : MENSAJE_INESPERADO,
    datos?.codigo ?? null,
    datos?.referencia ?? null,
  )
}

// ── Endpoints ─────────────────────────────────────────────────────────────────

/**
 * Pide al backend que genere un texto sobre la temática indicada.
 * Lanza un ErrorAPI si la petición falla.
 */
export function generarTextoAPI(tematica: string): Promise<ITextoGenerado> {
  return pedirJSON<ITextoGenerado>("/api/texto-generado", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ tematica }),
  })
}

/**
 * Pide los datos del reto de hoy y el estado de tu intento oficial (requiere
 * sesión iniciada: el navegador envía las cookies de sesión automáticamente
 * porque la petición es al mismo dominio). El texto solo viene si el intento
 * ya empezó. Lanza un ErrorAPI si la petición falla.
 */
export function obtenerRetoHoyAPI(): Promise<IRetoHoy> {
  return pedirJSON<IRetoHoy>("/api/reto/hoy")
}

/** Empieza el intento oficial: desde aquí corre el reloj del servidor. */
export function comenzarIntentoAPI(): Promise<EstadoIntento> {
  return pedirJSON<EstadoIntento>("/api/reto/intento", { method: "POST" })
}

/** Envía el registro de pulsaciones para que el servidor lo verifique. */
export function enviarResultadoAPI(fecha: string, pulsaciones: IPulsacion[]): Promise<EstadoIntento> {
  return pedirJSON<EstadoIntento>("/api/reto/intento/resultado", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ fecha, pulsaciones }),
  })
}

/** Pide los fantasmas del reto de hoy (solo si ya terminaste tu intento oficial). */
export function obtenerFantasmasAPI(): Promise<IFantasmasDelDia> {
  return pedirJSON<IFantasmasDelDia>("/api/reto/fantasmas")
}
