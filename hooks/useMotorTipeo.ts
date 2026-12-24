// ── Hook useMotorTipeo ────────────────────────────────────────────────────────
//
// Encapsula toda la lógica del motor de tipeo:
// - Máquina de estados (esperando → jugando → terminado)
// - Procesamiento de caracteres y composición (dead keys, IME)
// - Corrección con Backspace y Ctrl+Backspace
// - Métricas en vivo y resultados finales
// - Detección táctil y manejo de foco
// - Tab para reiniciar
//
// El componente MotorTipeo solo se encarga del render (JSX).

import { useState, useRef, useEffect, useCallback } from "react"
import type { KeyboardEvent as ReactKeyboardEvent } from "react"
import {
  aplicarAccion,
  calcularMetricas,
  crearEstadoInicial,
  estaTerminado,
  teclaDesdeAccion,
  type AccionMotor,
  type EstadoCaracter,
  type IMetricas,
  type IPulsacion,
  type IResultadosFinales,
} from "@/lib/motor"
import { MOTOR, MOVIL } from "@/lib/config"
import { useEsTactil } from "@/hooks/useEsTactil"

// ─── Tipos ───────────────────────────────────────────────────────────────────
// Las reglas (qué pasa con cada tecla) viven en lib/motor.ts, sin React, para
// que el servidor pueda reproducir una partida con exactamente el mismo código.
// Este hook se encarga de lo que sí es de React: estado visual, eventos y foco.

export type FaseJuego = "esperando" | "jugando" | "terminado"

interface IUseMotorTipeoArgs {
  textoObjetivo: string
  onIniciar?: () => void
  onReintentar?: () => void
  /** Al terminar, recibe el registro de pulsaciones (lo usa el intento oficial). */
  onTerminar?: (pulsaciones: IPulsacion[]) => void
}

// ─── Hook ────────────────────────────────────────────────────────────────────

export function useMotorTipeo({ textoObjetivo, onIniciar, onReintentar, onTerminar }: IUseMotorTipeoArgs) {

  // El estado inicial se crea UNA vez (la función dentro de useState solo se
  // ejecuta en el primer render) y se comparte con el ref de más abajo.
  const [estadoInicial] = useState(() => crearEstadoInicial(textoObjetivo))

  // ── Estado visual de cada carácter ────────────────────────────────────────
  const [estadosCaracteres, setEstadosCaracteres] = useState<EstadoCaracter[]>(estadoInicial.estados)

  // ── Máquina de estados del juego ──────────────────────────────────────────
  const [faseJuego, setFaseJuego] = useState<FaseJuego>("esperando")

  // ── Resultados calculados al terminar ─────────────────────────────────────
  const [resultadosFinales, setResultadosFinales] = useState<IResultadosFinales | null>(null)

  // ── Métricas en vivo durante el tipeo ─────────────────────────────────────
  const [metricasEnVivo, setMetricasEnVivo] = useState<IMetricas | null>(null)

  // ── Estado del motor "al instante" ────────────────────────────────────────
  // ¿Por qué un ref además del useState de arriba?
  // Cuando llamas a setEstadosCaracteres, React NO cambia la variable
  // estadosCaracteres en ese momento: el valor nuevo solo existe en el
  // siguiente re-render (la siguiente vez que React vuelve a ejecutar esta
  // función para redibujar el componente). Dentro de un mismo evento de
  // teclado, la variable sigue teniendo el valor viejo.
  //
  // Para aplicar varias teclas seguidas y calcular el resultado justo al
  // terminar necesitamos el valor actualizado YA. Por eso:
  //   - motorRef → estado completo del motor, fuente de verdad para la LÓGICA
  //   - estadosCaracteres (useState) → para el DIBUJO (provoca re-render)
  const motorRef = useRef(estadoInicial)

  // ── Registro de pulsaciones ───────────────────────────────────────────────
  // Cada acción que cambia algo se anota con su momento, en milisegundos
  // desde que apareció el texto. performance.now() es un reloj del navegador
  // más preciso que Date.now() y que no salta si cambia la hora del sistema.
  const registroRef = useRef<IPulsacion[]>([])
  const origenRef = useRef<number | null>(null)
  useEffect(() => {
    // Se fija al montar: cada texto nuevo monta un MotorTipeo nuevo (prop key).
    origenRef.current = performance.now()
  }, [])

  // ── Refs internos ─────────────────────────────────────────────────────────
  const tiempoInicio = useRef<number | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const contenedorRef = useRef<HTMLDivElement>(null)
  const composingRef = useRef(false)

  // Refs para callbacks — mantiene dependencias estables
  const onIniciarRef = useRef(onIniciar)
  useEffect(() => { onIniciarRef.current = onIniciar }, [onIniciar])

  const onReintentarRef = useRef(onReintentar)
  useEffect(() => { onReintentarRef.current = onReintentar }, [onReintentar])

  const onTerminarRef = useRef(onTerminar)
  useEffect(() => { onTerminarRef.current = onTerminar }, [onTerminar])

  // ── Aplicar una acción ────────────────────────────────────────────────────
  // Único punto por el que pasan las teclas: calcula el estado siguiente con
  // las reglas de lib/motor.ts, actualiza la pantalla, anota la pulsación y
  // detecta el final.
  const aplicar = useCallback((accion: AccionMotor) => {
    const antes = motorRef.current
    const despues = aplicarAccion(antes, accion, textoObjetivo)

    // Mismo objeto = la acción no cambió nada (borrar sin haber escrito,
    // teclear después de terminar). No se dibuja ni se anota.
    if (despues === antes) return

    // Transición: esperando → jugando
    if (tiempoInicio.current === null) {
      tiempoInicio.current = Date.now()
      setFaseJuego("jugando")
      onIniciarRef.current?.()
    }
    const inicio = tiempoInicio.current

    motorRef.current = despues
    setEstadosCaracteres(despues.estados)
    registroRef.current.push({
      t: Math.round(performance.now() - (origenRef.current ?? performance.now())),
      tecla: teclaDesdeAccion(accion),
    })

    // Transición: jugando → terminado
    if (estaTerminado(despues)) {
      const segundos = (Date.now() - inicio) / 1000

      setResultadosFinales({
        ...calcularMetricas(despues, segundos),
        tiempo: Math.round(segundos * 10) / 10,
      })
      setFaseJuego("terminado")
      onTerminarRef.current?.(registroRef.current)
    }
  }, [textoObjetivo])

  // ── Procesamiento de caracteres ───────────────────────────────────────────
  const procesarCaracter = useCallback((caracter: string) => {
    aplicar({ tipo: "caracter", caracter })
  }, [aplicar])

  // ── Corrección (Backspace) ────────────────────────────────────────────────
  // porPalabra = false → Backspace: borra un carácter.
  // porPalabra = true  → Ctrl+Backspace (Windows/Linux) u Option+Backspace
  //                      (Mac): borra hasta el inicio de la palabra.
  // Las reglas (qué se borra, qué pasa con los errores) están en lib/motor.ts.
  const retroceder = useCallback((porPalabra: boolean) => {
    aplicar({ tipo: "borrar", porPalabra })
  }, [aplicar])

  // ── Captura de Backspace ──────────────────────────────────────────────────
  // ¿Por qué onKeyDown y no onInput como el resto de teclas?
  // El input oculto se vacía después de cada carácter. Al pulsar Backspace
  // en un input vacío no hay nada que borrar, así que el navegador NO dispara
  // el evento "input". El evento "keydown" sí se dispara siempre.
  const handleKeyDown = useCallback((e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Backspace") return

    // Si hay una composición en curso (por ejemplo, pulsaste ´ y aún no la
    // letra), el Backspace la cancela el propio navegador. No debemos borrar
    // además un carácter del texto.
    if (composingRef.current || e.nativeEvent.isComposing) return

    e.preventDefault()
    retroceder(e.ctrlKey || e.altKey)
  }, [retroceder])

  // ── Handlers de input y composición ───────────────────────────────────────
  const handleInput = useCallback(() => {
    if (composingRef.current) return
    const input = inputRef.current
    if (!input || !input.value) return

    const valor = input.value
    input.value = ""

    for (const c of valor) {
      procesarCaracter(c)
    }
  }, [procesarCaracter])

  const handleCompositionStart = useCallback(() => {
    composingRef.current = true
  }, [])

  const handleCompositionEnd = useCallback(() => {
    composingRef.current = false
    const input = inputRef.current
    if (!input || !input.value) return

    const valor = input.value
    input.value = ""

    for (const c of valor) {
      procesarCaracter(c)
    }
  }, [procesarCaracter])

  // ── Métricas en vivo ──────────────────────────────────────────────────────
  // Solo corre mientras se juega. No hace falta "limpiar" metricasEnVivo al
  // terminar: MotorTipeo solo las muestra si faseJuego === "jugando", y cada
  // texto nuevo monta un MotorTipeo nuevo (por la prop key) con estado limpio.
  useEffect(() => {
    if (faseJuego !== "jugando") return

    const intervalo = setInterval(() => {
      if (!tiempoInicio.current) return
      const segundos = (Date.now() - tiempoInicio.current) / 1000
      if (segundos <= 0) return

      setMetricasEnVivo(calcularMetricas(motorRef.current, segundos))
    }, MOTOR.metricasUpdateMs)

    return () => clearInterval(intervalo)
  }, [faseJuego])

  // ── Tab para reiniciar ────────────────────────────────────────────────────
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Shift+Tab queda libre para la navegación normal hacia atrás: así un
      // usuario de teclado puede volver a los botones de temática al terminar.
      if (e.key === "Tab" && !e.shiftKey && faseJuego === "terminado" && onReintentarRef.current) {
        e.preventDefault()
        onReintentarRef.current()
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [faseJuego])

  // ── Detección táctil ──────────────────────────────────────────────────────
  const esTactil = useEsTactil()

  // ── Foco automático (solo desktop) ────────────────────────────────────────
  useEffect(() => {
    if (!esTactil) {
      inputRef.current?.focus()
    }
  }, [textoObjetivo, esTactil])

  // ── Scroll al área de tipeo cuando el teclado virtual se abre ─────────────
  useEffect(() => {
    if (!esTactil) return

    const vv = window.visualViewport
    if (!vv) return

    const handleResize = () => {
      if (vv.height < window.innerHeight * MOVIL.viewportUmbral) {
        contenedorRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        })
      }
    }

    vv.addEventListener("resize", handleResize)
    return () => vv.removeEventListener("resize", handleResize)
  }, [esTactil])

  // ── Handler de tap para móvil ─────────────────────────────────────────────
  // Los celulares solo abren el teclado si focus() se llama DURANTE el toque
  // (de forma síncrona, dentro del evento). Nada de setTimeout ni readOnly:
  // volver el campo de solo lectura cierra el teclado, y un focus() posterior
  // no lo vuelve a abrir porque el campo ya tiene el foco.
  const handleTap = useCallback(() => {
    inputRef.current?.focus()
  }, [])

  // ── Hint táctil ───────────────────────────────────────────────────────────
  const [hintVisible, setHintVisible] = useState(true)

  const handleTapConHint = useCallback(() => {
    if (hintVisible) setHintVisible(false)
    handleTap()
  }, [handleTap, hintVisible])

  // ── Posición del cursor (derivada del estado) ─────────────────────────────
  const posicionCursor = estadosCaracteres.findIndex(e => e === "pendiente")

  // ── Retorno ───────────────────────────────────────────────────────────────
  return {
    // Estado
    estadosCaracteres,
    faseJuego,
    resultadosFinales,
    metricasEnVivo,
    posicionCursor,
    esTactil,
    hintVisible,

    // Refs (para el JSX)
    inputRef,
    contenedorRef,

    // Handlers
    handleInput,
    handleKeyDown,
    handleCompositionStart,
    handleCompositionEnd,
    handleTapConHint,
  }
}
