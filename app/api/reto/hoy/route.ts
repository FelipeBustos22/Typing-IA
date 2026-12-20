// ── GET /api/reto/hoy ─────────────────────────────────────────────────────────
//
// Devuelve el texto del reto del día. Solo para usuarios con sesión iniciada:
// así la IA solo puede ser activada por cuentas reales de GitHub, y en la
// etapa 2 el texto se podrá revelar justo al iniciar el intento oficial.
//
// Es un Route Handler (y no un Server Component) porque la primera petición
// del día genera el texto con la IA, y la regla 4.1 del proyecto dice que la
// IA solo se llama desde Route Handlers.

import { NextResponse } from "next/server"
import { responderError, registrarError } from "@/lib/errores"
import { calcularFechaReto, obtenerRetoDelDia } from "@/lib/reto"
import { crearAlmacenRetos } from "@/lib/supabase/retos"
import { obtenerUsuarioSesion } from "@/lib/supabase/sesion"
import { generarTexto } from "@/lib/ollama"

export async function GET() {
  const usuario = await obtenerUsuarioSesion()
  if (!usuario) return responderError("SIN_SESION")

  try {
    const fecha = calcularFechaReto(new Date())
    const reto = await obtenerRetoDelDia(fecha, crearAlmacenRetos(), generarTexto)
    return NextResponse.json(reto)
  } catch (error) {
    // Puede fallar la base de datos o la IA. El detalle va al registro del
    // servidor; el usuario recibe un mensaje genérico y la referencia.
    const referencia = registrarError("api/reto/hoy", error)
    return responderError("RETO_NO_DISPONIBLE", { referencia })
  }
}
