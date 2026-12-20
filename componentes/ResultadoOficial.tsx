// ── ResultadoOficial ─────────────────────────────────────────────────────────
// El resultado verificado por el servidor y tu puesto en el ranking del día.
// Lo usa RetoDelDia (Client Component), por eso no necesita "use client".

import PanelResultados from "@/componentes/PanelResultados"
import { RETO } from "@/lib/config"
import type { IResultadoOficial } from "@/types"

interface IResultadoOficialProps {
  resultado: IResultadoOficial
  onPracticar: () => void
}

export default function ResultadoOficial({ resultado, onPracticar }: IResultadoOficialProps) {
  return (
    <PanelResultados titulo="resultado oficial · verificado" resultados={resultado}>
      <div className="mt-5 pt-4 border-t border-borde flex flex-col items-center gap-3 text-center">
        {resultado.puesto !== null ? (
          <p className="text-sm text-texto">
            puesto <span className="text-acento font-semibold text-base">#{resultado.puesto}</span>
            <span className="text-muted"> de {resultado.participantes} en el ranking de hoy</span>
          </p>
        ) : (
          <p className="text-sm text-muted max-w-sm">
            no entraste al ranking: necesitas al menos {RETO.precisionMinimaRanking}% de precisión.
          </p>
        )}

        <button
          onClick={onPracticar}
          className="px-4 py-1.5 text-sm rounded-sm border border-borde text-muted hover:border-borde-bright hover:text-texto transition-colors duration-150"
        >
          jugar de nuevo <span className="text-opaco">(práctica, no cuenta)</span>
        </button>
      </div>
    </PanelResultados>
  )
}
