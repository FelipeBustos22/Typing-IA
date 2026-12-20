// ── Cliente de Supabase con la clave secreta ─────────────────────────────────
//
// Se usa para LEER Y ESCRIBIR DATOS (retos, y en la etapa 2, intentos).
// La clave secreta salta las reglas RLS, por eso:
//   - Solo se importa desde código de servidor (Route Handlers).
//   - La variable SUPABASE_SECRET_KEY no tiene prefijo NEXT_PUBLIC_, así que
//     aunque alguien importara este archivo en un componente cliente por
//     error, en el navegador la clave valdría "" y no se filtraría.
//
// Antes de escribir datos de un usuario, el Route Handler debe comprobar quién
// es con obtenerUsuarioSesion() (lib/supabase/sesion.ts).

import { createClient } from "@supabase/supabase-js"
import type { Database } from "@/types/supabase"
import { SUPABASE_URL, SUPABASE_SECRET_KEY } from "@/lib/env"

export function crearClienteAdmin() {
  if (!SUPABASE_URL || !SUPABASE_SECRET_KEY) {
    throw new Error("Supabase no está configurado: revisa las variables en .env.local.")
  }

  return createClient<Database>(SUPABASE_URL, SUPABASE_SECRET_KEY, {
    // Este cliente no representa a ningún usuario: no guarda ni renueva sesiones.
    auth: { persistSession: false, autoRefreshToken: false },
  })
}
