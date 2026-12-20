# Contexto del Proyecto: typing-fb-ia

Este archivo es el documento de contexto persistente del proyecto. Cualquier agente IA que trabaje aquí debe leerlo antes de generar código, sugerencias o explicaciones. Su propósito es garantizar coherencia arquitectónica y comunicación adaptada al nivel del desarrollador.

---

## Comandos

- `npm test` — corre todos los tests una vez (Vitest).
- `npx vitest run lib/calculos.test.ts` — corre un solo archivo de tests.
- `npm run lint` — ESLint.

---

## 1. Visión del Proyecto

Aplicación web de mecanografía al estilo **Monkeytype**, donde los textos para practicar no son estáticos sino generados dinámicamente por un **modelo de IA** (local en desarrollo, en la nube en producción).

El flujo principal es:
1. El usuario elige una **temática** (ej: programación, historia, ciencia).
2. La aplicación solicita al modelo de IA que genere un texto corto sobre esa temática.
3. El texto generado aparece en pantalla y el usuario lo mecanografía.
4. La aplicación mide velocidad (WPM) y precisión en tiempo real.

### Proveedores de IA (dual provider)

El proyecto detecta automáticamente qué proveedor usar según el entorno:

- **Desarrollo local** — Si `GROQ_API_KEY` no está definida: usa **Ollama** (`localhost:11434`). Sin internet, sin cuotas, sin coste.
- **Producción** — Si `GROQ_API_KEY` está definida: usa **Groq** (API en la nube). El rate limiter (5 req/min, 30 req/día por IP) se activa automáticamente solo en producción (`NODE_ENV === "production"`).

La lógica de decisión vive únicamente en `lib/ollama.ts`. El Route Handler y los componentes no saben qué proveedor se usó.

---

## 4. Decisiones Arquitectónicas No Negociables

Estas decisiones están tomadas y no deben cuestionarse ni revertirse sin una razón de peso explícita.

### 4.1 La IA solo se llama desde el servidor

**Regla:** Todo acceso a Ollama o Groq ocurre **exclusivamente desde Route Handlers** ubicados en `app/api/`. Jamás desde un componente cliente.

**Por qué:** Los Route Handlers se ejecutan en el servidor de Node.js. Desde el servidor podemos llamar a `localhost:11434` (Ollama) sin problema, y podemos leer variables de entorno como `GROQ_API_KEY` de forma segura. Si intentáramos hacerlo desde el navegador del usuario, fallaría por dos razones: el `localhost` del navegador no es el mismo que el del servidor, y las variables de entorno del servidor no están disponibles en el cliente (lo que expondría la API key).

### 4.2 Separación Server Components / Client Components

**Regla:**
- Los componentes del **motor de mecanografía** (captura de teclado, validación, contadores) son **Client Components** (`"use client"`).
- El **layout estructural** (cabecera, estructura de página, composición) son **Server Components** (sin directiva, comportamiento por defecto en App Router).

**Por qué:** Los Client Components son los únicos que pueden usar eventos del navegador (`onKeyDown`, `onClick`) y hooks como `useState` o `useRef`. Los Server Components se renderizan solo en el servidor y son más eficientes para contenido estático o estructural.

### 4.3 `useRef` vs `useState`

**Regla:** Usar `useRef` para valores mutables que **no necesitan provocar un re-renderizado** (ej: el timestamp de inicio, el índice actual del cursor). Usar `useState` únicamente para valores cuyo cambio **debe actualizar la UI visualmente**.

**Por qué:** Cada llamada a un setter de `useState` provoca que React re-renderice el componente. Si usamos `useState` para todo, el componente se re-renderiza con cada pulsación de teclado, lo que puede generar problemas de rendimiento. `useRef` permite mutar un valor sin disparar ese ciclo.

### 4.4 Sin React Compiler

**Regla:** No habilitar ni usar React Compiler (característica experimental de React 19).

**Por qué:** Introduce complejidad y comportamientos que aún no son estables. El proyecto prioriza claridad y control explícito sobre optimizaciones automáticas.

### 4.5 La base de datos solo se usa desde el servidor

**Regla:** Las tablas tienen RLS activado **sin políticas** y sin permisos para los roles públicos (`anon`, `authenticated`). Todo acceso a datos pasa por código de servidor con la clave secreta (`lib/supabase/admin.ts`). La identidad del usuario se comprueba siempre con `getClaims()` (`obtenerUsuarioSesion`), nunca con `getSession()`.

**Por qué:** Es la misma idea que la regla 4.1: el navegador no es de confianza. Con RLS cerrado, aunque alguien use la clave publicable directamente contra la API de Supabase, no puede leer el texto del reto ni escribir resultados. Las reglas (quién puede hacer qué) viven en nuestros Route Handlers, donde se pueden testear. `getSession()` lee la cookie sin verificarla; `getClaims()` verifica la firma del token.

### 4.6 Errores: mensaje para el usuario, detalle para el servidor

**Regla:**
- Toda respuesta de error de la API usa `responderError(codigo)` de `lib/errores.ts`: `{ error, codigo, referencia? }` (`IRespuestaError`). El mensaje es fijo, en lenguaje simple y sin detalles técnicos.
- Todo error inesperado se registra con `registrarError(contexto, error)`, que escribe el detalle en el log del servidor y devuelve una referencia corta que se muestra al usuario.
- En el cliente, todo error pasa por `ErrorAPI`/`aErrorAPI` (`lib/api.ts`): la UI muestra `error.message` y decide la acción según `error.codigo` (ej: `SIN_SESION` → botón de entrar).
- Si Supabase no responde, la sesión se trata como "sin sesión" (`obtenerUsuarioSesion`, `proxy.ts`): el modo práctica nunca depende de Supabase.
- `redirect()` y los errores internos de Next.js no se atrapan: dentro de un `catch`, llamar primero a `unstable_rethrow(error)`.

**Por qué:** Un mensaje como "Invalid API key" no le sirve al usuario y le da pistas a un atacante sobre cómo está armado el sistema. La referencia une lo que ve el usuario con el log, sin exponer nada.

---

## 5. Perfil del Desarrollador (si soy yo jeje)

Este perfil determina **cómo debe comunicarse este agente**. Es la sección más importante para calibrar las respuestas.

- **Formación:** Ingeniero Informático recién egresado.
- **Experiencia previa:** Nivel medio-básico en Angular y Astro. Comprende bien la separación de responsabilidades, el tipado y la lógica de aplicación.
- **React y Next.js:** Principiante absoluto. No tiene experiencia previa práctica con el ecosistema React.

### Regla crítica de comunicación

Cuando se use cualquiera de los siguientes elementos, **siempre** debe incluirse una explicación del **por qué** de la decisión técnica, no solo mostrar el código:

- Hooks de React: `useState`, `useEffect`, `useRef`, `useCallback`, `useMemo`
- Conceptos del ciclo de vida del componente (montado, desmontado, re-renderizado)
- Diferencias entre Server Components y Client Components
- Conceptos de App Router (layouts, loading states, error boundaries)

**No asumir que el desarrollador conoce la terminología de React.** Si se usa un término específico del ecosistema (ej: "hidratación", "suspense", "reconciliación"), debe definirse brevemente en el mismo contexto.

---

## 6. Convenciones de Código del Proyecto

Idioma del código: español para nombres de dominio, inglés para términos técnicos estándar (ej: `calcularPrecision`, `handleKeyDown`).
