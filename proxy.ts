// ── Proxy de Next.js ──────────────────────────────────────────────────────────
//
// Next.js ejecuta este archivo ANTES de cada petición que coincida con el
// "matcher". En Next.js 16 se llama proxy.ts (antes era middleware.ts).
//
// Su única tarea aquí: renovar la sesión de Supabase (ver lib/supabase/proxy.ts).

import type { NextRequest } from "next/server"
import { actualizarSesion } from "@/lib/supabase/proxy"

export async function proxy(request: NextRequest) {
  return await actualizarSesion(request)
}

export const config = {
  // Todas las rutas excepto archivos estáticos e imágenes: no necesitan sesión
  // y así evitamos trabajo inútil en cada recurso.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
}
