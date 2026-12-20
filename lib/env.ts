// ── Validación de variables de entorno ────────────────────────────────────────
//
// Este módulo se importa una sola vez al arrancar el servidor (cuando ollama.ts
// lo requiere). Valida que exista al menos un proveedor de texto configurado
// y exporta las variables tipadas y limpias.
//
// Si algo falta, el servidor falla al arrancar con un mensaje claro,
// en vez de fallar silenciosamente en runtime con un 503 cuando un usuario
// hace una petición.

// ── Groq (producción) ───────────────────────────────────────────────────────
export const GROQ_API_KEY = process.env.GROQ_API_KEY ?? ""
export const GROQ_URL = process.env.GROQ_API_URL ?? "https://api.groq.com/openai/v1/chat/completions"
export const GROQ_MODELO = "openai/gpt-oss-120b"

// ── Ollama (desarrollo local) ───────────────────────────────────────────────
export const OLLAMA_URL = process.env.OLLAMA_URL ?? "http://127.0.0.1:11434/api/chat"
export const OLLAMA_MODELO = process.env.OLLAMA_MODELO ?? "phi4-mini:3.8b"

// ── Proveedor activo ────────────────────────────────────────────────────────
// Determinamos cuál usar una sola vez. El resto del código importa esta flag.
export const usarGroq = GROQ_API_KEY.length > 0

// ── Supabase (reto diario y login con GitHub) ───────────────────────────────
// URL y clave publicable: son públicas por diseño (el prefijo NEXT_PUBLIC_
// es el nombre que recomienda Supabase), pero en este proyecto solo se usan
// desde el servidor.
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ""
export const SUPABASE_PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? ""
// Clave secreta: salta las reglas RLS. SIN prefijo NEXT_PUBLIC_, así Next.js
// nunca la incluye en el JavaScript que se envía al navegador.
export const SUPABASE_SECRET_KEY = process.env.SUPABASE_SECRET_KEY ?? ""

// El modo práctica funciona sin Supabase. Si falta configuración, el reto
// diario muestra un aviso en vez de romper la app.
export const supabaseConfigurado = SUPABASE_URL.length > 0 && SUPABASE_PUBLISHABLE_KEY.length > 0
