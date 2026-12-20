import { describe, it, expect } from "vitest"
import { comenzarIntento, consultarIntento, finalizarIntento, obtenerFantasmas } from "./intentos"
import { crearAlmacenIntentosFalso as crearAlmacenFalso, escribirTexto as escribir } from "./pruebas/almacenes"
import type { IReto } from "@/types"

const RETO_HOY: IReto = { fecha: "2026-12-20", numero: 2, tematica: "historia", texto: "hola mundo" }
const INICIO = new Date("2026-12-20T12:00:00Z")

/** Un momento `segundos` después del inicio. */
const despues = (segundos: number) => new Date(INICIO.getTime() + segundos * 1000)

describe("comenzarIntento", () => {
  it("sin intento, el texto no se entrega", async () => {
    const { almacen } = crearAlmacenFalso()
    expect(await consultarIntento("ana", RETO_HOY, almacen, INICIO)).toEqual({ estado: "sin_intento" })
  })

  it("al comenzar entrega el texto y el reloj empieza en 0", async () => {
    const { almacen } = crearAlmacenFalso()

    expect(await comenzarIntento("ana", RETO_HOY, almacen, INICIO)).toEqual({
      estado: "en_curso", texto: "hola mundo", msTranscurridos: 0,
    })
  })

  it("comenzar de nuevo (recargar la página) NO reinicia el reloj", async () => {
    const { almacen } = crearAlmacenFalso()
    await comenzarIntento("ana", RETO_HOY, almacen, INICIO)

    const otraVez = await comenzarIntento("ana", RETO_HOY, almacen, despues(30))

    expect(otraVez).toEqual({ estado: "en_curso", texto: "hola mundo", msTranscurridos: 30_000 })
  })

  it("un intento en curso de más de 10 minutos queda vencido", async () => {
    const { almacen } = crearAlmacenFalso()
    await comenzarIntento("ana", RETO_HOY, almacen, INICIO)

    const estado = await consultarIntento("ana", RETO_HOY, almacen, despues(11 * 60))
    expect(estado.estado).toBe("vencido")
  })
})

describe("finalizarIntento", () => {
  it("un registro válido se guarda como completado, con el tiempo del servidor y el puesto", async () => {
    const { almacen } = crearAlmacenFalso()
    await comenzarIntento("ana", RETO_HOY, almacen, INICIO)

    const estado = await finalizarIntento("ana", RETO_HOY, escribir("hola mundo"), almacen, despues(12))

    // 10 caracteres (2 palabras) en 12 s del servidor → 10 wpm
    expect(estado).toEqual({
      estado: "completado",
      texto: "hola mundo",
      resultado: { wpm: 10, wpmBruto: 10, precision: 100, tiempo: 12, puesto: 1, participantes: 1 },
    })
  })

  it("un registro que no completa el texto se rechaza con su motivo", async () => {
    const { almacen } = crearAlmacenFalso()
    await comenzarIntento("ana", RETO_HOY, almacen, INICIO)

    const estado = await finalizarIntento("ana", RETO_HOY, escribir("hola"), almacen, despues(12))

    expect(estado).toEqual({ estado: "rechazado", texto: "hola mundo", motivo: "el registro no completa el texto." })
  })

  it("no se puede enviar dos veces: el segundo envío no cambia el resultado", async () => {
    const { almacen } = crearAlmacenFalso()
    await comenzarIntento("ana", RETO_HOY, almacen, INICIO)
    await finalizarIntento("ana", RETO_HOY, escribir("hola mundo"), almacen, despues(12))

    // Segundo envío, "más rápido" (6 s): debe ignorarse.
    const estado = await finalizarIntento("ana", RETO_HOY, escribir("hola mundo"), almacen, despues(6))

    expect(estado.estado === "completado" && estado.resultado.wpm).toBe(10)
  })

  it("sin haber comenzado, no guarda nada", async () => {
    const { almacen, filas } = crearAlmacenFalso()

    const estado = await finalizarIntento("ana", RETO_HOY, escribir("hola mundo"), almacen, despues(12))

    expect(estado).toEqual({ estado: "sin_intento" })
    expect(filas.size).toBe(0)
  })

  it("el puesto considera a los demás jugadores y la precisión mínima", async () => {
    const { almacen } = crearAlmacenFalso()

    // beto: más rápido (6 s) → puesto 1
    await comenzarIntento("beto", RETO_HOY, almacen, INICIO)
    await finalizarIntento("beto", RETO_HOY, escribir("hola mundo"), almacen, despues(6))
    // caro: muchos errores → no entra al ranking
    await comenzarIntento("caro", RETO_HOY, almacen, INICIO)
    await finalizarIntento("caro", RETO_HOY, escribir("xxxxxxxxxx"), almacen, despues(5))
    // ana: 12 s → puesto 2 de 2
    await comenzarIntento("ana", RETO_HOY, almacen, INICIO)
    const ana = await finalizarIntento("ana", RETO_HOY, escribir("hola mundo"), almacen, despues(12))

    expect(ana.estado === "completado" && ana.resultado).toMatchObject({ puesto: 2, participantes: 2 })

    const caro = await consultarIntento("caro", RETO_HOY, almacen, despues(20))
    expect(caro.estado === "completado" && caro.resultado).toMatchObject({ puesto: null, precision: 0 })
  })
})

describe("obtenerFantasmas", () => {
  /** Juega el intento oficial completo en `segundos`. */
  async function jugar(almacen: ReturnType<typeof crearAlmacenFalso>["almacen"], usuario: string, texto: string, segundos: number) {
    await comenzarIntento(usuario, RETO_HOY, almacen, INICIO)
    await finalizarIntento(usuario, RETO_HOY, escribir(texto), almacen, despues(segundos))
  }

  it("sin empezar o con el intento en curso no hay fantasmas", async () => {
    const { almacen } = crearAlmacenFalso()
    expect(await obtenerFantasmas("ana", RETO_HOY, almacen, INICIO)).toBeNull()

    await comenzarIntento("ana", RETO_HOY, almacen, INICIO)
    expect(await obtenerFantasmas("ana", RETO_HOY, almacen, despues(30))).toBeNull()
  })

  it("con el intento vencido sí (ya vio el texto), aunque no tenga fantasma propio", async () => {
    const { almacen } = crearAlmacenFalso()
    await jugar(almacen, "beto", "hola mundo", 6)
    await comenzarIntento("ana", RETO_HOY, almacen, INICIO)

    const fantasmas = await obtenerFantasmas("ana", RETO_HOY, almacen, despues(11 * 60))

    expect(fantasmas?.tuyo).toBeNull()
    expect(fantasmas?.lider).toMatchObject({ usuario: "beto", wpm: 20 })
  })

  it("el líder es el #1 del ranking: la precisión mínima también cuenta", async () => {
    const { almacen } = crearAlmacenFalso()
    await jugar(almacen, "caro", "xxxxxxxxxx", 5)   // más rápida, pero 0 % de precisión
    await jugar(almacen, "beto", "hola mundo", 6)
    await jugar(almacen, "ana", "hola mundo", 12)

    const fantasmas = await obtenerFantasmas("ana", RETO_HOY, almacen, despues(20))

    expect(fantasmas?.lider?.usuario).toBe("beto")
    expect(fantasmas?.tuyo).toMatchObject({ usuario: "ana", wpm: 10 })
    expect(fantasmas?.tuyo?.pulsaciones).toEqual(escribir("hola mundo"))
  })

  it("tu fantasma existe aunque no hayas entrado al ranking", async () => {
    const { almacen } = crearAlmacenFalso()
    await jugar(almacen, "caro", "xxxxxxxxxx", 5)

    const fantasmas = await obtenerFantasmas("caro", RETO_HOY, almacen, despues(20))

    expect(fantasmas?.tuyo).toMatchObject({ usuario: "caro", precision: 0 })
    expect(fantasmas?.lider).toBeNull()  // nadie entró al ranking
  })
})
