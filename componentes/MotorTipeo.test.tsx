import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, fireEvent, screen, cleanup, act, within } from "@testing-library/react"
import { calcularRecorrido } from "@/lib/fantasma"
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

describe("MotorTipeo — fantasma", () => {
  // Un fantasma que escribe "hola" a una letra por segundo.
  const recorrido = calcularRecorrido("hola", [
    { t: 400, tecla: "h" },
    { t: 1400, tecla: "o" },
    { t: 2400, tecla: "l" },
    { t: 3400, tecla: "a" },
  ])

  afterEach(() => {
    vi.useRealTimers()
  })

  it("arranca con tu primera tecla, avanza a su ritmo y al terminar compara los tiempos", () => {
    // Reloj falso: controlamos la animación, los relojes y el intervalo de
    // las métricas en vivo.
    vi.useFakeTimers({
      toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance", "Date", "setInterval", "clearInterval"],
    })
    const { container } = render(<MotorTipeo textoObjetivo="hola" fantasma={{ nombre: "luis (#1)", recorrido }} />)
    const input = screen.getByLabelText("Campo de escritura")
    const posicionFantasma = () =>
      Array.from(container.querySelectorAll("[data-estado]")).findIndex(span => span.hasAttribute("data-fantasma"))

    // Antes de empezar, espera en la primera letra.
    expect(posicionFantasma()).toBe(0)
    act(() => { vi.advanceTimersByTime(5000) })
    expect(posicionFantasma()).toBe(0)

    // Tu primera tecla: el fantasma escribe la suya al mismo tiempo.
    fireEvent.input(input, { target: { value: "h" } })
    expect(posicionFantasma()).toBe(1)

    act(() => { vi.advanceTimersByTime(1100) })
    expect(posicionFantasma()).toBe(2)
    expect(screen.getByText(/vs luis \(#1\)/).parentElement?.textContent).toContain("-1")

    // Terminas a los 1.1 s; el fantasma tardó 3 s.
    for (const tecla of "ola") fireEvent.input(input, { target: { value: tecla } })
    act(() => { vi.advanceTimersByTime(5000) })

    expect(posicionFantasma()).toBe(2)  // se detuvo donde iba
    expect(screen.getByText("le ganaste a luis (#1) por 1.9 s")).toBeTruthy()

    // Detalle lado a lado: tú 4 letras en 1.1 s (44 wpm), el fantasma en 3 s (16 wpm).
    const tabla = screen.getByRole("table", { name: /comparadas con las de luis/ })
    const fila = (etiqueta: string) =>
      within(tabla).getByRole("rowheader", { name: etiqueta }).closest("tr")?.textContent
    expect(fila("wpm")).toBe("wpm4416+28")
    expect(fila("bruto")).toBe("bruto4416+28")
    expect(fila("tiempo")).toBe("tiempo1.1 s3.0 s-1.9 s")
  })
})

describe("MotorTipeo — pantallas táctiles", () => {
  beforeEach(() => {
    // Simula un celular: la media query (pointer: coarse) se cumple.
    window.matchMedia = vi.fn(() => ({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })) as unknown as typeof window.matchMedia
  })

  it("tocar el texto enfoca el campo sin volverlo de solo lectura (así el teclado no se cierra)", () => {
    const { container } = render(<MotorTipeo textoObjetivo="hola" />)
    const input = screen.getByLabelText("Campo de escritura") as HTMLInputElement
    // En un celular no se enfoca solo: el teclado debe abrirse con un toque.
    expect(document.activeElement).not.toBe(input)

    fireEvent.click(container.querySelector("[data-estado]") as Element)

    expect(document.activeElement).toBe(input)
    expect(input.readOnly).toBe(false)
  })

  it("el campo invisible cubre solo el texto, no los botones del resultado", () => {
    render(<MotorTipeo textoObjetivo="ab" onReintentar={() => {}} />)
    const input = screen.getByLabelText("Campo de escritura")
    for (const tecla of "ab") fireEvent.input(input, { target: { value: tecla } })

    // El campo se posiciona sobre su contenedor: ahí debe estar el texto,
    // pero no el botón "nuevo texto" (si lo cubriera, no se podría tocar).
    const zona = input.parentElement
    expect(zona?.querySelector("[data-estado]")).toBeTruthy()
    expect(zona?.contains(screen.getByRole("button", { name: "nuevo texto" }))).toBe(false)
  })
})
