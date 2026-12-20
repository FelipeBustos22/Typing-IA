// ── RankingDelDia ────────────────────────────────────────────────────────────
// Server Component asíncrono: consulta la base de datos en el servidor y
// envía al navegador solo el HTML de la tabla (sin JavaScript extra).
// Puede leer la base de datos directamente porque este código nunca llega al
// navegador (regla 4.5: los datos solo se leen desde el servidor).
//
// Lo ve cualquiera, con o sin sesión. Cuando un jugador termina su intento,
// RetoDelDia llama a router.refresh() y Next.js vuelve a ejecutar este
// componente con los datos nuevos.

import type { ReactNode } from "react"
import Image from "next/image"
import { unstable_rethrow } from "next/navigation"
import { RETO } from "@/lib/config"
import { registrarError } from "@/lib/errores"
import { armarRanking } from "@/lib/ranking"
import { crearAlmacenIntentos } from "@/lib/supabase/intentos"
import type { IFilaRanking } from "@/types"

interface IRankingDelDiaProps {
  fecha: string
  usuarioId: string | null   // para resaltar tu fila (null sin sesión)
}

export default async function RankingDelDia({ fecha, usuarioId }: IRankingDelDiaProps) {
  let filas: IFilaRanking[]
  try {
    filas = armarRanking(await crearAlmacenIntentos().listarCompletados(fecha), usuarioId)
  } catch (error) {
    // Si falla, el resto de la página (y el intento) sigue funcionando.
    unstable_rethrow(error)
    const referencia = registrarError("ranking", error)
    return (
      <Contenedor>
        <p role="alert" className="text-sm text-muted">
          no se pudo cargar el ranking. <span className="text-opaco text-xs">referencia: {referencia}</span>
        </p>
      </Contenedor>
    )
  }

  if (filas.length === 0) {
    return (
      <Contenedor>
        <p className="text-sm text-muted">nadie ha completado el reto de hoy todavía. ¡sé el primero!</p>
      </Contenedor>
    )
  }

  // Las primeras N filas y, si tu puesto quedó más abajo, también tu fila.
  const visibles = filas.slice(0, RETO.filasRanking)
  const tuFila = filas.find(fila => fila.esTuyo)
  const tuFilaFuera = tuFila && tuFila.puesto > RETO.filasRanking ? tuFila : null

  return (
    <Contenedor participantes={filas.length}>
      <table className="w-full text-sm">
        {/* caption: el título de la tabla para lectores de pantalla. */}
        <caption className="sr-only">ranking del reto de hoy, ordenado por wpm</caption>
        <thead>
          <tr className="text-[11px] text-opaco uppercase tracking-widest">
            <th scope="col" className="text-left font-normal pb-2 w-12">#</th>
            <th scope="col" className="text-left font-normal pb-2">jugador</th>
            <th scope="col" className="text-right font-normal pb-2">wpm</th>
            <th scope="col" className="text-right font-normal pb-2 pl-4">precisión</th>
          </tr>
        </thead>
        <tbody>
          {visibles.map(fila => <Fila key={fila.puesto} fila={fila} />)}
          {tuFilaFuera && (
            <>
              <tr aria-hidden="true"><td colSpan={4} className="text-center text-opaco py-1">⋯</td></tr>
              <Fila fila={tuFilaFuera} />
            </>
          )}
        </tbody>
      </table>
    </Contenedor>
  )
}

function Fila({ fila }: { fila: IFilaRanking }) {
  return (
    <tr className={`border-t border-borde ${fila.esTuyo ? "bg-acento-dim" : ""}`}>
      <td className={`py-2 pl-1 tabular-nums ${fila.puesto <= 3 ? "text-acento font-semibold" : "text-muted"}`}>
        {fila.puesto}
      </td>
      <td className="py-2">
        <span className="flex items-center gap-2">
          {fila.avatarUrl && (
            <Image src={fila.avatarUrl} alt="" width={20} height={20} className="rounded-full border border-borde-bright" />
          )}
          <span className={fila.esTuyo ? "text-acento" : "text-texto"}>{fila.usuario}</span>
          {fila.esTuyo && <span className="text-[11px] text-opaco">(tú)</span>}
        </span>
      </td>
      <td className="py-2 text-right tabular-nums text-brillante">{fila.wpm}</td>
      <td className="py-2 pr-1 text-right tabular-nums text-muted pl-4">{fila.precision}%</td>
    </tr>
  )
}

function Contenedor({ participantes, children }: { participantes?: number; children: ReactNode }) {
  return (
    <section aria-labelledby="titulo-ranking" className="w-full mt-10 animar-entrada retraso-2">
      <div className="flex items-baseline justify-between mb-3">
        <h2 id="titulo-ranking" className="text-xs text-muted tracking-widest uppercase">ranking de hoy</h2>
        {participantes !== undefined && (
          <span className="text-[11px] text-opaco">
            {participantes} {participantes === 1 ? "jugador" : "jugadores"} · mín. {RETO.precisionMinimaRanking}% de precisión
          </span>
        )}
      </div>
      <div className="w-full rounded-sm border border-borde bg-bg-elevated px-4 sm:px-6 py-4 sombra-card">
        {children}
      </div>
    </section>
  )
}
