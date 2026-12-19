// ── Normalización del texto generado por la IA ───────────────────────────────
//
// Los modelos de lenguaje escriben con tipografía "bonita": comillas curvas (“ ”),
// rayas (—), puntos suspensivos de un solo carácter (…), saltos de línea, restos
// de markdown (**negrita**) o una frase de introducción ("Aquí tienes...:").
// Casi nada de eso se puede escribir con un teclado normal, así que el usuario
// estaría OBLIGADO a fallar en esos caracteres.
//
// normalizarTexto convierte la respuesta del modelo en texto "tecleable".
// Es una función pura (mismo input → mismo output) y se ejecuta en el servidor,
// dentro de lib/ollama.ts, antes de enviar el texto al cliente.

// ─── Reemplazos carácter a carácter ──────────────────────────────────────────
// Cada par es [qué buscar, por qué reemplazarlo].
const REEMPLAZOS: ReadonlyArray<[RegExp, string]> = [
  [/[“”„‟«»″]/g, '"'],              // comillas dobles tipográficas → "
  [/[‘’‚‛′]/g, "'"],                 // comillas simples y apóstrofos curvos → '
  [/[—–‒―−]/g, "-"],                 // rayas, guiones largos y signo menos → -
  [/…/g, "..."],                     // puntos suspensivos (1 carácter) → ...
  [/[\u200B-\u200D\u2060\uFEFF]/g, ""], // caracteres invisibles de ancho cero
  [/[*`]/g, ""],                     // restos de markdown: **negrita**, `código`
]

/**
 * Limpia el texto generado por la IA para que se pueda escribir con un
 * teclado estándar.
 */
export function normalizarTexto(texto: string): string {
  // 1. Unicode NFC: une letras y tildes que vienen "separadas".
  //    Un modelo puede devolver "é" como dos caracteres (e + ´ combinable).
  //    Se ven iguales, pero el teclado produce la versión de UN carácter, así
  //    que la comparación carácter a carácter fallaría aunque el usuario
  //    escribiera bien.
  let resultado = texto.normalize("NFC")

  // 2. Caracteres tipográficos → equivalentes de teclado.
  for (const [patron, reemplazo] of REEMPLAZOS) {
    resultado = resultado.replace(patron, reemplazo)
  }

  // 3. Quitar la introducción ("Aquí tienes un párrafo sobre historia:").
  //    Se hace ANTES de unir las líneas, porque la señal que usamos es
  //    justamente el salto de línea después de los dos puntos.
  resultado = quitarIntroduccion(resultado)

  // 4. Saltos de línea, tabulaciones, espacios dobles y espacios especiales
  //    (como el espacio "duro" \u00A0) → un solo espacio normal.
  //    En JavaScript, \s ya incluye todos esos tipos de espacio.
  resultado = resultado.replace(/\s+/g, " ").trim()

  // 5. Comillas que envuelven TODO el párrafo: "La historia de...".
  resultado = quitarComillasEnvolventes(resultado)

  return resultado
}

// ─── Funciones auxiliares ─────────────────────────────────────────────────────

/**
 * Si la primera línea termina en ":" y hay más texto debajo, es casi seguro
 * una frase de introducción del modelo, no parte del párrafo.
 *
 * Solo se detecta cuando la introducción va en su propia línea. Si el modelo
 * escribe "Aquí tienes: La historia..." en una sola línea, no se toca: sería
 * fácil borrar por error una frase legítima que contiene dos puntos.
 */
function quitarIntroduccion(texto: string): string {
  const lineas = texto.trim().split(/\r?\n/)
  const primeraLinea = lineas[0]?.trim() ?? ""

  if (lineas.length > 1 && primeraLinea.endsWith(":")) {
    return lineas.slice(1).join("\n")
  }
  return texto
}

/**
 * Quita las comillas que envuelven el párrafo completo, pero solo si son las
 * ÚNICAS comillas del texto. Si hay más, probablemente son citas legítimas
 * ("dijo que ... " y luego "...") y no deben tocarse.
 */
function quitarComillasEnvolventes(texto: string): string {
  const cantidadComillas = texto.match(/"/g)?.length ?? 0

  if (cantidadComillas === 2 && texto.startsWith('"') && texto.endsWith('"')) {
    return texto.slice(1, -1).trim()
  }
  return texto
}
