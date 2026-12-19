// ── Generador de texto ────────────────────────────────────────────────────────
//
// Punto de entrada para generar texto. Combina:
// - lib/prompts.ts → construye el prompt con los parámetros adecuados
// - lib/providers/ → ejecuta el prompt contra el proveedor activo (Groq/Ollama)
// - lib/normalizar.ts → limpia la respuesta para que sea "tecleable"
//
// El Route Handler solo necesita llamar a generarTexto(tematica).

import { construirPrompt } from "@/lib/prompts"
import { proveedor } from "@/lib/providers"
import { normalizarTexto } from "@/lib/normalizar"

/**
 * Genera un texto sobre la temática recibida.
 * El proveedor (Groq o Ollama) se elige automáticamente según el entorno.
 */
export async function generarTexto(tematica: string): Promise<string> {
  const prompt = construirPrompt({ tematica })
  const textoCrudo = await proveedor.generar(prompt)

  // Normalizamos aquí, en el servidor, para que el cliente reciba siempre
  // texto que se pueda escribir, sin importar qué proveedor lo generó.
  const texto = normalizarTexto(textoCrudo)

  // Un texto vacío dejaría al motor de tipeo sin nada que escribir.
  // Lanzar un error aquí hace que el Route Handler responda 503 y la UI
  // muestre el mensaje de error con la opción de reintentar.
  if (!texto) {
    throw new Error("El modelo devolvió un texto vacío.")
  }

  return texto
}
