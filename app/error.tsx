"use client"

// ── Error Boundary de las páginas ────────────────────────────────────────────
// Un "error boundary" (límite de error) es un componente que atrapa los
// errores que ocurren al dibujar sus hijos y muestra una pantalla alternativa
// en vez de dejar la página en blanco.
//
// Next.js usa este archivo para envolver todas las páginas que están dentro de
// layout.tsx. OJO: no atrapa errores del propio layout.tsx (por ejemplo, de la
// Navbar). Para eso existe app/global-error.tsx.
//
// "use client" es obligatorio: los error boundaries de React solo existen en
// el navegador.

import { useEffect } from "react"

interface IErrorPaginaProps {
  // digest: identificador que genera Next.js para los errores del servidor.
  // En producción, Next.js NO envía al navegador el mensaje de un error del
  // servidor (podría tener datos internos): solo este digest, que aparece
  // también en el registro del servidor junto al error real.
  error: Error & { digest?: string }
  // reset: vuelve a intentar dibujar la página.
  reset: () => void
}

export default function ErrorPagina({ error, reset }: IErrorPaginaProps) {
  // El detalle técnico va a la consola del navegador (para quien depura),
  // no a la pantalla. useEffect porque escribir en la consola es un "efecto
  // secundario": algo que pasa fuera del dibujo del componente.
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <div className="flex-1 flex flex-col items-center justify-center px-4 py-16 animar-aparicion">
      <div role="alert" className="max-w-md w-full text-center">

        {/* Indicador visual de error — coherente con la estética CRT */}
        <div className="mb-6" aria-hidden="true">
          <span className="text-4xl font-semibold text-error">!</span>
        </div>

        <h2 className="text-lg text-brillante font-medium mb-2">
          algo salió mal
        </h2>

        <p className="text-sm text-muted">
          ocurrió un error inesperado. intenta de nuevo y, si sigue pasando,
          vuelve en unos minutos.
        </p>

        {error.digest && (
          <p className="text-[11px] text-opaco mt-2">referencia: {error.digest}</p>
        )}

        <button
          onClick={reset}
          className="
            mt-6 px-5 py-2 text-sm rounded-sm
            border border-acento/50 text-acento
            hover:border-acento hover:bg-acento/5
            transition-all duration-150
          "
        >
          reintentar
        </button>
      </div>
    </div>
  )
}
