// ── Almacén de intentos en Supabase ───────────────────────────────────────────
// Implementa el contrato IAlmacenIntentos de lib/intentos.ts con la tabla
// public.intentos. SOLO servidor (usa la clave secreta).

import type { IAlmacenIntentos, IIntentoGuardado } from "@/lib/intentos"
import type { IPulsacion } from "@/lib/motor"
import { crearClienteAdmin } from "@/lib/supabase/admin"

export function crearAlmacenIntentos(): IAlmacenIntentos {
  const supabase = crearClienteAdmin()

  return {
    async buscar(usuarioId, fecha) {
      const { data, error } = await supabase
        .from("intentos")
        .select("estado, iniciado_en, wpm, wpm_bruto, precision, tiempo_ms, motivo_rechazo")
        .eq("usuario_id", usuarioId)
        .eq("fecha", fecha)
        .maybeSingle()

      if (error) throw new Error(`No se pudo leer el intento: ${error.message}`)
      if (!data) return null

      // Pasamos de los nombres de la base de datos (snake_case) a los del
      // código (camelCase). El CHECK de la tabla garantiza que estado es uno
      // de los tres valores, por eso el "as" es seguro.
      return {
        estado: data.estado as IIntentoGuardado["estado"],
        iniciadoEn: data.iniciado_en,
        wpm: data.wpm,
        wpmBruto: data.wpm_bruto,
        precision: data.precision,
        tiempoMs: data.tiempo_ms,
        motivoRechazo: data.motivo_rechazo,
      }
    },

    async crearSiNoExiste(usuarioId, fecha, iniciadoEn) {
      // upsert + ignoreDuplicates = INSERT ... ON CONFLICT DO NOTHING. Si el
      // jugador recarga y vuelve a "comenzar", la fila existente (con su hora
      // de inicio original) queda intacta.
      const { error } = await supabase
        .from("intentos")
        .upsert(
          { usuario_id: usuarioId, fecha, iniciado_en: iniciadoEn },
          { onConflict: "usuario_id,fecha", ignoreDuplicates: true },
        )

      if (error) throw new Error(`No se pudo crear el intento: ${error.message}`)
    },

    async finalizar(usuarioId, fecha, datos) {
      // El filtro estado = 'en_curso' hace que solo el PRIMER envío se guarde:
      // si llegan dos a la vez, el segundo ya no encuentra la fila en curso.
      const { error } = await supabase
        .from("intentos")
        .update({
          estado: datos.estado,
          terminado_en: datos.terminadoEn,
          tiempo_ms: datos.tiempoMs,
          // Copiamos solo t y tecla: si el navegador mandó campos de más,
          // no llegan a la base de datos.
          pulsaciones: datos.pulsaciones.map(({ t, tecla }) => ({ t, tecla })),
          wpm: datos.resultado?.wpm ?? null,
          wpm_bruto: datos.resultado?.wpmBruto ?? null,
          precision: datos.resultado?.precision ?? null,
          motivo_rechazo: datos.motivoRechazo,
        })
        .eq("usuario_id", usuarioId)
        .eq("fecha", fecha)
        .eq("estado", "en_curso")

      if (error) throw new Error(`No se pudo guardar el intento: ${error.message}`)
    },

    async listarCompletados(fecha) {
      // perfiles(...) trae los datos del jugador en la misma consulta, gracias
      // a la clave foránea usuario_id → perfiles.id (un "join" de SQL).
      const { data, error } = await supabase
        .from("intentos")
        .select("usuario_id, wpm, precision, terminado_en, perfiles(usuario_github, avatar_url)")
        .eq("fecha", fecha)
        .eq("estado", "completado")

      if (error) throw new Error(`No se pudo leer el ranking: ${error.message}`)

      return data.map(fila => ({
        usuarioId: fila.usuario_id,
        usuario: fila.perfiles?.usuario_github ?? "usuario",
        avatarUrl: fila.perfiles?.avatar_url ?? null,
        wpm: fila.wpm ?? 0,
        precision: fila.precision ?? 0,
        terminadoEn: fila.terminado_en ?? "",
      }))
    },

    async obtenerPulsaciones(usuarioId, fecha) {
      const { data, error } = await supabase
        .from("intentos")
        .select("pulsaciones")
        .eq("usuario_id", usuarioId)
        .eq("fecha", fecha)
        .maybeSingle()

      if (error) throw new Error(`No se pudo leer el registro: ${error.message}`)
      return aPulsaciones(data?.pulsaciones)
    },
  }
}

/**
 * La columna pulsaciones es jsonb: para TypeScript puede ser cualquier JSON.
 * Se validó con Zod al guardarla, pero comprobamos la forma otra vez al
 * leerla para no entregar al navegador algo que el motor no entienda.
 */
function aPulsaciones(valor: unknown): IPulsacion[] | null {
  if (!Array.isArray(valor)) return null
  const pulsaciones: IPulsacion[] = []
  for (const p of valor) {
    if (typeof p !== "object" || p === null) return null
    const { t, tecla } = p as Record<string, unknown>
    if (typeof t !== "number" || typeof tecla !== "string") return null
    pulsaciones.push({ t, tecla })
  }
  return pulsaciones
}
