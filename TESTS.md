# Guía de tests

Este documento explica la estrategia de pruebas del proyecto, cómo ejecutarlas, qué se cubre actualmente y cómo añadir nuevos tests.

---

## Stack de testing

| Herramienta | Rol |
|---|---|
| [**Vitest**](https://vitest.dev) | Runner de tests, compatible con la API de Jest y con soporte nativo de TypeScript y ESM |
| [**jsdom**](https://github.com/jsdom/jsdom) | Implementación de DOM en Node, necesaria para pruebas que toquen APIs de navegador |
| [**@testing-library/react**](https://testing-library.com/react) | Utilidades para testear componentes React (disponible, aún sin tests de UI) |
| [**@testing-library/jest-dom**](https://github.com/testing-library/jest-dom) | Matchers adicionales para aserciones sobre el DOM |

La configuración vive en [`vitest.config.ts`](vitest.config.ts):

- `environment: "jsdom"` — simula el entorno de navegador
- `globals: true` — expone `describe`, `it`, `expect`, etc. sin imports (aunque los tests actuales los importan explícitamente para mayor claridad)
- alias `@` apuntando a la raíz del proyecto

---

## Cómo ejecutar los tests

```bash
# Una sola ejecución (ideal para CI o validación puntual)
npm test

# Modo watch: re-ejecuta automáticamente al guardar
npm run test:watch
```

Vitest imprime un resumen con los tests que pasan, fallan u omiten. En modo watch puedes filtrar por nombre de archivo o de test directamente desde la terminal interactiva.

### Ejecutar un archivo concreto

```bash
npx vitest run lib/calculos.test.ts
```

### Ejecutar un único test por nombre

```bash
npx vitest run -t "calcula 100% cuando no hay errores"
```

---

## Qué se prueba hoy

Los tests viven junto al código que cubren, con sufijo `.test.ts` (o `.test.tsx` si renderizan componentes):

```
lib/
  calculos.ts         ← código
  calculos.test.ts    ← test
  normalizar.ts
  normalizar.test.ts
  prompts.ts
  prompts.test.ts
  rate-limit.ts
  rate-limit.test.ts
componentes/
  MotorTipeo.tsx
  MotorTipeo.test.tsx
  SelectorTematica.tsx
  SelectorTematica.test.tsx
app/api/texto-generado/
  route.ts
  route.test.ts
app/api/reto/hoy/
  route.ts
  route.test.ts
app/auth/callback/
  route.ts
  route.test.ts
lib/
  reto.ts
  reto.test.ts
  api.ts
  api.test.ts
lib/supabase/
  sesion.ts
  sesion.test.ts
componentes/
  RetoDelDia.tsx
  RetoDelDia.test.tsx
lib/
  motor.ts            ← reglas del motor (compartidas cliente/servidor)
  motor.test.ts
  verificacion.ts
  verificacion.test.ts
  ranking.ts
  ranking.test.ts
  intentos.ts
  intentos.test.ts
  pruebas/almacenes.ts  ← ayudas para tests (almacén falso, escribir un texto)
  fantasma.ts
  fantasma.test.ts
app/api/reto/intento/
  route.test.ts
  resultado/route.test.ts
app/api/reto/fantasmas/
  route.test.ts
```

### Intento oficial y ranking (reto diario)

- **`lib/motor.test.ts`** — las reglas del motor como funciones puras: carácter correcto/incorrecto, borrar letra y palabra, no-ops (devuelven el mismo objeto), métricas; y **reproducir el registro de pulsaciones da exactamente el mismo estado** que jugarlo.
- **`lib/verificacion.test.ts`** — un registro honesto se acepta y el tiempo es el del servidor; se rechazan: tiempo vencido, pulsaciones desordenadas, registro más largo que el tiempo real, texto incompleto y velocidad imposible (texto "pegado").
- **`lib/ranking.test.ts`** — orden por wpm, luego precisión, luego quién terminó primero; precisión mínima de 80 % y marca de tu fila.
- **`lib/intentos.test.ts`** — con un almacén falso: comenzar no reinicia el reloj, un intento viejo queda "vencido", finalizar guarda completado o rechazado, un segundo envío no reemplaza al primero y el resultado trae tu puesto.
- **`app/api/reto/intento/route.test.ts`** — sin sesión 401 sin tocar la base de datos; comenzar guarda la hora del servidor y entrega el texto; un segundo POST no reinicia el reloj (reloj falso con `vi.setSystemTime`).
- **`app/api/reto/intento/resultado/route.test.ts`** — el resultado se calcula con el tiempo del servidor; cifras inventadas en el cuerpo se ignoran; registro incompleto → rechazado; cuerpos inválidos (no JSON, vacío, tiempo negativo, "tecla" de varias letras, fecha mal escrita) → 400 sin tocar el intento.
- **`lib/fantasma.test.ts`** — el recorrido de un fantasma cuenta el tiempo desde su primera tecla, sigue las reglas del motor (borrados incluidos) calcula sus cifras (wpm, bruto, precisión) desde su primera tecla, igual que tu práctica, y la búsqueda de su posición funciona antes, entre y después de sus pulsaciones.
- **`lib/intentos.test.ts` (`obtenerFantasmas`)** — sin empezar o con el intento en curso no hay fantasmas; con el intento vencido sí; el líder respeta la precisión mínima del ranking; tu fantasma existe aunque no hayas entrado al ranking.
- **`app/api/reto/fantasmas/route.test.ts`** — 401 sin sesión; 403 (`INTENTO_PENDIENTE`) sin haber jugado, sin revelar el texto; entrega tu fantasma y el del #1, y no repite el fantasma si el #1 eres tú.
- **`componentes/RetoDelDia.test.tsx`** — aviso con las reglas sin mostrar el texto; el texto se pide recién al terminar la cuenta regresiva 3-2-1; al terminar se envía el registro (no un resultado) y se muestra el puesto; intento completado → resultado y práctica que no cuenta; si falla el envío, "reenviar" manda el mismo registro; en la práctica ofrece los fantasmas (el #1 elegido por defecto) y si no cargan deja practicar igual.

### `lib/reto.test.ts`

- **`calcularFechaReto`** — fecha del reto en hora de Chile: antes y después de medianoche, y con horario de invierno (UTC-4).
- **`calcularNumeroReto`** y **`calcularTematicaReto`** — numeración desde el día de inicio (cruzando mes y año) y rotación de temáticas.
- **`formatearFechaReto`** — fecha legible en español sin correrse de día.
- **`obtenerRetoDelDia`** — con un almacén falso en memoria (inyección de dependencias, sin Supabase): reto existente sin llamar a la IA, reto nuevo generado y guardado, **carrera** entre dos visitas (gana el texto que guardó la base de datos) y fallo de la IA sin guardar nada.

### `app/api/reto/hoy/route.test.ts`

Con la sesión, el almacén y la IA reemplazados por `vi.mock`: sin sesión responde 401 (`SIN_SESION`) sin tocar la base de datos ni la IA; antes de empezar el intento devuelve los datos públicos **pero no el texto**; con el intento en curso (recargó la página) sí lo devuelve, con el tiempo transcurrido; si falla la IA o la base de datos responde 503 **sin el detalle interno** (ni "Groq" ni "Invalid API key" en el mensaje), con una referencia que coincide con la que quedó en el log.

### Manejo de errores

- **`lib/api.test.ts`** — con `fetch` reemplazado (`vi.stubGlobal`): un error de nuestra API llega como `ErrorAPI` con mensaje, código y referencia; una respuesta HTML (ej: 504 de la plataforma) da un mensaje genérico en vez de "Unexpected token"; sin conexión avisa "no hay conexión"; `aErrorAPI` convierte cualquier otro error en el mensaje genérico.
- **`lib/supabase/sesion.test.ts`** — `obtenerUsuarioSesion` con Supabase falso: devuelve el usuario de GitHub, `null` sin sesión, `null` si Supabase no responde (la página no se rompe) y **vuelve a lanzar** los errores internos de Next.js (`unstable_rethrow`).
- **`componentes/RetoDelDia.test.tsx`** — al cargar: con la sesión vencida ofrece "entrar con GitHub" en vez de "reintentar"; con un error del servidor muestra la referencia y el botón reintentar vuelve a pedir el reto.
- **`componentes/SelectorTematica.test.tsx`** — además de la accesibilidad: el error muestra mensaje y referencia, y un error inesperado del cliente muestra el mensaje genérico, no el técnico.
- **`app/api/texto-generado/route.test.ts`** — los 400 traen el código `DATOS_INVALIDOS` y el 503 no revela el proveedor ni el código HTTP original.

### `app/auth/callback/route.test.ts`

Callback del login: código válido → redirige a `/reto`; código inválido o usuario que cancela en GitHub → `/reto?error=login`; detrás de un proxy usa el host y el protocolo de `x-forwarded-*` (sin forzar `https` en local).

### `lib/calculos.test.ts`

Funciones puras de cálculo:

- **`calcularWpm`** — palabras por minuto a partir de caracteres y tiempo. Cubre caso estándar, tiempos distintos, tiempo cero/negativo, caracteres en cero y redondeo al entero.
- **`calcularPrecision`** — porcentaje de precisión. Cubre 100%, con errores, 0%, sin pulsaciones y redondeo a un decimal.
- **`calcularInicioPalabra`** — destino del cursor con Ctrl+Backspace. Cubre palabra a medio escribir, salto del espacio anterior, final del texto, cursor al inicio y espacios múltiples.

### `lib/normalizar.test.ts`

- **`normalizarTexto`** — limpieza del texto generado por la IA. Cubre comillas tipográficas, rayas, `…`, tildes separadas (Unicode NFC), saltos de línea y espacios especiales, caracteres invisibles, restos de markdown, frases de introducción, comillas que envuelven el párrafo, y que los caracteres del español (`¿ ¡ ñ ü`) se conserven.

### `componentes/MotorTipeo.test.tsx`

Test de componente con `@testing-library/react`: renderiza el motor en jsdom y simula teclas con `fireEvent`. Cubre Backspace, Ctrl/Option+Backspace, Backspace durante una composición (tilde pendiente) y el panel de resultados (WPM neto, WPM bruto y precisión con errores corregidos). `ContadorAnimado` se reemplaza con `vi.mock` para leer los números finales sin esperar la animación. El test del fantasma usa un reloj falso (`requestAnimationFrame`, `performance`, `Date` y `setInterval`): el fantasma espera tu primera tecla, avanza a su ritmo, se detiene cuando terminas y la tabla compara wpm, bruto, precisión y tiempo con la diferencia de cada uno, y dice por cuánto le ganaste.

También cubre accesibilidad: el input describe el texto completo (`aria-describedby`), la versión letra por letra está oculta con `aria-hidden`, los resultados se anuncian en una región viva (`role="status"`) y Shift+Tab no reinicia la partida.

### `componentes/SelectorTematica.test.tsx`

Accesibilidad del selector, con `generarTextoAPI` reemplazado por `vi.mock`: grupo de botones con nombre, `aria-pressed` en la temática activa, anuncios de "generando..." y "listo", y errores con `role="alert"`.

### `app/api/texto-generado/route.test.ts`

Route Handler en entorno `node` (comentario `// @vitest-environment node` al inicio), con `generarTexto` reemplazado por `vi.mock`. Cubre temática válida (200), temática fuera de la lista sin llamar a la IA (400, prevención de prompt injection), body sin temática, body que no es JSON y fallo de la IA (503).

### `lib/prompts.test.ts`

- **`construirPrompt`** — generación del prompt enviado al modelo. Verifica que incluya la temática, los valores por defecto (50-80 palabras, español) y que respete personalizaciones de longitud e idioma.

### `lib/rate-limit.test.ts`

- **`verificarRateLimit`** — limitador en memoria con dos ventanas (por minuto y por día). Cubre primera petición, límite por minuto, bloqueo tras el máximo, aislamiento entre IPs y bloqueo por cuota diaria.

---

## Patrones usados (y por qué)

### Reset de módulos para estado global

`rate-limit.ts` mantiene un `Map` a nivel de módulo. Si todos los tests compartieran el mismo módulo, los contadores se filtrarían entre pruebas y los resultados dependerían del orden de ejecución.

```ts
let verificarRateLimit: typeof import("./rate-limit").verificarRateLimit

beforeEach(async () => {
  vi.resetModules()
  const mod = await import("./rate-limit")
  verificarRateLimit = mod.verificarRateLimit
})
```

`vi.resetModules()` fuerza a Vitest a re-importar el módulo en cada test, empezando con un `Map` vacío.

### Mock de `Date.now` para avanzar el tiempo

Para probar el límite diario sin chocar con el límite por minuto, se avanza artificialmente el reloj:

```ts
vi.spyOn(Date, "now").mockReturnValue(Date.now() + i * 61_000)
```

Esto evita usar `sleep` o tiempos reales en los tests (lentos y frágiles).

### Tests de funciones puras

`calculos.ts` y `prompts.ts` son funciones puras sin dependencias: los tests simplemente llaman a la función y comparan la salida con `expect(...).toBe(...)`. Es el patrón más sencillo y el más valioso — mantener la lógica de negocio en funciones puras facilita enormemente el testing.

---

## Cómo añadir un nuevo test

1. Crea el archivo junto al módulo que pruebas, con sufijo `.test.ts`:
   ```
   lib/mi-modulo.ts
   lib/mi-modulo.test.ts
   ```
2. Estructura mínima:
   ```ts
   import { describe, it, expect } from "vitest"
   import { miFuncion } from "./mi-modulo"

   describe("miFuncion", () => {
     it("hace lo que debe en el caso feliz", () => {
       expect(miFuncion("entrada")).toBe("salida esperada")
     })
   })
   ```
3. Ejecuta `npm test` para verificar que pasa.

### Recomendaciones

- **Cubre los casos borde**: cero, negativos, strings vacíos, entradas inválidas.
- **Un concepto por `it`**: si el nombre del test necesita un "y", probablemente son dos tests.
- **Evita depender del orden**: cada test debe poder ejecutarse aislado. Si compartes estado, límpialo en `beforeEach`.
- **Mockea el tiempo y la aleatoriedad**, no los uses reales.
- **Para componentes React**, usa `@testing-library/react`:
   ```ts
   import { render, screen } from "@testing-library/react"
   import "@testing-library/jest-dom/vitest"
   ```

