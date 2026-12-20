// ── POST /api/reto/intento/resultado ─────────────────────────────────────────
//
// Recibe el registro de pulsaciones del intento oficial, lo verifica
// reproduciéndolo (lib/verificacion.ts), guarda el resultado y devuelve el
// estado final con el puesto en el ranking.
//
// El navegador NO envía su WPM ni su precisión: solo las pulsaciones. Todo
// número que aparece en el ranking lo calculó el servidor.

import { NextResponse } from "next/server"
import { z } from "zod"
import { RETO } from "@/lib/config"
import { responderError, registrarError } from "@/lib/errores"
import { finalizarIntento } from "@/lib/intentos"
import { TECLA_BORRAR, TECLA_BORRAR_PALABRA } from "@/lib/motor"
import { calcularNumeroReto } from "@/lib/reto"
import { crearAlmacenIntentos } from "@/lib/supabase/intentos"
import { crearAlmacenRetos } from "@/lib/supabase/retos"
import { obtenerUsuarioSesion } from "@/lib/supabase/sesion"

// Un texto de reto ronda los 450 caracteres; con correcciones, un registro
// normal tiene unas 500-700 pulsaciones. 5000 da margen de sobra y evita que
// alguien nos haga procesar listas enormes.
const MAX_PULSACIONES = 5000
const MAX_BYTES = 300_000

const CuerpoSchema = z.object({
  // La fecha del reto que se jugó (no "hoy"): si empezaste a las 23:58 y
  // terminaste a las 00:03, el intento sigue siendo del día anterior.
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { message: "Fecha no válida." }),
  pulsaciones: z
    .array(
      z.object({
        t: z.number().int().nonnegative().max(RETO.tiempoMaximoIntentoMs + RETO.toleranciaRelojMs),
        // Un carácter (una sola letra, aunque ocupe dos "unidades" como un
        // emoji) o una de las dos correcciones.
        tecla: z.union([
          z.literal(TECLA_BORRAR),
          z.literal(TECLA_BORRAR_PALABRA),
          z.string().refine(tecla => [...tecla].length === 1, { message: "Tecla no válida." }),
        ]),
      }),
    )
    .min(1, { message: "El registro está vacío." })
    .max(MAX_PULSACIONES, { message: "El registro es demasiado largo." }),
})

export async function POST(request: Request) {
  // La hora de llegada se anota lo PRIMERO: el tiempo que tarde el servidor
  // en validar y consultar la base de datos no debe sumarse al jugador.
  const recibidoEn = new Date()

  const usuario = await obtenerUsuarioSesion()
  if (!usuario) return responderError("SIN_SESION")

  // Rechazamos cuerpos gigantes antes de leerlos en memoria.
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BYTES) {
    return responderError("DATOS_INVALIDOS", { mensaje: "El registro es demasiado grande." })
  }

  let cuerpo: unknown
  try {
    cuerpo = await request.json()
  } catch {
    return responderError("DATOS_INVALIDOS", { mensaje: "El body de la petición no es un JSON válido." })
  }

  const validacion = CuerpoSchema.safeParse(cuerpo)
  if (!validacion.success) {
    return responderError("DATOS_INVALIDOS", { mensaje: validacion.error.issues[0]?.message })
  }
  const { fecha, pulsaciones } = validacion.data

  try {
    const fila = await crearAlmacenRetos().buscar(fecha)
    if (!fila) {
      return responderError("DATOS_INVALIDOS", { mensaje: "No hay un reto para esa fecha." })
    }

    const reto = { fecha, numero: calcularNumeroReto(fecha), tematica: fila.tematica, texto: fila.texto }
    const intento = await finalizarIntento(usuario.id, reto, pulsaciones, crearAlmacenIntentos(), recibidoEn)
    return NextResponse.json(intento)
  } catch (error) {
    const referencia = registrarError("api/reto/intento/resultado", error)
    return responderError("RETO_NO_DISPONIBLE", { referencia })
  }
}
