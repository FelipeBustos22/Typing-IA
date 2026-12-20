import { describe, it, expect } from "vitest"
import {
  aplicarAccion,
  calcularMetricas,
  crearEstadoInicial,
  estaTerminado,
  reproducirPulsaciones,
  TECLA_BORRAR,
  TECLA_BORRAR_PALABRA,
  type AccionMotor,
  type IPulsacion,
} from "./motor"

const TEXTO = "hola mundo"

/** Aplica varias acciones seguidas, como si el jugador las tecleara. */
function aplicarTodas(texto: string, acciones: AccionMotor[]) {
  return acciones.reduce((estado, accion) => aplicarAccion(estado, accion, texto), crearEstadoInicial(texto))
}

const escribir = (texto: string): AccionMotor[] =>
  [...texto].map(caracter => ({ tipo: "caracter", caracter }))

describe("aplicarAccion — escribir", () => {
  it("marca correcto o error y avanza el cursor", () => {
    const estado = aplicarTodas(TEXTO, escribir("hx"))

    expect(estado.estados.slice(0, 3)).toEqual(["correcto", "error", "pendiente"])
    expect(estado.indice).toBe(2)
    expect(estado.pulsaciones).toBe(2)
    expect(estado.errores).toBe(1)
  })

  it("no modifica el estado anterior (devuelve uno nuevo)", () => {
    const inicial = crearEstadoInicial(TEXTO)
    aplicarAccion(inicial, { tipo: "caracter", caracter: "h" }, TEXTO)

    expect(inicial.indice).toBe(0)
    expect(inicial.estados[0]).toBe("pendiente")
  })

  it("termina al pasar el último carácter, aunque haya errores", () => {
    const estado = aplicarTodas("ab", escribir("ax"))
    expect(estaTerminado(estado)).toBe(true)
  })

  it("después de terminar, ninguna acción cambia nada (devuelve el mismo objeto)", () => {
    const terminado = aplicarTodas("ab", escribir("ab"))

    expect(aplicarAccion(terminado, { tipo: "caracter", caracter: "c" }, "ab")).toBe(terminado)
    expect(aplicarAccion(terminado, { tipo: "borrar", porPalabra: false }, "ab")).toBe(terminado)
  })
})

describe("aplicarAccion — borrar", () => {
  it("borrar al inicio no hace nada (devuelve el mismo objeto)", () => {
    const inicial = crearEstadoInicial(TEXTO)
    expect(aplicarAccion(inicial, { tipo: "borrar", porPalabra: false }, TEXTO)).toBe(inicial)
  })

  it("borra un carácter sin descontar el error", () => {
    const estado = aplicarTodas(TEXTO, [...escribir("hx"), { tipo: "borrar", porPalabra: false }])

    expect(estado.indice).toBe(1)
    expect(estado.estados[1]).toBe("pendiente")
    expect(estado.errores).toBe(1)
  })

  it("borrar por palabra vuelve al inicio de la palabra", () => {
    const estado = aplicarTodas(TEXTO, [...escribir("hola mu"), { tipo: "borrar", porPalabra: true }])
    expect(estado.indice).toBe(5)
  })
})

describe("calcularMetricas", () => {
  it("wpm neto cuenta solo los correctos y la precisión cuenta los errores corregidos", () => {
    // 10 caracteres, uno equivocado y corregido: queda todo correcto,
    // pero hubo 11 pulsaciones con 1 error.
    const estado = aplicarTodas(TEXTO, [
      ...escribir("hx"),
      { tipo: "borrar", porPalabra: false },
      ...escribir("ola mundo"),
    ])

    // 10 caracteres en 12 segundos → (10/5) / (12/60) = 10 wpm
    expect(calcularMetricas(estado, 12)).toEqual({ wpm: 10, wpmBruto: 10, precision: 90.9 })
  })
})

describe("reproducirPulsaciones", () => {
  it("reproducir el registro da exactamente el mismo estado que jugar", () => {
    const acciones: AccionMotor[] = [
      ...escribir("hola mx"),
      { tipo: "borrar", porPalabra: true },
      ...escribir("mundp"),
    ]
    const jugado = aplicarTodas(TEXTO, acciones)

    // El mismo juego, pero como registro de pulsaciones (lo que viaja al servidor)
    const registro: IPulsacion[] = acciones.map((accion, i) => ({
      t: i * 100,
      tecla: accion.tipo === "caracter"
        ? accion.caracter
        : accion.porPalabra ? TECLA_BORRAR_PALABRA : TECLA_BORRAR,
    }))

    expect(reproducirPulsaciones(TEXTO, registro)).toEqual(jugado)
  })
})
