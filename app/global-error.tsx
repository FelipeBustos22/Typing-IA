"use client"

// ── Error Boundary del layout raíz ───────────────────────────────────────────
// Último respaldo: atrapa los errores de app/layout.tsx (por ejemplo, de la
// Navbar), que app/error.tsx no puede atrapar porque vive DENTRO del layout.
//
// Como reemplaza al layout completo, tiene que dibujar su propio <html> y
// <body>, y no muestra la Navbar (podría ser justo lo que falló).
// Solo se ve en producción; en desarrollo Next.js muestra su pantalla de error.

import { useEffect } from "react"
import "./globals.css"

interface IErrorGlobalProps {
  error: Error & { digest?: string }
  reset: () => void
}

export default function ErrorGlobal({ error, reset }: IErrorGlobalProps) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <html lang="es">
      <body className="antialiased min-h-dvh bg-bg flex items-center justify-center px-4 font-mono">
        <div role="alert" className="max-w-md w-full text-center">
          <h1 className="text-lg text-brillante font-medium mb-2">algo salió mal</h1>
          <p className="text-sm text-muted">
            la aplicación no pudo cargar. intenta de nuevo en unos minutos.
          </p>
          {error.digest && (
            <p className="text-[11px] text-opaco mt-2">referencia: {error.digest}</p>
          )}
          <button
            onClick={reset}
            className="mt-6 px-5 py-2 text-sm rounded-sm border border-acento/50 text-acento hover:border-acento hover:bg-acento/5 transition-all duration-150"
          >
            reintentar
          </button>
        </div>
      </body>
    </html>
  )
}
