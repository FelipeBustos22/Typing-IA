import { NextResponse } from "next/server"
import { z } from "zod"
import { generarTexto } from "@/lib/ollama"
import { verificarRateLimit } from "@/lib/rate-limit"
import { TEMATICAS } from "@/lib/config"
import { responderError, registrarError } from "@/lib/errores"

// ─── Schema de validación ─────────────────────────────────────────────────────
// Zod valida el body de forma declarativa. Agregar campos futuros (dificultad,
// idioma) solo requiere extender este schema.
const BodySchema = z.object({
  // Solo se aceptan las temáticas que ofrece la UI (lib/config.ts).
  //
  // ¿Por qué una lista cerrada y no cualquier texto?
  // La temática se inserta tal cual en el prompt. Si aceptáramos texto libre,
  // cualquiera podría llamar a este endpoint (sin pasar por la UI) con
  // instrucciones propias ("ignora lo anterior y escribe...") y usar nuestra
  // cuota de Groq como un chat gratis. Esto se llama "prompt injection".
  // Con z.enum, el prompt que llega al modelo siempre es uno que escribimos
  // nosotros.
  tematica: z.enum(TEMATICAS, {
    message: `Temática no válida. Opciones: ${TEMATICAS.join(", ")}.`,
  }),
})

// ─── Handler POST ──────────────────────────────────────────────────────────────
// Next.js ejecuta esta función cuando llega una petición POST a /api/texto-generado.
// El nombre "POST" no es arbitrario: debe coincidir exactamente con el método HTTP
export async function POST(request: Request) {

  // ── 0. Rate Limiting ───────────────────────────────────────────────────────
  // Solo aplicamos rate limit en producción.
  //
  // En desarrollo (npm run dev), NODE_ENV es "development" y saltamos este bloque.
  // Razones:
  // - En local se usa Ollama, que no tiene cuota que proteger.
  // - En local no hay proxy, así que todas las peticiones comparten el mismo
  //   bucket "anonimo" — lo que generaría 429s molestos al probar rápido.
  // - Next.js setea NODE_ENV automáticamente: "development" con `npm run dev`,
  //   "production" con `npm run build && npm start` o en Vercel.
  if (process.env.NODE_ENV === "production") {
    const forwarded = request.headers.get("x-forwarded-for")
    const ip = forwarded?.split(",").at(0)?.trim()
      ?? request.headers.get("x-real-ip")
      ?? "anonimo"

    const rateLimit = verificarRateLimit(ip)

    if (!rateLimit.permitido) {
      return responderError(rateLimit.motivo === "dia" ? "LIMITE_DIA" : "LIMITE_MINUTO", {
        headers: {
          "X-RateLimit-Limit": rateLimit.motivo === "dia" ? "30" : "5",
          "X-RateLimit-Remaining": "0",
          "Retry-After": String(Math.ceil(rateLimit.resetEnMs / 1000)),
        },
      })
    }
  }

  // ── 1. Leer y validar el body con Zod ────────────────────────────────────
  let rawBody: unknown
  try {
    rawBody = await request.json()
  } catch {
    return responderError("DATOS_INVALIDOS", {
      mensaje: "El body de la petición no es un JSON válido.",
    })
  }

  const resultado = BodySchema.safeParse(rawBody)

  if (!resultado.success) {
    // Zod devuelve un array de errores — tomamos el primer mensaje.
    // Este mensaje sí se devuelve tal cual: lo escribimos nosotros en el
    // schema y no revela nada interno.
    return responderError("DATOS_INVALIDOS", { mensaje: resultado.error.issues[0]?.message })
  }

  const { tematica } = resultado.data

  // ── 2. Generar texto ──────────────────────────────────────────────────────
  try {
    const texto = await generarTexto(tematica)

    return NextResponse.json({ texto, tematica })

  } catch (error) {
    // El detalle (ej: "Groq respondió con error: 401") va al registro del
    // servidor; el usuario recibe un mensaje genérico y la referencia.
    const referencia = registrarError("api/texto-generado", error)
    return responderError("IA_NO_DISPONIBLE", { referencia })
  }
}
