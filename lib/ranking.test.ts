import { describe, it, expect } from "vitest"
import { armarRanking, type IIntentoRanking } from "./ranking"

function intento(usuario: string, wpm: number, precision: number, terminadoEn = "2026-12-20T12:00:00Z"): IIntentoRanking {
  return { usuarioId: `id-${usuario}`, usuario, avatarUrl: null, wpm, precision, terminadoEn }
}

describe("armarRanking", () => {
  it("ordena por wpm de mayor a menor y numera los puestos", () => {
    const ranking = armarRanking([intento("ana", 60, 95), intento("beto", 80, 95), intento("caro", 70, 95)], null)

    expect(ranking.map(f => [f.puesto, f.usuario])).toEqual([[1, "beto"], [2, "caro"], [3, "ana"]])
  })

  it("con el mismo wpm gana la mayor precisión", () => {
    const ranking = armarRanking([intento("ana", 70, 92), intento("beto", 70, 98)], null)
    expect(ranking[0]?.usuario).toBe("beto")
  })

  it("con el mismo wpm y precisión gana quien terminó antes", () => {
    const ranking = armarRanking([
      intento("ana", 70, 95, "2026-12-20T15:00:00Z"),
      intento("beto", 70, 95, "2026-12-20T09:00:00Z"),
    ], null)
    expect(ranking[0]?.usuario).toBe("beto")
  })

  it("deja fuera a quien no alcanza la precisión mínima (80 %)", () => {
    const ranking = armarRanking([intento("ana", 120, 79.9), intento("beto", 50, 80)], null)

    expect(ranking.map(f => f.usuario)).toEqual(["beto"])
    expect(ranking[0]?.puesto).toBe(1)
  })

  it("marca la fila del jugador que mira", () => {
    const ranking = armarRanking([intento("ana", 60, 95), intento("beto", 80, 95)], "id-ana")
    expect(ranking.map(f => f.esTuyo)).toEqual([false, true])
  })

  it("no modifica el array recibido", () => {
    const intentos = [intento("ana", 60, 95), intento("beto", 80, 95)]
    armarRanking(intentos, null)
    expect(intentos.map(i => i.usuario)).toEqual(["ana", "beto"])
  })
})
