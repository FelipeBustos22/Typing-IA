// ── Reglas del motor de tipeo (funciones puras) ──────────────────────────────
//
// Aquí vive la LÓGICA del motor, sin nada de React: qué pasa con cada tecla.
// La usan dos lugares:
//   - hooks/useMotorTipeo.ts, en el navegador, mientras juegas.
//   - el servidor, para VERIFICAR un intento oficial: recibe la lista de
//     pulsaciones y la "reproduce" desde cero con estas mismas reglas.
//
// Como ambos usan exactamente el mismo código, el servidor llega al mismo
// resultado que viste en pantalla, y no tiene que creerle al navegador.
//
// El patrón se llama "reducer" (reductor): una función que recibe el estado
// actual y una acción, y devuelve el estado siguiente, sin modificar nada.
//   estado + acción → estado nuevo

import { calcularWpm, calcularPrecision, calcularInicioPalabra } from "@/lib/calculos"

export type EstadoCaracter = "pendiente" | "correcto" | "error"

/** Todo lo que el motor necesita recordar de una partida. */
export interface IEstadoMotor {
  estados: EstadoCaracter[]  // un estado por carácter del texto
  indice: number             // posición del cursor (siguiente carácter a escribir)
  pulsaciones: number        // teclas de carácter pulsadas, incluidas las borradas después
  errores: number            // pulsaciones incorrectas (corregirlas no las descuenta)
}

/** Lo que puede hacer el jugador. */
export type AccionMotor =
  | { tipo: "caracter"; caracter: string }
  | { tipo: "borrar"; porPalabra: boolean }  // porPalabra: Ctrl/Option+Backspace

export interface IMetricas {
  wpm: number        // neto: solo cuenta los caracteres correctos
  wpmBruto: number   // cuenta todos los caracteres escritos, con error o sin él
  precision: number
}

export interface IResultadosFinales extends IMetricas {
  tiempo: number     // segundos, con un decimal
}

export function crearEstadoInicial(texto: string): IEstadoMotor {
  return {
    estados: Array<EstadoCaracter>(texto.length).fill("pendiente"),
    indice: 0,
    pulsaciones: 0,
    errores: 0,
  }
}

/** La partida termina cuando el cursor pasa el último carácter (con o sin errores). */
export function estaTerminado(estado: IEstadoMotor): boolean {
  return estado.indice >= estado.estados.length
}

/**
 * Aplica una acción y devuelve el estado siguiente.
 *
 * Si la acción no cambia nada (borrar sin haber escrito, teclear después de
 * terminar) devuelve EL MISMO objeto. Así quien llama puede saber si la
 * acción "contó" comparando con ===.
 */
export function aplicarAccion(estado: IEstadoMotor, accion: AccionMotor, texto: string): IEstadoMotor {
  // Terminada la partida, nada la modifica.
  if (estaTerminado(estado)) return estado

  if (accion.tipo === "caracter") {
    const esCorrecta = accion.caracter === texto[estado.indice]
    const estados = [...estado.estados]  // array NUEVO: no se modifica el anterior
    estados[estado.indice] = esCorrecta ? "correcto" : "error"

    return {
      estados,
      indice: estado.indice + 1,
      pulsaciones: estado.pulsaciones + 1,
      errores: estado.errores + (esCorrecta ? 0 : 1),
    }
  }

  // Borrar: nada que hacer si el cursor está al inicio.
  if (estado.indice === 0) return estado

  const destino = accion.porPalabra
    ? calcularInicioPalabra(texto, estado.indice)
    : estado.indice - 1

  // Borrar NO descuenta errores: un error corregido sigue bajando la
  // precisión, pero ya no baja el WPM neto, porque el carácter vuelve a
  // "pendiente" y se puede escribir bien.
  const estados = [...estado.estados]
  estados.fill("pendiente", destino, estado.indice)
  return { ...estado, estados, indice: destino }
}

/** WPM neto, WPM bruto y precisión para un estado y un tiempo dados. */
export function calcularMetricas(estado: IEstadoMotor, segundos: number): IMetricas {
  const correctos = estado.estados.filter(e => e === "correcto").length
  const escritos = estado.estados.filter(e => e !== "pendiente").length

  return {
    wpm: calcularWpm(correctos, segundos),
    wpmBruto: calcularWpm(escritos, segundos),
    precision: calcularPrecision(estado.pulsaciones, estado.errores),
  }
}

// ── Registro de pulsaciones ───────────────────────────────────────────────────
//
// Durante un intento oficial el navegador anota cada acción con su momento.
// Ese registro es lo que se envía al servidor, y lo que después se reproduce
// como "fantasma" en la práctica (lib/fantasma.ts).
//
// tecla: el carácter escrito, o una de estas dos palabras para las
// correcciones. Un carácter del texto siempre es UNA letra, así que nunca se
// confunde con "BORRAR" (que tiene 6).

export const TECLA_BORRAR = "BORRAR"
export const TECLA_BORRAR_PALABRA = "BORRAR_PALABRA"

export interface IPulsacion {
  t: number      // milisegundos desde que apareció el texto
  tecla: string
}

/** Convierte una pulsación registrada en la acción del motor que representa. */
export function accionDesdePulsacion(pulsacion: IPulsacion): AccionMotor {
  if (pulsacion.tecla === TECLA_BORRAR) return { tipo: "borrar", porPalabra: false }
  if (pulsacion.tecla === TECLA_BORRAR_PALABRA) return { tipo: "borrar", porPalabra: true }
  return { tipo: "caracter", caracter: pulsacion.tecla }
}

/** La pulsación que se anota para una acción (la inversa de accionDesdePulsacion). */
export function teclaDesdeAccion(accion: AccionMotor): string {
  if (accion.tipo === "caracter") return accion.caracter
  return accion.porPalabra ? TECLA_BORRAR_PALABRA : TECLA_BORRAR
}

/** Reproduce un registro completo desde cero y devuelve el estado final. */
export function reproducirPulsaciones(texto: string, pulsaciones: IPulsacion[]): IEstadoMotor {
  return pulsaciones.reduce(
    (estado, pulsacion) => aplicarAccion(estado, accionDesdePulsacion(pulsacion), texto),
    crearEstadoInicial(texto),
  )
}
