// ── GET /api/reto/fantasmas ───────────────────────────────────────────────────
//
// Entrega los fantasmas del reto de hoy para la práctica: el registro de
// pulsaciones de tu intento oficial y el del #1 del ranking.
//
// Solo si ya terminaste tu intento oficial (ver obtenerFantasmas en
// lib/intentos.ts). GET porque solo lee: no cambia nada.

import { NextResponse } from "next/server"
import { responderError, registrarError } from "@/lib/errores"
import { obtenerFantasmas } from "@/lib/intentos"
import { calcularFechaReto, obtenerRetoDelDia } from "@/lib/reto"
import { crearAlmacenIntentos } from "@/lib/supabase/intentos"
import { crearAlmacenRetos } from "@/lib/supabase/retos"
import { obtenerUsuarioSesion } from "@/lib/supabase/sesion"
import { generarTexto } from "@/lib/ollama"

export async function GET() {
  const usuario = await obtenerUsuarioSesion()
  if (!usuario) return responderError("SIN_SESION")

  try {
    const reto = await obtenerRetoDelDia(calcularFechaReto(new Date()), crearAlmacenRetos(), generarTexto)
    const fantasmas = await obtenerFantasmas(usuario.id, reto, crearAlmacenIntentos(), new Date())
    if (!fantasmas) return responderError("INTENTO_PENDIENTE")
    return NextResponse.json(fantasmas)
  } catch (error) {
    const referencia = registrarError("api/reto/fantasmas", error)
    return responderError("RETO_NO_DISPONIBLE", { referencia })
  }
}
