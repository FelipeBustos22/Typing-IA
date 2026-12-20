"use client"

// ── EnlaceNav ────────────────────────────────────────────────────────────────
// Enlace de la barra de navegación que se marca cuando estás en su página.
//
// ¿Por qué un Client Component aparte y no dentro de la Navbar?
// Para saber en qué página estás se usa el hook usePathname, y los hooks solo
// funcionan en Client Components. La Navbar sigue siendo un Server Component
// (lee la sesión en el servidor): solo esta pieza pequeña se envía al
// navegador como JavaScript.

import type { ReactNode } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"

interface IEnlaceNavProps {
  href: string
  children: ReactNode
}

export default function EnlaceNav({ href, children }: IEnlaceNavProps) {
  // usePathname devuelve la ruta actual ("/", "/reto"...). Cuando navegas a
  // otra página, React vuelve a dibujar este componente con la ruta nueva.
  const rutaActual = usePathname()
  const activo = rutaActual === href

  return (
    <Link
      href={href}
      // aria-current="page" le dice al lector de pantalla "estás aquí",
      // lo mismo que el color ámbar le dice a quien ve la pantalla.
      aria-current={activo ? "page" : undefined}
      className={`transition-colors duration-150 ${activo ? "text-acento" : "text-muted hover:text-texto"}`}
    >
      {children}
    </Link>
  )
}
