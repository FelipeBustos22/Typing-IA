// ── Errores de la API (solo servidor) ─────────────────────────────────────────
//
// Regla del proyecto: el usuario ve un mensaje claro y SIN detalles técnicos;
// el detalle completo queda en el registro del servidor (la terminal en local,
// los logs de Vercel en producción).
//
// ¿Por qué no mostrarle el detalle al usuario?
// - No le sirve: "Invalid API key" o un error de PostgreSQL no es algo que
//   él pueda arreglar.
// - Le da pistas a un atacante sobre cómo está armado el sistema (qué base de
//   datos usamos, qué proveedor de IA, qué falló exactamente).
//
// Para no perder el hilo entre las dos partes, cada error INESPERADO recibe una
// "referencia" corta (ej: "a1b2c3d4"). Se muestra al usuario y se escribe en el
// registro junto al error real: si alguien reporta un problema con esa
// referencia, la buscas en los logs y ves qué pasó.

import { NextResponse } from "next/server"
import type { CodigoError, IRespuestaError } from "@/types"

// Código HTTP de cada error. El navegador y las herramientas (Vercel, curl)
// entienden el código; nuestro cliente usa además el campo "codigo".
const ESTADO_HTTP: Record<CodigoError, number> = {
  SIN_SESION: 401,          // no autenticado
  DATOS_INVALIDOS: 400,     // la petición está mal formada
  LIMITE_MINUTO: 429,       // demasiadas peticiones
  LIMITE_DIA: 429,
  IA_NO_DISPONIBLE: 503,    // servicio no disponible: el problema es temporal
  RETO_NO_DISPONIBLE: 503,
  INTENTO_PENDIENTE: 403,   // con sesión, pero aún no puede ver esto
}

// Mensajes para el usuario: qué pasó, en palabras simples, y qué puede hacer.
// Van en minúscula, como el resto de los textos de la interfaz.
const MENSAJES: Record<CodigoError, string> = {
  SIN_SESION: "tu sesión no está iniciada o expiró. entra con GitHub para jugar el reto.",
  DATOS_INVALIDOS: "la petición no es válida.",
  LIMITE_MINUTO: "hiciste muchas peticiones seguidas. espera un minuto e intenta de nuevo.",
  LIMITE_DIA: "llegaste al límite de textos por hoy. vuelve mañana.",
  IA_NO_DISPONIBLE: "la IA no respondió o no está disponible. intenta de nuevo en unos segundos.",
  RETO_NO_DISPONIBLE: "hubo un problema al preparar el texto del día. intenta de nuevo en unos segundos.",
  INTENTO_PENDIENTE: "termina tu intento oficial de hoy para correr contra los fantasmas.",
}

interface IOpcionesRespuestaError {
  mensaje?: string        // reemplaza el mensaje por defecto (ej: el de una validación)
  referencia?: string     // la que devolvió registrarError
  headers?: HeadersInit   // cabeceras extra (ej: Retry-After en los 429)
}

/** Construye la respuesta de error con el formato común (IRespuestaError). */
export function responderError(codigo: CodigoError, opciones: IOpcionesRespuestaError = {}) {
  const cuerpo: IRespuestaError = {
    error: opciones.mensaje ?? MENSAJES[codigo],
    codigo,
  }
  if (opciones.referencia) cuerpo.referencia = opciones.referencia

  return NextResponse.json(cuerpo, { status: ESTADO_HTTP[codigo], headers: opciones.headers })
}

/**
 * Escribe un error inesperado en el registro del servidor y devuelve una
 * referencia corta para mostrársela al usuario.
 *
 * @param contexto dónde ocurrió (ej: "api/reto/hoy"), para encontrarlo rápido en los logs
 */
export function registrarError(contexto: string, error: unknown): string {
  // randomUUID genera un identificador aleatorio; 8 caracteres bastan para
  // distinguir un error de otro en los logs de un proyecto de este tamaño.
  const referencia = crypto.randomUUID().slice(0, 8)
  console.error(`[${contexto}] referencia=${referencia}`, error)
  return referencia
}
