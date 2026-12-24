"use client"

// ── MotorTipeo ───────────────────────────────────────────────────────────────
// Componente de presentación del motor de tipeo.
// Toda la lógica (máquina de estados, input, métricas) vive en useMotorTipeo.
// Este archivo solo se encarga del render (JSX).

import { useId } from "react"
import PanelResultados from "@/componentes/PanelResultados"
import ComparacionFantasma, { describirCarrera } from "@/componentes/ComparacionFantasma"
import { useMotorTipeo } from "@/hooks/useMotorTipeo"
import { useFantasma } from "@/hooks/useFantasma"
import { diferenciaConFantasma, type IRecorridoFantasma } from "@/lib/fantasma"
import type { IPulsacion } from "@/lib/motor"

// ─── Props ────────────────────────────────────────────────────────────────────

interface IMotorTipeoProps {
  textoObjetivo: string
  onIniciar?: () => void
  onReintentar?: () => void
  /** Al terminar, recibe el registro de pulsaciones. */
  onTerminar?: (pulsaciones: IPulsacion[]) => void
  /**
   * Intento oficial del reto: el reloj lo lleva el servidor desde que aparece
   * el texto, y el resultado que vale es el que él verifica. Por eso no se
   * muestra el panel de resultados calculado en el navegador.
   */
  oficial?: boolean
  /** Un intento anterior para correr contra él (práctica del reto). */
  fantasma?: { nombre: string; recorrido: IRecorridoFantasma }
}

// ─── Componente ───────────────────────────────────────────────────────────────

export default function MotorTipeo({
  textoObjetivo,
  onIniciar,
  onReintentar,
  onTerminar,
  oficial = false,
  fantasma,
}: IMotorTipeoProps) {
  const {
    estadosCaracteres,
    faseJuego,
    resultadosFinales,
    metricasEnVivo,
    posicionCursor,
    esTactil,
    hintVisible,
    inputRef,
    contenedorRef,
    handleInput,
    handleKeyDown,
    handleCompositionStart,
    handleCompositionEnd,
    handleTapConHint,
  } = useMotorTipeo({ textoObjetivo, onIniciar, onReintentar, onTerminar })

  // Posición del fantasma (null si no hay). Tu posición: posicionCursor, que
  // vale -1 al terminar (no queda ninguna letra pendiente).
  const posicionFantasma = useFantasma(fantasma?.recorrido ?? null, faseJuego)
  const tuPosicion = posicionCursor === -1 ? textoObjetivo.length : posicionCursor
  const ventaja = posicionFantasma === null ? null : tuPosicion - posicionFantasma

  // useId genera un id único y estable para conectar elementos con atributos
  // ARIA (aquí, el input con su descripción). ¿Por qué no escribir un id fijo
  // como "texto-objetivo"? Porque si hubiera dos motores en pantalla los ids
  // chocarían, y useId además garantiza que el id sea el mismo en el HTML del
  // servidor y en el navegador.
  const idTexto = useId()

  return (
    <div
      ref={contenedorRef}
      onClick={handleTapConHint}
      className="outline-none w-full"
    >
      {/* ── Texto para lectores de pantalla ─────────────────────────────────
          El texto visible está partido en cientos de <span> (uno por letra),
          y un lector de pantalla lo leería letra por letra. Esta copia
          invisible (sr-only) tiene el texto de corrido; el área visual se
          oculta a los lectores con aria-hidden. */}
      <p id={idTexto} className="sr-only">
        {textoObjetivo}
      </p>

      {/* ── Anuncio de resultados ──────────────────────────────────────────
          role="status" crea una "región viva": cuando su contenido cambia,
          el lector de pantalla lo anuncia sin mover el foco. Debe existir en
          la página ANTES de que cambie el contenido; por eso se renderiza
          siempre (vacía hasta terminar) en vez de aparecer junto al panel. */}
      <p className="sr-only" role="status" aria-live="polite">
        {faseJuego === "terminado" && resultadosFinales && !oficial
          ? `Texto terminado. ${resultadosFinales.wpm} palabras por minuto, `
            + `precisión ${resultadosFinales.precision}%, `
            + `tiempo ${resultadosFinales.tiempo} segundos.`
            + (fantasma
              ? ` ${fantasma.nombre}: ${fantasma.recorrido.resultados.wpm} palabras por minuto. `
                + `${describirCarrera(fantasma.nombre, diferenciaConFantasma(resultadosFinales.tiempo, fantasma.recorrido))}.`
              : "")
            + (onReintentar && !esTactil ? " Presiona Tab para un texto nuevo." : "")
          : ""}
      </p>

      {/* ── Hint táctil: solo visible en dispositivos táctiles ──────────── */}
      {esTactil && faseJuego === "esperando" && (
        <div
          className={`
            flex items-center justify-center gap-2 mb-4
            text-sm text-acento/80 tracking-wide
            transition-all duration-500 ease-out
            ${hintVisible
              ? "opacity-100 translate-y-0"
              : "opacity-0 -translate-y-2 pointer-events-none"
            }
          `}
        >
          <svg
            aria-hidden="true"
            className="w-4 h-4 animar-pulso-suave"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M8 13V4.5a1.5 1.5 0 0 1 3 0V12" />
            <path d="M11 11.5v-2a1.5 1.5 0 0 1 3 0V12" />
            <path d="M14 10.5a1.5 1.5 0 0 1 3 0V12" />
            <path d="M17 11.5a1.5 1.5 0 0 1 3 0V16a6 6 0 0 1-6 6h-2 .208a6 6 0 0 1-5.012-2.7L7 19c-.312-.479-1.407-2.388-3.286-5.728a1.5 1.5 0 0 1 .536-2.022 1.867 1.867 0 0 1 2.28.28L8 13" />
          </svg>
          <span>toca para abrir el teclado</span>
        </div>
      )}

      {/* ── Zona de escritura: el campo invisible y el texto ─────────────── */}
      <div className="relative">
        {/* Input que captura la entrada del teclado.
            En desktop es invisible (sr-only). En pantallas táctiles es un campo
            transparente que cubre SOLO el área del texto (este contenedor es
            "relative"): al tocar el texto, el toque cae en el campo y el celular
            abre el teclado. No cubre la leyenda ni los botones del resultado.

            La clase "peer" permite que elementos hermanos posteriores reaccionen
            a su estado: el área de texto usa peer-focus para resaltar su borde
            cuando este input invisible tiene el foco.

            aria-describedby: al enfocar el input, el lector de pantalla lee la
            etiqueta ("Campo de escritura") y luego el texto que hay que escribir. */}
        <input
          ref={inputRef}
          onInput={handleInput}
          onKeyDown={handleKeyDown}
          onCompositionStart={handleCompositionStart}
          onCompositionEnd={handleCompositionEnd}
          className="input-captura-movil peer"
          aria-label="Campo de escritura"
          aria-describedby={idTexto}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          autoFocus={!esTactil}
          enterKeyHint="done"
        />

        {/* ── Área del texto ──────────────────────────────────────────────────
            aria-hidden: los lectores de pantalla ya reciben el texto completo
            por el <p> sr-only de arriba; esta es solo la versión visual.
            peer-focus: el borde se ilumina mientras el input tiene el foco,
            así quien navega con teclado sabe que está "dentro" del texto. */}
        <div
          aria-hidden="true"
          className="
            relative w-full rounded-sm
            border border-borde bg-bg-elevated
            peer-focus:border-acento/40 transition-colors duration-200
            px-5 py-6 sm:px-8 sm:py-8 min-h-36
            sombra-card
          "
        >
          {/* Línea decorativa izquierda */}
          <div className="absolute left-0 top-6 bottom-6 w-px bg-acento opacity-30 rounded-full" />

          {/* Barra de progreso */}
          <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-borde/30 overflow-hidden rounded-b-sm">
            <div
              className="h-full bg-acento/50 transition-all duration-150 ease-out"
              style={{
                width: `${posicionCursor === -1
                  ? 100
                  : (posicionCursor / textoObjetivo.length) * 100
                }%`,
              }}
            />
            {/* Marca del fantasma sobre la barra */}
            {posicionFantasma !== null && (
              <div
                className="absolute top-0 h-full w-1 bg-fantasma"
                // calc(): al 100 % la marca (4 px de ancho) quedaría fuera de la
                // barra; la corremos a la izquierda en proporción para que se vea.
                style={{ left: `calc(${(posicionFantasma / textoObjetivo.length) * 100}% - ${(posicionFantasma / textoObjetivo.length) * 4}px)` }}
              />
            )}
          </div>

          {/* Caracteres del texto */}
          <p className="text-base leading-loose wrap-break-word">
            {textoObjetivo.split("").map((caracter, indice) => {
              const estado = estadosCaracteres[indice]
              const esCursor = indice === posicionCursor
              const esFantasma = indice === posicionFantasma

              return (
                <span
                  key={indice}
                  data-estado={estado}
                  data-fantasma={esFantasma || undefined}
                  className={[
                    esFantasma && "cursor-fantasma",
                    "transition-colors duration-100",
                    estado === "correcto" && "text-brillante",
                    estado === "error"    && "text-error bg-error/10 rounded-xs",
                    estado === "pendiente" && !esCursor && "text-opaco",
                    esCursor && "text-brillante underline decoration-acento decoration-2 underline-offset-4 cursor-parpadeo",
                  ].filter(Boolean).join(" ")}
                >
                  {caracter === " " ? " " : caracter}
                </span>
              )
            })}
          </p>
        </div>
      </div>

      {/* ── Leyenda inferior ────────────────────────────────────────────────
          Explica los colores, que un lector de pantalla no transmite:
          se oculta con aria-hidden para no leer información sin sentido. */}
      <div aria-hidden="true" className="mt-5 flex items-center justify-center gap-6 text-sm text-opaco tracking-wide">
        <span className="flex items-center gap-2">
          <span className="inline-block w-2.5 h-2.5 rounded-full bg-brillante opacity-60" />
          correcto
        </span>
        <span className="flex items-center gap-2">
          <span className="inline-block w-2.5 h-2.5 rounded-full bg-error opacity-60" />
          error
        </span>
        <span className="flex items-center gap-2">
          <span className="inline-block w-2.5 h-2.5 rounded-full bg-acento opacity-60" />
          cursor
        </span>
        {fantasma && (
          <span className="flex items-center gap-2">
            <span className="inline-block w-2.5 h-2.5 rounded-full bg-fantasma opacity-60" />
            fantasma
          </span>
        )}
      </div>

      {/* ── Indicadores de fase ────────────────────────────────────────────── */}
      {faseJuego === "esperando" && (
        <p className="mt-3 text-sm text-muted motion-safe:animate-pulse text-center">
          {oficial
            ? "el reloj ya está corriendo: empieza a escribir"
            : "empieza a escribir para iniciar el cronómetro"}
        </p>
      )}

      {faseJuego === "jugando" && metricasEnVivo && (
        <div className="mt-3 flex items-center justify-center gap-6 text-sm animar-aparicion">
          <span className="text-acento/70 tabular-nums">
            {metricasEnVivo.wpm} <span className="text-xs text-opaco">wpm</span>
          </span>
          <span className="text-brillante/70 tabular-nums">
            {metricasEnVivo.precision}% <span className="text-xs text-opaco">precisión</span>
          </span>
          {/* Cuántas letras le llevas (o te lleva) el fantasma. */}
          {fantasma && ventaja !== null && (
            <span className="text-fantasma tabular-nums">
              {ventaja > 0 ? "+" : ""}{ventaja} <span className="text-xs text-opaco">vs {fantasma.nombre}</span>
            </span>
          )}
        </div>
      )}

      {/* ── Resultados finales ─────────────────────────────────────────────── */}
      {faseJuego === "terminado" && resultadosFinales && !oficial && (
        <PanelResultados titulo="resultados" resultados={resultadosFinales}>
          {fantasma && (
            <ComparacionFantasma
              nombre={fantasma.nombre}
              tuyos={resultadosFinales}
              delFantasma={fantasma.recorrido.resultados}
              diferenciaTiempo={diferenciaConFantasma(resultadosFinales.tiempo, fantasma.recorrido)}
            />
          )}
          {onReintentar && (
            <div className="mt-5 flex flex-col items-center gap-2">
              <button
                onClick={onReintentar}
                className="
                  px-5 py-2 text-sm rounded-sm
                  border border-acento/50 text-acento
                  hover:border-acento hover:bg-acento/5
                  transition-all duration-150
                "
              >
                nuevo texto
              </button>
              {!esTactil && (
                <span className="text-[11px] text-opaco/60 tracking-wide animar-aparicion-lenta">
                  o presiona <kbd className="px-1.5 py-0.5 rounded-xs border border-borde text-opaco text-[10px]">tab</kbd> para reiniciar
                </span>
              )}
            </div>
          )}
        </PanelResultados>
      )}
    </div>
  )
}
