import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, fireEvent, screen, cleanup } from "@testing-library/react"
import MotorTipeo from "./MotorTipeo"

// ContadorAnimado anima los números con requestAnimationFrame. En los tests
// queremos ver el valor final directamente, así que lo reemplazamos por una
// versión sin animación.
vi.mock("@/componentes/ContadorAnimado", () => ({
  default: ({ valor, decimales = 0 }: { valor: number; decimales?: number }) =>
    valor.toFixed(decimales),
}))

beforeEach(() => {
  // jsdom (el navegador simulado de los tests) no implementa matchMedia,
  // que useEsTactil usa para detectar pantallas táctiles.
  window.matchMedia = vi.fn(() => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

// ─── Helpers ─────────────────────────────────────────────────────────────────

function renderizarMotor(texto: string, onReintentar?: () => void) {
  const { container } = render(<MotorTipeo textoObjetivo={texto} onReintentar={onReintentar} />)
  const input = screen.getByLabelText("Campo de escritura")

  return {
    input,
    // Estado de cada carácter del texto, en orden: "pendiente" | "correcto" | "error"
    estados: () =>
      Array.from(container.querySelectorAll("[data-estado]"))
        .map(span => span.getAttribute("data-estado")),
    // Simula escribir carácter a carácter en el input oculto
    escribir: (teclas: string) => {
      for (const tecla of teclas) {
        fireEvent.input(input, { target: { value: tecla } })
      }
    },
    borrar: (opciones: { ctrlKey?: boolean; altKey?: boolean } = {}) =>
      fireEvent.keyDown(input, { key: "Backspace", ...opciones }),
  }
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe("MotorTipeo — corrección con Backspace", () => {
  it("borra el último carácter y permite corregir el error", () => {
    const motor = renderizarMotor("hola")

    motor.escribir("hx")
    expect(motor.estados()).toEqual(["correcto", "error", "pendiente", "pendiente"])

    motor.borrar()
    expect(motor.estados()).toEqual(["correcto", "pendiente", "pendiente", "pendiente"])

    motor.escribir("o")
    expect(motor.estados()).toEqual(["correcto", "correcto", "pendiente", "pendiente"])
  })

  it("no hace nada si todavía no se ha escrito nada", () => {
    const motor = renderizarMotor("hola")
    motor.borrar()
    expect(motor.estados()).toEqual(["pendiente", "pendiente", "pendiente", "pendiente"])
  })

  it("Ctrl+Backspace borra hasta el inicio de la palabra", () => {
    const motor = renderizarMotor("hola mundo")

    motor.escribir("hola mu")
    motor.borrar({ ctrlKey: true })
    // Se borra "mu"; "hola " queda intacto
    expect(motor.estados().slice(0, 7)).toEqual([
      "correcto", "correcto", "correcto", "correcto", "correcto", "pendiente", "pendiente",
    ])

    motor.borrar({ ctrlKey: true })
    // Se salta el espacio y borra "hola"
    expect(motor.estados().every(e => e === "pendiente")).toBe(true)
  })

  it("Option+Backspace (Mac) también borra la palabra", () => {
    const motor = renderizarMotor("hola mundo")
    motor.escribir("hola mu")
    motor.borrar({ altKey: true })
    expect(motor.estados()[5]).toBe("pendiente")
    expect(motor.estados()[4]).toBe("correcto")
  })

  it("ignora Backspace mientras hay una tilde pendiente (composición)", () => {
    const motor = renderizarMotor("hola")

    motor.escribir("h")
    fireEvent.compositionStart(motor.input)
    motor.borrar()
    fireEvent.compositionEnd(motor.input)

    // El Backspace canceló la tilde, no la "h"
    expect(motor.estados()[0]).toBe("correcto")
  })
})

describe("MotorTipeo — resultados finales", () => {
  it("calcula WPM neto, WPM bruto y precisión contando errores corregidos", () => {
    const reloj = vi.spyOn(Date, "now")
    const motor = renderizarMotor("hola mundo") // 10 caracteres

    reloj.mockReturnValue(1_000)
    motor.escribir("x")         // error...
    motor.borrar()              // ...corregido (sigue contando para la precisión)
    motor.escribir("hxla mund") // la "x" en lugar de la "o" queda SIN corregir

    reloj.mockReturnValue(7_000) // 6 segundos después
    motor.escribir("o")          // último carácter → termina la partida

    expect(screen.getByText("resultados")).toBeTruthy()

    // WPM neto:  9 correctos  / 5 / 0.1 min = 18
    expect(screen.getByText("18")).toBeTruthy()
    // WPM bruto: 10 escritos  / 5 / 0.1 min = 20
    expect(screen.getByText("20")).toBeTruthy()
    // Precisión: 11 pulsaciones, 2 errores → 9/11 = 81.8%
    expect(screen.getByText("81.8%")).toBeTruthy()
    expect(screen.getByText("6.0s")).toBeTruthy()

    // Con la partida terminada, Backspace ya no modifica nada
    motor.borrar()
    expect(motor.estados()[9]).toBe("correcto")
  })
})

describe("MotorTipeo — accesibilidad", () => {
  it("el input describe el texto completo para lectores de pantalla", () => {
    const motor = renderizarMotor("hola mundo")

    const idDescripcion = motor.input.getAttribute("aria-describedby")
    expect(idDescripcion).toBeTruthy()
    expect(document.getElementById(idDescripcion!)?.textContent).toBe("hola mundo")
  })

  it("oculta la versión letra por letra a los lectores de pantalla", () => {
    const motor = renderizarMotor("hola")
    motor.escribir("h")

    const primeraLetra = document.querySelector("[data-estado]")
    expect(primeraLetra?.closest("[aria-hidden='true']")).toBeTruthy()
  })

  it("anuncia los resultados al terminar", () => {
    const motor = renderizarMotor("hola")
    const region = screen.getByRole("status")

    expect(region.textContent).toBe("")
    motor.escribir("hola")
    expect(region.textContent).toContain("Texto terminado")
    expect(region.textContent).toContain("palabras por minuto")
  })

  it("Tab reinicia al terminar, pero Shift+Tab queda libre para navegar", () => {
    const onReintentar = vi.fn()
    const motor = renderizarMotor("hola", onReintentar)
    motor.escribir("hola")

    fireEvent.keyDown(window, { key: "Tab", shiftKey: true })
    expect(onReintentar).not.toHaveBeenCalled()

    fireEvent.keyDown(window, { key: "Tab" })
    expect(onReintentar).toHaveBeenCalledTimes(1)
  })
})
