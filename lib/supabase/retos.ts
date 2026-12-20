// ── Almacén de retos en Supabase ──────────────────────────────────────────────
// Implementa el contrato IAlmacenRetos de lib/reto.ts con la tabla public.retos.

import type { IAlmacenRetos } from "@/lib/reto"
import { crearClienteAdmin } from "@/lib/supabase/admin"

export function crearAlmacenRetos(): IAlmacenRetos {
  const supabase = crearClienteAdmin()

  return {
    async buscar(fecha) {
      const { data, error } = await supabase
        .from("retos")
        .select("tematica, texto")
        .eq("fecha", fecha)
        .maybeSingle() // null si no hay fila, en vez de error

      if (error) throw new Error(`No se pudo leer el reto: ${error.message}`)
      return data
    },

    async insertarSiNoExiste(reto) {
      // upsert + ignoreDuplicates = "INSERT ... ON CONFLICT (fecha) DO NOTHING":
      // si otra petición ya guardó el reto de esa fecha, esta no hace nada.
      const { error } = await supabase
        .from("retos")
        .upsert(reto, { onConflict: "fecha", ignoreDuplicates: true })

      if (error) throw new Error(`No se pudo guardar el reto: ${error.message}`)
    },
  }
}
