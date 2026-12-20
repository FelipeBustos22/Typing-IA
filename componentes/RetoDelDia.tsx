"use client"

// ── RetoDelDia ───────────────────────────────────────────────────────────────
// Coordina el recorrido del reto diario para un usuario con sesión:
//
//   aviso → cuenta regresiva → intento oficial → verificando → resultado
//                                                              ↓
//                                                   práctica (no cuenta)
//
// El estado del intento lo decide SIEMPRE el servidor (EstadoIntento): este
// componente solo lo muestra y avisa cuando el jugador hace algo. Así, si
// recargas la página, vuelves exactamente al mismo punto.
//
// Solo se renderiza cuando hay sesión iniciada (lo decide app/reto/page.tsx).

import { useEffect, useRef, useState, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import type { IRetoHoy } from "@/types"
import type { IPulsacion } from "@/lib/motor"
import { RETO } from "@/lib/config"
import MotorTipeo from "@/componentes/MotorTipeo"
import AvisoIntentoOficial from "@/componentes/AvisoIntentoOficial"
import CuentaRegresiva from "@/componentes/CuentaRegresiva"
import ResultadoOficial from "@/componentes/ResultadoOficial"
import {
  aErrorAPI,
  comenzarIntentoAPI,
  enviarResultadoAPI,
  obtenerRetoHoyAPI,
  type ErrorAPI,
} from "@/lib/api"
// Un Client Component puede importar una Server Action y usarla en un <form>:
// la función se sigue ejecutando en el servidor.
import { iniciarSesionConGithub } from "@/app/auth/acciones"

// Pasos de la interfaz que no dependen del servidor (transiciones locales).
type Paso = "normal" | "cuenta" | "comenzando" | "enviando" | "practica"

const BOTON_ACENTO =
  "px-4 py-1.5 text-sm rounded-sm border border-acento/50 text-acento hover:border-acento hover:bg-acento/5 transition-all duration-150"

export default function RetoDelDia() {
  const [datos, setDatos] = useState<IRetoHoy | null>(null)
  const [paso, setPaso] = useState<Paso>("normal")

  // Guardamos el error completo (no solo el texto) para saber su código.
  const [error, setError] = useState<ErrorAPI | null>(null)
  // Qué hace "reintentar": volver a cargar, o reenviar el resultado.
  const [errorAlEnviar, setErrorAlEnviar] = useState(false)

  // Contador de cargas: cambiarlo vuelve a ejecutar el efecto de carga.
  const [intentoCarga, setIntentoCarga] = useState(0)
  // Contador de partidas de práctica: cambia la "key" del motor para
  // montarlo de nuevo (limpio) en cada repetición.
  const [partidaPractica, setPartidaPractica] = useState(0)

  // El registro del intento oficial, por si hay que reenviarlo. Es un ref y
  // no un estado porque no se dibuja: solo hay que recordarlo.
  const pulsacionesRef = useRef<IPulsacion[] | null>(null)

  // useRouter da acceso a la navegación de Next.js. router.refresh() vuelve a
  // ejecutar los Server Components de la página (aquí, el ranking) sin
  // recargar el navegador ni perder el estado de este componente.
  const router = useRouter()

  // ── Carga inicial ──────────────────────────────────────────────────────────
  // useEffect ejecuta código DESPUÉS de que el componente aparece en pantalla
  // ("se monta"). Es el lugar para hablar con el exterior, como pedir datos.
  // La variable "cancelado" evita actualizar el estado si el componente
  // desaparece antes de que llegue la respuesta.
  useEffect(() => {
    let cancelado = false

    obtenerRetoHoyAPI()
      .then(respuesta => {
        if (!cancelado) setDatos(respuesta)
      })
      .catch((err: unknown) => {
        if (!cancelado) setError(aErrorAPI(err))
      })

    return () => { cancelado = true }
  }, [intentoCarga])

  // ── Acciones ───────────────────────────────────────────────────────────────

  /** Al terminar la cuenta regresiva: el servidor empieza el reloj y entrega el texto. */
  async function comenzar() {
    setPaso("comenzando")
    try {
      const intento = await comenzarIntentoAPI()
      // La forma "función" de setDatos (d => ...) usa el valor más reciente
      // del estado, aunque este código se haya creado en un render anterior.
      setDatos(d => (d ? { ...d, intento } : d))
    } catch (err) {
      setErrorAlEnviar(false)
      setError(aErrorAPI(err))
    } finally {
      setPaso("normal")
    }
  }

  /** Al terminar el texto oficial: el servidor verifica el registro. */
  async function enviar(pulsaciones: IPulsacion[]) {
    if (!datos) return
    pulsacionesRef.current = pulsaciones
    setPaso("enviando")
    setError(null)
    try {
      const intento = await enviarResultadoAPI(datos.fecha, pulsaciones)
      setDatos(d => (d ? { ...d, intento } : d))
      router.refresh() // actualiza el ranking de la página
    } catch (err) {
      setErrorAlEnviar(true)
      setError(aErrorAPI(err))
    } finally {
      setPaso("normal")
    }
  }

  function reintentar() {
    setError(null)
    if (errorAlEnviar && pulsacionesRef.current) {
      void enviar(pulsacionesRef.current)
    } else {
      setDatos(null)
      setIntentoCarga(n => n + 1)
    }
  }

  // ── Render ─────────────────────────────────────────────────────────────────

  if (error) {
    return (
      <Tarjeta acento="error">
        <div role="alert" className="flex flex-col gap-3 animar-aparicion">
          <p className="text-sm text-error">
            {errorAlEnviar ? "no se pudo enviar tu resultado" : "no se pudo cargar el reto de hoy"}
          </p>
          <p className="text-xs text-muted">{error.message}</p>
          {errorAlEnviar && (
            <p className="text-xs text-muted">
              tus pulsaciones siguen guardadas en esta página: no la recargues y pulsa reenviar.
            </p>
          )}
          {error.referencia && (
            <p className="text-[11px] text-opaco">referencia: {error.referencia}</p>
          )}

          {/* Con la sesión vencida, "reintentar" fallaría igual: ofrecemos
              volver a entrar. Para cualquier otro error, reintentar. */}
          {error.codigo === "SIN_SESION" ? (
            <form action={iniciarSesionConGithub}>
              <button type="submit" className={BOTON_ACENTO}>entrar con GitHub</button>
            </form>
          ) : (
            <button onClick={reintentar} className={`self-start ${BOTON_ACENTO}`}>
              {errorAlEnviar ? "reenviar" : "reintentar"}
            </button>
          )}
        </div>
      </Tarjeta>
    )
  }

  if (!datos) return <Cargando mensaje="cargando el reto de hoy..." />

  const { intento } = datos

  if (paso === "cuenta") {
    return <CuentaRegresiva segundos={RETO.cuentaRegresivaS} onTerminar={comenzar} />
  }
  if (paso === "comenzando") return <Cargando mensaje="preparando el texto..." />
  if (paso === "enviando") return <Cargando mensaje="verificando tu resultado..." />

  // ── Práctica: el mismo texto, sin que cuente ──────────────────────────────
  if (paso === "practica" && intento.estado !== "sin_intento") {
    return (
      <section className="w-full animar-aparicion">
        <div className="mb-3 flex items-center justify-between text-xs">
          <span className="text-muted tracking-widest uppercase">práctica · no cuenta para el ranking</span>
          <button onClick={() => setPaso("normal")} className="text-opaco hover:text-texto transition-colors duration-150">
            volver a mi resultado
          </button>
        </div>
        <MotorTipeo
          key={`practica-${partidaPractica}`}
          textoObjetivo={intento.texto}
          onReintentar={() => setPartidaPractica(n => n + 1)}
        />
      </section>
    )
  }

  switch (intento.estado) {
    case "sin_intento":
      return <AvisoIntentoOficial largo={datos.largo} onComenzar={() => setPaso("cuenta")} />

    case "en_curso": {
      // Si al cargar ya llevaba más de unos segundos, es que recargó la página.
      const retomado = intento.msTranscurridos > 5_000
      return (
        <section className="w-full animar-aparicion">
          <p className="mb-3 text-xs text-acento tracking-widest uppercase">
            intento oficial
            {retomado && (
              <span className="normal-case tracking-normal text-muted">
                {" "}· retomado: el reloj sigue corriendo desde hace {Math.round(intento.msTranscurridos / 1000)} s
              </span>
            )}
          </p>
          <MotorTipeo key={`oficial-${datos.fecha}`} textoObjetivo={intento.texto} oficial onTerminar={enviar} />
        </section>
      )
    }

    case "completado":
      return <ResultadoOficial resultado={intento.resultado} onPracticar={() => setPaso("practica")} />

    case "rechazado":
    case "vencido":
      return (
        <Tarjeta acento="error">
          <div role="status" className="flex flex-col gap-3">
            <p className="text-sm text-error">
              {intento.estado === "vencido" ? "tu intento oficial venció" : "tu intento oficial no pudo verificarse"}
            </p>
            <p className="text-xs text-muted">
              {intento.estado === "vencido"
                ? `pasaron más de ${RETO.tiempoMaximoIntentoMs / 60_000} minutos sin terminarlo. mañana hay un reto nuevo.`
                : `motivo: ${intento.motivo}`}
            </p>
            <button onClick={() => setPaso("practica")} className={`self-start ${BOTON_ACENTO}`}>
              jugar como práctica
            </button>
          </div>
        </Tarjeta>
      )
  }
}

// ── Piezas visuales pequeñas ─────────────────────────────────────────────────
// Funciones componente de uso interno: no se exportan porque solo las usa
// este archivo.

function Tarjeta({ acento, children }: { acento: "acento" | "error"; children: ReactNode }) {
  return (
    <section className="w-full">
      <div className="relative w-full rounded-sm border border-borde bg-bg-elevated px-5 py-6 sm:px-8 sm:py-8 min-h-36 flex items-center sombra-card">
        <div className={`absolute left-0 top-6 bottom-6 w-px rounded-full ${acento === "error" ? "bg-error opacity-70" : "bg-acento opacity-30"}`} />
        {children}
      </div>
    </section>
  )
}

function Cargando({ mensaje }: { mensaje: string }) {
  return (
    <section className="w-full" aria-busy="true">
      <div className="relative w-full rounded-sm border border-borde bg-bg-elevated px-5 py-6 sm:px-8 sm:py-8 min-h-36 flex items-center sombra-card">
        <div className="absolute left-0 top-6 bottom-6 w-px rounded-full bg-acento opacity-30" />
        <div className="flex flex-col gap-3 w-full animar-aparicion">
          <div aria-hidden="true" className="flex flex-col gap-3">
            <div className="h-5 rounded-sm bg-borde-bright animar-pulso w-full" />
            <div className="h-5 rounded-sm bg-borde-bright animar-pulso w-4/5" style={{ animationDelay: "0.15s" }} />
            <div className="h-5 rounded-sm bg-borde-bright animar-pulso w-3/5" style={{ animationDelay: "0.3s" }} />
          </div>
          <p role="status" className="text-xs text-muted mt-1 tracking-wide">{mensaje}</p>
        </div>
      </div>
    </section>
  )
}
