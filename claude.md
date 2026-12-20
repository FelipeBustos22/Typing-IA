# Contexto del Proyecto: typing-fb-ia

Este archivo es el documento de contexto persistente del proyecto. Cualquier agente IA que trabaje aquí debe leerlo antes de generar código, sugerencias o explicaciones. Su propósito es garantizar coherencia arquitectónica y comunicación adaptada al nivel del desarrollador.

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

## 2. Stack Tecnológico

| Tecnología | Versión / Variante | Rol en el proyecto |
|---|---|---|
| **Next.js** | App Router | Framework principal. Maneja routing, Server Components y Route Handlers. |
| **React** | 19 | Librería de UI. Se usa dentro de Next.js, no de forma independiente. |
| **TypeScript** | Estricto | Tipado estático en todo el proyecto. |
| **Tailwind CSS** | v4 | Estilos utilitarios. Diseño oscuro, minimalista, alto contraste (inspirado en Monkeytype). |
| **Ollama** | API REST local en `localhost:11434` | Proveedor de IA para desarrollo local. Sin internet ni cuotas. |
| **Groq** | API REST en la nube | Proveedor de IA para producción. Se activa cuando `GROQ_API_KEY` está definida. |
| **Supabase** | PostgreSQL + Auth (proyecto `typing-ia`) | Base de datos del reto diario y login con GitHub. Librerías `@supabase/supabase-js` y `@supabase/ssr`. Esquema versionado en `supabase/migrations/`. |

**Nota sobre los proveedores de IA:** Ninguno es una librería npm. Son servidores externos con los que nos comunicamos mediante `fetch` estándar desde los Route Handlers. Ollama corre en el `localhost` del servidor; Groq corre en la nube de Groq.

---

## 3. Estructura de Carpetas y Responsabilidades

```
typing-fb-ia/
│
├── app/                          # Núcleo de Next.js App Router
│   ├── layout.tsx                # Layout raíz. Server Component. Define estructura HTML global, fuentes y metadatos.
│   ├── page.tsx                  # Página principal (/). Server Component. Solo estructura y composición de componentes.
│   ├── globals.css               # Estilos globales. Variables CSS y reset base de Tailwind.
│   ├── error.tsx                 # Error boundary de las páginas: mensaje genérico + referencia (digest), nunca el error crudo.
│   ├── global-error.tsx          # Error boundary del layout raíz (errores de la Navbar). Dibuja su propio <html>.
│   ├── reto/page.tsx             # Página /reto. Server Component: número/temática del día y estado de sesión.
│   ├── auth/
│   │   ├── acciones.ts           # Server Actions: iniciarSesionConGithub y cerrarSesion.
│   │   └── callback/route.ts     # Recibe el código de GitHub y crea la sesión (cookies).
│   └── api/
│       ├── texto-generado/
│       │   └── route.ts          # Route Handler del modo práctica: recibe la temática, llama a la IA y devuelve el texto.
│       └── reto/hoy/
│           └── route.ts          # Route Handler del reto diario: requiere sesión; genera el texto la primera vez del día.
│
├── componentes/                  # Componentes React reutilizables
│   │                             # Los componentes del motor de tipado viven aquí como Client Components.
│   │                             # Los componentes de layout estructural pueden ser Server Components.
│   ├── Navbar.tsx                # Server Component: secciones a la izquierda, cuenta (avatar/salir) a la derecha.
│   └── EnlaceNav.tsx             # Client Component mínimo: marca la sección actual con usePathname + aria-current.
│
├── hooks/                        # Hooks propios (lógica reutilizable con estado de React)
│   ├── useMotorTipeo.ts          # Lógica del motor: estados, input, Backspace, métricas.
│   └── useEsTactil.ts            # Detecta dispositivos táctiles con useSyncExternalStore.
│
├── lib/
│   ├── ollama.ts                 # Lógica de IA: detecta el proveedor (Ollama vs Groq) y ejecuta la petición.
│   │                             # Solo se importa desde Route Handlers (server-side), nunca desde componentes cliente.
│   ├── rate-limit.ts             # Rate limiter en memoria. Dos ventanas: 5 req/min y 30 req/día por IP.
│   │                             # Solo activo en producción (NODE_ENV === "production").
│   ├── normalizar.ts             # normalizarTexto: convierte la respuesta de la IA en texto tecleable
│   │                             # (comillas, rayas, saltos de línea, introducciones). Se aplica en el servidor.
│   ├── calculos.ts               # Funciones puras: calcularWpm, calcularPrecision y calcularInicioPalabra.
│   ├── errores.ts                # SOLO servidor: responderError (formato común) y registrarError (log + referencia).
│   ├── api.ts                    # Cliente: fetch tipado; todo error se convierte en ErrorAPI (mensaje mostrable + código).
│   ├── reto.ts                   # Reto diario: fecha/número/temática del día (puras) y obtenerRetoDelDia.
│   └── supabase/
│       ├── sesion.ts             # Cliente con la sesión del usuario (login, getClaims). Clave publicable.
│       ├── admin.ts              # Cliente con la clave secreta para leer/escribir datos. SOLO servidor.
│       ├── retos.ts              # Implementa el almacén de retos sobre la tabla public.retos.
│       └── proxy.ts              # actualizarSesion: renueva el token de sesión en cada petición.
│
├── supabase/                     # Configuración de la CLI de Supabase (config.jsonc) y migraciones SQL.
│   └── migrations/               # Esquema de la base de datos como código. Se aplica con `supabase db push --remote`.
├── proxy.ts                      # Proxy de Next.js 16 (antes middleware.ts): llama a actualizarSesion.
│
├── types/
│   ├── index.ts                  # Interfaces TypeScript compartidas en todo el proyecto.
│   │                             # Convención: prefijo `I` para interfaces (ej: ITypingState, IGeneratedText).
│   └── supabase.ts               # Tipos GENERADOS desde el esquema: `supabase gen types typescript --remote --schema public`.
│
├── public/                       # Archivos estáticos servidos directamente (imágenes, iconos, fuentes locales).
│
├── .env.example                  # Plantilla de variables de entorno. SÍ se comitea. Sin valores reales.
├── next.config.ts                # Configuración de Next.js.
├── tsconfig.json                 # Configuración de TypeScript.
├── postcss.config.mjs            # Configuración de PostCSS (requerido por Tailwind).
├── eslint.config.mjs             # Reglas de linting.
└── claude.md                     # Este archivo. Contexto persistente del proyecto para agentes IA.
```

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

Estas convenciones deben respetarse en todo el código generado.

| Elemento | Convención | Ejemplo |
|---|---|---|
| Nombre de componentes React | PascalCase | `TypingBox`, `ThemeSelector` |
| Nombre de archivos de componentes | PascalCase | `TypingBox.tsx`, `ThemeSelector.tsx` |
| Funciones utilitarias | camelCase | `calcularWpm`, `normalizarTexto` |
| Interfaces TypeScript | Prefijo `I` + PascalCase | `ITypingState`, `IGeneratedText` |
| Directiva Client Component | Primera línea del archivo, antes de los imports | `"use client"` en línea 1 |
| Idioma del código | Español para nombres de dominio, inglés para términos técnicos estándar | `calcularPrecision`, `handleKeyDown` |

### Ejemplo de estructura de un Client Component correcto

```tsx
"use client"

import { useState, useRef } from "react"
import type { ITypingState } from "@/types"

interface IMotorTipeoProps {
  textoObjetivo: string
}

export default function MotorTipeo({ textoObjetivo }: IMotorTipeoProps) {
  // ...
}
```

---

## 7. Fases de Desarrollo

El proyecto se construye en fases secuenciales. **No se debe anticipar lógica de fases posteriores** mientras la fase actual no esté completa y validada.

### Fase 1 — Infraestructura ✓ Completada

- [x] Route Handler funcional en `app/api/texto-generado/route.ts`.
- [x] Función auxiliar en `lib/ollama.ts` con soporte dual Ollama/Groq.
- [x] Rate limiter en `lib/rate-limit.ts` (solo producción).
- [x] Layout base con Tailwind (fondo oscuro, tipografía monoespaciada).
- [x] Esqueleto de UI: selector de temática + área de texto generado.
- [x] Tipos base definidos en `types/index.ts`.

### Fase 2 — Motor de Tipado ✓ Completada

- [x] Captura de eventos de teclado (`onKeyDown`) en `MotorTipeo.tsx`.
- [x] Validación carácter a carácter contra el texto objetivo.
- [x] Feedback visual en tiempo real: correcto (blanco), error (rojo), cursor (ámbar).
- [x] Cálculo de WPM en tiempo real (`lib/calculos.ts`).
- [x] Cálculo de precisión.
- [x] Detección de fin de texto con transición de estado `jugando → terminado`.

### Fase 3 — Refinamiento ✓ Completada

- [x] Pantalla de resultados finales (WPM, precisión, tiempo).
- [x] Animaciones de entrada a la página (staggered reveal, CSS puro).
- [x] Manejo de errores: Ollama/Groq no disponible.
- [x] Opción de reintentar con nuevo texto de la misma temática.
- [x] Pulido visual: textura de grano, sombras, responsivo.
- [x] Corrección con Backspace y Ctrl/Option+Backspace (los errores corregidos siguen contando en la precisión).
- [x] Normalización del texto generado (`lib/normalizar.ts`).
- [x] WPM neto (solo caracteres correctos) y WPM bruto; precisión sobre pulsaciones totales.
- [x] Seguridad: la API solo acepta las temáticas de `lib/config.ts` (evita prompt injection).
- [x] Accesibilidad básica: texto legible por lectores de pantalla, regiones vivas (carga, resultados),
      `role="alert"` en errores, `aria-pressed` en temáticas, foco visible, Shift+Tab libre al terminar
      y animaciones desactivadas con `prefers-reduced-motion`.

### Fase 4 — Reto diario (en curso)

Un texto generado por IA por día (medianoche de Chile, `America/Santiago`), el mismo para todos.
El ranking oficial requiere cuenta de GitHub. No se comparte el resultado hacia fuera (decisión del dueño del proyecto).

**Etapa 1 — Base de datos, login y texto del día**
- [x] Proyecto Supabase `typing-ia` (us-east-1) con migración `perfiles` + `retos` (RLS sin políticas).
- [x] Texto del día generado en la primera petición del día y guardado; la fecha es clave primaria.
- [x] Página `/reto` y endpoint `GET /api/reto/hoy` (el texto solo con sesión).
- [x] Login con GitHub probado de punta a punta (perfil y reto #2 guardados correctamente).
- [x] Manejo de errores (regla 4.6): mensajes sin detalles técnicos, referencia + log, tiempo máximo para la IA y la app sigue funcionando si Supabase cae.
- [x] Barra de navegación en dos grupos (secciones | cuenta) con la sección actual marcada.

**Etapa 2 — Intento oficial y ranking verificado**
- [ ] Un intento oficial por usuario y día (`UNIQUE(usuario, reto)`), el texto se revela al iniciarlo (hora de inicio en el servidor).
- [ ] Registro de pulsaciones; el servidor recalcula WPM/precisión y rechaza intentos imposibles.
- [ ] Ranking del día y pantalla de resultados con el puesto.

**Etapa 3 — Fantasmas:** reproducir el intento del #1 (o el propio) como cursor fantasma.

**Etapa 4 — Retos anteriores:** jugables sin cuenta, contra sus fantasmas, sin entrar al ranking.

**Pendiente al desplegar:** URL de producción en `additional_redirect_urls` (supabase/config.jsonc) y en la OAuth App; cron diario para que Supabase no pause el proyecto por inactividad.

---

## 8. Lo que Este Agente NO Debe Hacer

- **No generar código sin explicar las decisiones técnicas relevantes** para un principiante en React. El código sin contexto no enseña.
- **No usar librerías externas** sin justificar explícitamente por qué son necesarias y por qué no se puede resolver con las herramientas ya disponibles en el stack.
- **No saltarse fases ni anticipar lógica de fases posteriores.** Si se está en Fase 1, no se implementa lógica de captura de teclado de Fase 2.
- **No asumir que el desarrollador conoce terminología de React** sin definirla. Términos como "hook", "re-render", "hidratación" o "efecto secundario" deben explicarse cuando se usan por primera vez en un contexto.
- **No proponer refactorizaciones** de código que funciona correctamente si no están alineadas con la fase actual de desarrollo.
- **No generar código incompleto** que requiera que el desarrollador "complete el resto" sin guía clara de cómo hacerlo.
