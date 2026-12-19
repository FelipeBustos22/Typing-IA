// ─── Funciones de cálculo ─────────────────────────────────────────────────────
//
// Estas son funciones PURAS: reciben datos y devuelven un resultado.
// No usan useState, no hacen fetch, no tocan el DOM.
//
// ¿Por qué funciones puras?
// Son las más fáciles de razonar y verificar. Dado el mismo input, siempre
// devuelven exactamente el mismo output. Si el WPM sale mal, el bug está aquí,
// no disperso por varios componentes. También son muy fáciles de testear.
//
// ─── Calcular WPM (palabras por minuto) ───────────────────────────────────────
//
// La fórmula estándar de mecanografía usa "palabras estándar" de 5 caracteres.
// No cuenta palabras reales separadas por espacios, sino que divide el total
// de caracteres entre 5. Esto normaliza el resultado independientemente del
// idioma o la longitud de las palabras.
//
// Fórmula:  WPM = (totalCaracteres / 5) / minutos
//
// Ejemplo:
//   300 caracteres en 60 segundos → (300/5) / 1 = 60 WPM
//   300 caracteres en 120 segundos → (300/5) / 2 = 30 WPM
//
// La misma función sirve para las dos variantes que muestra la app; solo
// cambia QUÉ caracteres se le pasan:
//   - WPM neto:  solo los caracteres correctos  (velocidad "útil")
//   - WPM bruto: todos los escritos, con error o sin él (velocidad de dedos)

export function calcularWpm(totalCaracteres: number, segundos: number): number {
  // Protección contra división por cero.
  // Si el tiempo es 0 (algo imposible en uso real, pero posible en un bug),
  // devolvemos 0 en vez de Infinity.
  if (segundos <= 0) return 0

  const palabrasEstandar = totalCaracteres / 5
  const minutos = segundos / 60
  const wpm = palabrasEstandar / minutos

  // Math.round redondea al entero más cercano.
  // No tiene sentido mostrar "67.384 WPM" — un entero es suficientemente preciso.
  return Math.round(wpm)
}

// ─── Calcular precisión (porcentaje de acierto) ──────────────────────────────
//
// Mide qué porcentaje de las pulsaciones fueron correctas.
//
// Fórmula:  precisión = ((totalPulsaciones - errores) / totalPulsaciones) * 100
//
// totalPulsaciones son TODOS los caracteres tecleados, incluidos los que el
// usuario borró después con Backspace. Por eso puede ser mayor que el largo
// del texto. Un error corregido sigue contando como error: la precisión mide
// cuántas veces acertaste al primer intento, no cómo quedó el texto al final.
//
// Ejemplo:
//   200 pulsaciones, 10 errores → ((200 - 10) / 200) * 100 = 95%
//   200 pulsaciones, 0 errores  → ((200 - 0) / 200) * 100  = 100%

export function calcularPrecision(totalPulsaciones: number, errores: number): number {
  // Protección contra división por cero.
  if (totalPulsaciones <= 0) return 0

  const precision = ((totalPulsaciones - errores) / totalPulsaciones) * 100

  // Redondeamos a un decimal para dar un poco más de resolución que WPM.
  // Ejemplo: 97.3% en vez de 97%
  return Math.round(precision * 10) / 10
}

// ─── Calcular inicio de palabra (para Ctrl+Backspace) ────────────────────────
//
// Dado el texto y la posición del cursor, devuelve el índice donde empieza la
// palabra que está justo antes del cursor. Imita el Ctrl+Backspace de
// cualquier editor: primero se salta los espacios pegados al cursor y luego
// retrocede hasta el espacio anterior (o hasta el inicio del texto).
//
// Ejemplos con "hola mundo" (| marca el cursor):
//   "hola mun|do"  → 5  (borra "mun")
//   "hola |mundo"  → 0  (se salta el espacio y borra "hola ")
//   "|hola mundo"  → 0  (no hay nada que borrar)

export function calcularInicioPalabra(texto: string, cursor: number): number {
  let indice = cursor

  // 1. Saltar los espacios que están justo antes del cursor
  while (indice > 0 && texto[indice - 1] === " ") {
    indice--
  }

  // 2. Retroceder hasta el espacio anterior o el inicio del texto
  while (indice > 0 && texto[indice - 1] !== " ") {
    indice--
  }

  return indice
}
