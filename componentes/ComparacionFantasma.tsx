// ── ComparacionFantasma ──────────────────────────────────────────────────────
// Al terminar una práctica contra un fantasma: tus cifras junto a las suyas,
// la diferencia en cada una y quién ganó.
//
// Lo usa MotorTipeo (Client Component), por eso no necesita "use client".

import type { IResultadosFinales } from "@/lib/motor"

interface IComparacionFantasmaProps {
  nombre: string                     // "tu intento oficial" o "luis (#1)"
  tuyos: IResultadosFinales
  delFantasma: IResultadosFinales
  diferenciaTiempo: number           // negativa: le ganaste
}

interface IFilaComparacion {
  etiqueta: string
  tuyo: number
  fantasma: number
  decimales: number
  unidad: string
  menorEsMejor?: boolean             // en el tiempo, menos es mejor
}

/** La frase del resultado (también la usa el anuncio del lector de pantalla). */
export function describirCarrera(nombre: string, diferencia: number): string {
  if (diferencia < 0) return `le ganaste a ${nombre} por ${-diferencia} s`
  if (diferencia > 0) return `${nombre} te ganó por ${diferencia} s`
  return `empate con ${nombre}`
}

function redondear(valor: number, decimales: number): number {
  const factor = 10 ** decimales
  return Math.round(valor * factor) / factor
}

export default function ComparacionFantasma({ nombre, tuyos, delFantasma, diferenciaTiempo }: IComparacionFantasmaProps) {
  const filas: IFilaComparacion[] = [
    { etiqueta: "wpm", tuyo: tuyos.wpm, fantasma: delFantasma.wpm, decimales: 0, unidad: "" },
    { etiqueta: "bruto", tuyo: tuyos.wpmBruto, fantasma: delFantasma.wpmBruto, decimales: 0, unidad: "" },
    { etiqueta: "precisión", tuyo: tuyos.precision, fantasma: delFantasma.precision, decimales: 1, unidad: "%" },
    { etiqueta: "tiempo", tuyo: tuyos.tiempo, fantasma: delFantasma.tiempo, decimales: 1, unidad: " s", menorEsMejor: true },
  ]

  return (
    <div className="mt-5 pt-4 border-t border-borde">
      <table className="mx-auto text-sm tabular-nums">
        {/* caption: el título de la tabla para lectores de pantalla. */}
        <caption className="sr-only">tus cifras comparadas con las de {nombre}</caption>
        <thead>
          <tr className="text-[11px] text-opaco">
            <td />
            <th scope="col" className="px-3 pb-2 text-right font-normal text-acento">tú</th>
            <th scope="col" className="px-3 pb-2 text-right font-normal text-fantasma">{nombre}</th>
            <th scope="col" className="pl-3 pb-2 text-right font-normal">diferencia</th>
          </tr>
        </thead>
        <tbody>
          {filas.map(fila => {
            const diferencia = redondear(fila.tuyo - fila.fantasma, fila.decimales)
            // ¿La diferencia te favorece? En wpm, bruto y precisión, tener
            // más es mejor; en el tiempo, tener menos.
            const aFavor = fila.menorEsMejor ? diferencia < 0 : diferencia > 0
            const enContra = diferencia !== 0 && !aFavor

            return (
              <tr key={fila.etiqueta} className="border-t border-borde/60">
                <th scope="row" className="py-1.5 pr-3 text-left font-normal text-xs text-opaco">{fila.etiqueta}</th>
                <td className={`px-3 py-1.5 text-right ${aFavor ? "text-acento font-semibold" : "text-texto"}`}>
                  {fila.tuyo.toFixed(fila.decimales)}{fila.unidad}
                </td>
                <td className={`px-3 py-1.5 text-right ${enContra ? "text-fantasma font-semibold" : "text-texto"}`}>
                  {fila.fantasma.toFixed(fila.decimales)}{fila.unidad}
                </td>
                <td className={`pl-3 py-1.5 text-right text-xs ${aFavor ? "text-acento" : enContra ? "text-fantasma" : "text-opaco"}`}>
                  {diferencia > 0 ? "+" : ""}{diferencia.toFixed(fila.decimales)}{fila.unidad}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>

      <p className={`mt-4 text-center text-sm ${diferenciaTiempo <= 0 ? "text-acento" : "text-fantasma"}`}>
        {describirCarrera(nombre, diferenciaTiempo)}
      </p>
      <p className="mt-1 text-center text-[11px] text-opaco">
        las cifras del fantasma se miden desde su primera tecla, igual que las tuyas.
      </p>
    </div>
  )
}
