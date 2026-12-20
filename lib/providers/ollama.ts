import { OLLAMA_URL, OLLAMA_MODELO } from "@/lib/env"
import { IA } from "@/lib/config"
import type { IProveedorTexto } from "./types"

interface IRespuestaOllama {
  message: { content: string }
}

export const ollamaProvider: IProveedorTexto = {
  nombre: "Ollama",

  async generar(prompt: string): Promise<string> {
    const respuesta = await fetch(OLLAMA_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: OLLAMA_MODELO,
        messages: [{ role: "user", content: prompt }],
        stream: false,
      }),
      // Mismo límite de espera que Groq (ver IA.tiempoMaximoMs en lib/config.ts).
      signal: AbortSignal.timeout(IA.tiempoMaximoMs),
    })

    if (!respuesta.ok) {
      throw new Error(
        `${this.nombre} respondió con error: ${respuesta.status} ${respuesta.statusText}`
      )
    }

    const datos: IRespuestaOllama = await respuesta.json()
    return datos.message.content.trim()
  },
}
