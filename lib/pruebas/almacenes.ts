// ── Almacenes falsos para los tests ───────────────────────────────────────────
//
// Implementan los mismos contratos que los almacenes de Supabase, pero en
// memoria. Así los tests prueban las reglas del reto sin base de datos real.
// Solo los importan archivos *.test.ts: nunca llegan a la aplicación.

import type { IAlmacenIntentos, IIntentoGuardado } from "@/lib/intentos"
import type { IPulsacion } from "@/lib/motor"

/** Registro de alguien que escribe `texto` tecla a tecla, cada 300 ms. */
export function escribirTexto(texto: string): IPulsacion[] {
  return [...texto].map((tecla, i) => ({ t: 500 + i * 300, tecla }))
}

/** Almacén de intentos en memoria, con el mismo comportamiento que el de Supabase. */
export function crearAlmacenIntentosFalso() {
  const filas = new Map<string, IIntentoGuardado & { terminadoEn?: string; pulsaciones?: IPulsacion[] }>()
  const clave = (usuarioId: string, fecha: string) => `${usuarioId}|${fecha}`

  const almacen: IAlmacenIntentos = {
    async buscar(usuarioId, fecha) {
      return filas.get(clave(usuarioId, fecha)) ?? null
    },
    async crearSiNoExiste(usuarioId, fecha, iniciadoEn) {
      if (filas.has(clave(usuarioId, fecha))) return
      filas.set(clave(usuarioId, fecha), {
        estado: "en_curso", iniciadoEn, wpm: null, wpmBruto: null, precision: null, tiempoMs: null, motivoRechazo: null,
      })
    },
    async finalizar(usuarioId, fecha, datos) {
      const fila = filas.get(clave(usuarioId, fecha))
      if (fila?.estado !== "en_curso") return  // igual que el WHERE estado = 'en_curso'
      filas.set(clave(usuarioId, fecha), {
        ...fila,
        estado: datos.estado,
        wpm: datos.resultado?.wpm ?? null,
        wpmBruto: datos.resultado?.wpmBruto ?? null,
        precision: datos.resultado?.precision ?? null,
        tiempoMs: datos.tiempoMs,
        motivoRechazo: datos.motivoRechazo,
        terminadoEn: datos.terminadoEn,
        pulsaciones: datos.pulsaciones,
      })
    },
    async obtenerPulsaciones(usuarioId, fecha) {
      return filas.get(clave(usuarioId, fecha))?.pulsaciones ?? null
    },
    async listarCompletados(fecha) {
      return [...filas.entries()]
        .filter(([k, fila]) => k.endsWith(`|${fecha}`) && fila.estado === "completado")
        .map(([k, fila]) => ({
          usuarioId: k.split("|")[0] ?? "",
          usuario: k.split("|")[0] ?? "",
          avatarUrl: null,
          wpm: fila.wpm ?? 0,
          precision: fila.precision ?? 0,
          terminadoEn: fila.terminadoEn ?? "",
        }))
    },
  }
  return { almacen, filas }
}
