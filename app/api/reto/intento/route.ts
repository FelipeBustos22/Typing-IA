// ── POST /api/reto/intento ────────────────────────────────────────────────────
//
// Empieza el intento oficial de hoy: el servidor anota la hora (el reloj
// empieza a correr) y entrega el texto. Lo llama el navegador al terminar la
// cuenta regresiva.
//
// Si el intento ya existía (el jugador recargó la página), no lo reinicia:
// devuelve el mismo, con el reloj corriendo desde el primer inicio. Si ya
// estaba terminado, devuelve el resultado.
//
// POST y no GET: esta petición CAMBIA algo (gasta tu intento del día). Los
// navegadores y buscadores pueden repetir o precargar un GET por su cuenta;
// un POST solo ocurre cuando el código lo pide explícitamente.

import { NextResponse } from "next/server"
import { responderError, registrarError } from "@/lib/errores"
import { comenzarIntento } from "@/lib/intentos"
import { calcularFechaReto, obtenerRetoDelDia } from "@/lib/reto"
import { crearAlmacenIntentos } from "@/lib/supabase/intentos"
import { crearAlmacenRetos } from "@/lib/supabase/retos"
import { obtenerUsuarioSesion } from "@/lib/supabase/sesion"
import { generarTexto } from "@/lib/ollama"

export async function POST() {
  const usuario = await obtenerUsuarioSesion()
  if (!usuario) return responderError("SIN_SESION")

  try {
    const reto = await obtenerRetoDelDia(calcularFechaReto(new Date()), crearAlmacenRetos(), generarTexto)
    // La hora de inicio se toma DESPUÉS de tener el texto: si hubo que
    // generarlo, esa espera no cuenta en el tiempo del jugador.
    const intento = await comenzarIntento(usuario.id, reto, crearAlmacenIntentos(), new Date())
    return NextResponse.json(intento)
  } catch (error) {
    const referencia = registrarError("api/reto/intento", error)
    return responderError("RETO_NO_DISPONIBLE", { referencia })
  }
}
