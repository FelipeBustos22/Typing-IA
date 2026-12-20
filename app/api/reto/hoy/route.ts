// ── GET /api/reto/hoy ─────────────────────────────────────────────────────────
//
// Devuelve los datos PÚBLICOS del reto de hoy (número, temática, largo) y el
// estado de tu intento oficial. Solo para usuarios con sesión iniciada.
//
// El texto NO se devuelve hasta que empiezas el intento oficial
// (POST /api/reto/intento): así nadie puede verlo ni practicarlo antes.
//
// Es un Route Handler (y no un Server Component) porque la primera petición
// del día genera el texto con la IA, y la regla 4.1 del proyecto dice que la
// IA solo se llama desde Route Handlers. Generarlo aquí, al entrar a la
// página, hace que al pulsar "comenzar" el texto ya esté listo.

import { NextResponse } from "next/server"
import { responderError, registrarError } from "@/lib/errores"
import { consultarIntento } from "@/lib/intentos"
import { calcularFechaReto, obtenerRetoDelDia } from "@/lib/reto"
import { crearAlmacenIntentos } from "@/lib/supabase/intentos"
import { crearAlmacenRetos } from "@/lib/supabase/retos"
import { obtenerUsuarioSesion } from "@/lib/supabase/sesion"
import { generarTexto } from "@/lib/ollama"
import type { IRetoHoy } from "@/types"

export async function GET() {
  const usuario = await obtenerUsuarioSesion()
  if (!usuario) return responderError("SIN_SESION")

  try {
    const reto = await obtenerRetoDelDia(calcularFechaReto(new Date()), crearAlmacenRetos(), generarTexto)
    const intento = await consultarIntento(usuario.id, reto, crearAlmacenIntentos(), new Date())

    const respuesta: IRetoHoy = {
      fecha: reto.fecha,
      numero: reto.numero,
      tematica: reto.tematica,
      largo: reto.texto.length,
      intento,
    }
    return NextResponse.json(respuesta)
  } catch (error) {
    // Puede fallar la base de datos o la IA. El detalle va al registro del
    // servidor; el usuario recibe un mensaje genérico y la referencia.
    const referencia = registrarError("api/reto/hoy", error)
    return responderError("RETO_NO_DISPONIBLE", { referencia })
  }
}
