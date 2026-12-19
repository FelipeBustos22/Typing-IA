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
import { calcularWpm, calcularPrecision, calcularInicioPalabra } from "@/lib/calculos"
import { MOTOR, MOVIL } from "@/lib/config"
import { useEsTactil } from "@/hooks/useEsTactil"

// ─── Tipos ───────────────────────────────────────────────────────────────────

export type EstadoCaracter = "pendiente" | "correcto" | "error"
export type FaseJuego = "esperando" | "jugando" | "terminado"

export interface IMetricas {
  wpm: number        // neto: solo cuenta los caracteres correctos
  wpmBruto: number   // cuenta todos los caracteres escritos, con error o sin él
  precision: number
}

export interface IResultadosFinales extends IMetricas {
  tiempo: number
}

// ─── Cálculo de métricas ─────────────────────────────────────────────────────
// Función normal (fuera del hook) porque no necesita nada de React: recibe
// datos y devuelve números. La usan las métricas en vivo y los resultados
// finales, así ambos usan exactamente las mismas fórmulas.

function calcularMetricas(
  estados: EstadoCaracter[],
  pulsaciones: number,
  errores: number,
  segundos: number,
): IMetricas {
  const correctos = estados.filter(e => e === "correcto").length
  const escritos = estados.filter(e => e !== "pendiente").length

  return {
    wpm: calcularWpm(correctos, segundos),
    wpmBruto: calcularWpm(escritos, segundos),
    precision: calcularPrecision(pulsaciones, errores),
  }
}

interface IUseMotorTipeoArgs {
  textoObjetivo: string
  onIniciar?: () => void
  onReintentar?: () => void
}

// ─── Hook ────────────────────────────────────────────────────────────────────

export function useMotorTipeo({ textoObjetivo, onIniciar, onReintentar }: IUseMotorTipeoArgs) {

  // ── Estado visual de cada carácter ────────────────────────────────────────
  const [estadosCaracteres, setEstadosCaracteres] = useState<EstadoCaracter[]>(
    () => Array(textoObjetivo.length).fill("pendiente")
  )

  // ── Máquina de estados del juego ──────────────────────────────────────────
  const [faseJuego, setFaseJuego] = useState<FaseJuego>("esperando")

  // ── Resultados calculados al terminar ─────────────────────────────────────
  const [resultadosFinales, setResultadosFinales] = useState<IResultadosFinales | null>(null)

  // ── Métricas en vivo durante el tipeo ─────────────────────────────────────
  const [metricasEnVivo, setMetricasEnVivo] = useState<IMetricas | null>(null)

  // ── Copia "al instante" de los estados de cada carácter ───────────────────
  // ¿Por qué un ref además del useState de arriba?
  // Cuando llamas a setEstadosCaracteres, React NO cambia la variable
  // estadosCaracteres en ese momento: el valor nuevo solo existe en el
  // siguiente re-render (la siguiente vez que React vuelve a ejecutar esta
  // función para redibujar el componente). Dentro de un mismo evento de
  // teclado, la variable sigue teniendo el valor viejo.
  //
  // Para calcular el WPM neto justo al terminar necesitamos el valor
  // actualizado YA. Por eso guardamos el mismo array en un ref:
  //   - estadosRef → fuente de verdad para la LÓGICA (siempre al día)
  //   - estadosCaracteres (useState) → para el DIBUJO (provoca re-render)
  // Ambos se actualizan juntos en guardarEstados().
  const estadosRef = useRef<EstadoCaracter[]>(estadosCaracteres)

  // ── Refs internos ─────────────────────────────────────────────────────────
  const indicadorActual = useRef<number>(0)
  const tiempoInicio = useRef<number | null>(null)
  const tiempoFin = useRef<number | null>(null)
  const contadorErrores = useRef<number>(0)
  // Todas las teclas de carácter pulsadas, incluidas las que luego se borran.
  // Es el denominador de la precisión.
  const contadorPulsaciones = useRef<number>(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const contenedorRef = useRef<HTMLDivElement>(null)
  const composingRef = useRef(false)

  // Refs para callbacks — mantiene dependencias estables
  const onIniciarRef = useRef(onIniciar)
  useEffect(() => { onIniciarRef.current = onIniciar }, [onIniciar])

  const onReintentarRef = useRef(onReintentar)
  useEffect(() => { onReintentarRef.current = onReintentar }, [onReintentar])

  // ── Guardar estados (ref + useState a la vez) ─────────────────────────────
  // Siempre creamos un array NUEVO en vez de modificar el existente: React
  // compara la referencia del array para decidir si re-renderiza, así que
  // mutar el mismo array no actualizaría la pantalla.
  const guardarEstados = useCallback((nuevos: EstadoCaracter[]) => {
    estadosRef.current = nuevos
    setEstadosCaracteres(nuevos)
  }, [])

  // ── Procesamiento de caracteres ───────────────────────────────────────────
  const procesarCaracter = useCallback((caracter: string) => {
    const indice = indicadorActual.current
    if (indice >= textoObjetivo.length) return

    // Transición: esperando → jugando
    if (tiempoInicio.current === null) {
      tiempoInicio.current = Date.now()
      setFaseJuego("jugando")
      onIniciarRef.current?.()
    }

    const esperado = textoObjetivo[indice]
    const esCorrecta = caracter === esperado

    contadorPulsaciones.current += 1
    if (!esCorrecta) {
      contadorErrores.current += 1
    }

    const nuevos = [...estadosRef.current]
    nuevos[indice] = esCorrecta ? "correcto" : "error"
    guardarEstados(nuevos)

    indicadorActual.current = indice + 1

    // Transición: jugando → terminado
    if (indice + 1 >= textoObjetivo.length) {
      tiempoFin.current = Date.now()
      const segundos = (tiempoFin.current - tiempoInicio.current) / 1000

      setResultadosFinales({
        ...calcularMetricas(
          estadosRef.current,
          contadorPulsaciones.current,
          contadorErrores.current,
          segundos,
        ),
        tiempo: Math.round(segundos * 10) / 10,
      })
      setFaseJuego("terminado")
    }
  }, [textoObjetivo, guardarEstados])

  // ── Corrección (Backspace) ────────────────────────────────────────────────
  // porPalabra = false → Backspace: borra un carácter.
  // porPalabra = true  → Ctrl+Backspace (Windows/Linux) u Option+Backspace
  //                      (Mac): borra hasta el inicio de la palabra.
  //
  // Borrar NO descuenta errores: contadorErrores queda igual. Un error
  // corregido sigue bajando la precisión, pero ya no baja el WPM neto,
  // porque el carácter vuelve a "pendiente" y se puede escribir bien.
  const retroceder = useCallback((porPalabra: boolean) => {
    const indice = indicadorActual.current

    // Nada que borrar si no se ha escrito nada o si la partida ya terminó.
    if (indice === 0 || tiempoFin.current !== null) return

    const destino = porPalabra
      ? calcularInicioPalabra(textoObjetivo, indice)
      : indice - 1

    const nuevos = [...estadosRef.current]
    nuevos.fill("pendiente", destino, indice)
    guardarEstados(nuevos)

    indicadorActual.current = destino
  }, [textoObjetivo, guardarEstados])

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

      setMetricasEnVivo(calcularMetricas(
        estadosRef.current,
        contadorPulsaciones.current,
        contadorErrores.current,
        segundos,
      ))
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
  const handleTap = useCallback(() => {
    const input = inputRef.current
    if (!input) return
    input.focus()
    input.readOnly = true
    setTimeout(() => {
      input.readOnly = false
      input.focus()
    }, MOVIL.readOnlyDelayMs)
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
