# typingAI_

Aplicación web de mecanografía donde los textos de práctica son generados en tiempo real por un modelo de inteligencia artificial.

El usuario elige una temática, la IA genera un párrafo original sobre ese tema, y la aplicación mide velocidad (WPM) y precisión mientras lo mecanografía.

![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?logo=tailwind-css)

---

## Proveedores de IA

El proyecto soporta dos proveedores que se seleccionan automáticamente según el entorno:

| Entorno | Proveedor | Requisito |
|---|---|---|
| **Local** (`npm run dev`) | [Ollama](https://ollama.com) — modelo local, sin internet | Ollama instalado en tu máquina |
| **Producción** (Vercel, etc.) | [Groq](https://groq.com) — API en la nube | Variable `GROQ_API_KEY` configurada |

La lógica es simple: si la variable `GROQ_API_KEY` existe en el entorno, se usa Groq. Si no existe, se usa Ollama local. No hay que cambiar ningún archivo.

---

## Requisitos previos (desarrollo local)

- **Node.js** 18.17 o superior
- **Ollama** instalado y corriendo — [ollama.com](https://ollama.com)
- Un modelo descargado en Ollama (por defecto `phi4-mini:3.8b`)

```bash
# Descargar el modelo en Ollama
ollama pull phi4-mini:3.8b
```

---

## Instalación

```bash
# Clonar el repositorio
git clone https://github.com/tu-usuario/typing-fb-ia.git
cd typing-fb-ia

# Instalar dependencias
npm install

# Crear el archivo de variables de entorno
# (este archivo nunca se sube al repositorio)
cp .env.example .env.local
```

El `.env.local` por defecto apunta a Ollama local. No necesitas modificar nada para empezar:

```env
# Ollama (desarrollo local)
OLLAMA_URL=http://127.0.0.1:11434/api/chat
OLLAMA_MODELO=phi4-mini:3.8b

# Groq (opcional — solo para producción)
# GROQ_API_KEY=
```

---

## Ejecución

```bash
# 1. Iniciar Ollama (en una terminal)
ollama serve

# 2. Iniciar la aplicación (en otra terminal)
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000) en tu navegador.

---

## Despliegue en producción

1. Despliega el repositorio en [Vercel](https://vercel.com) (o cualquier plataforma Node.js). Con el repositorio conectado, cada push a `master` se despliega solo.
2. En *Settings → Environment Variables* (entorno *Production*), añade:

   | Variable | Para qué |
   |---|---|
   | `GROQ_API_KEY` | Generar los textos con Groq (si existe, la app usa Groq en vez de Ollama) |
   | `NEXT_PUBLIC_SUPABASE_URL` | Reto diario: dirección del proyecto de Supabase |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Reto diario: login con GitHub |
   | `SUPABASE_SECRET_KEY` | Reto diario: leer y guardar retos e intentos (márcala como *Sensitive*) |

   No hacen falta en Vercel: `OLLAMA_*`, `SUPABASE_DB_PASSWORD` ni `SUPABASE_AUTH_EXTERNAL_GITHUB_*` (solo los usa la CLI de Supabase en tu máquina). El archivo `.env.local` nunca se sube.
3. Agrega la URL de producción en `supabase/config.jsonc` (`site_url` y `additional_redirect_urls`) y envíala con `supabase config diff` y `supabase config push`. Sin esto, el login con GitHub te devuelve a `localhost`.
4. Si cambias una variable después de desplegar, vuelve a desplegar (*Deployments → Redeploy*): Vercel las lee al construir la app.

> El rate limiting (5 req/min, 30 req/día por IP) se activa automáticamente en producción para proteger la cuota de la API. En desarrollo local no aplica.

---

## Reto diario (Supabase + login con GitHub)

La página `/reto` ofrece un texto por día, el mismo para todos, generado por la IA la primera vez que alguien lo pide. Para jugarlo hay que entrar con GitHub. El modo práctica (`/`) funciona sin nada de esto.

Cada jugador tiene **un intento oficial por día**: el texto se revela tras una cuenta regresiva y desde ese momento el servidor mide el tiempo. Al terminar, el navegador envía el registro de pulsaciones y el servidor lo reproduce para calcular el resultado (ver [SEGURIDAD.md](./SEGURIDAD.md)). El ranking del día es público; después se puede repetir el texto como práctica, sin que cuente, corriendo contra un **fantasma**: tu propio intento oficial o el del #1 del día, reproducido al ritmo en que se escribió.

Configuración (una sola vez), con la [CLI de Supabase](https://supabase.com/docs/guides/cli) instalada:

```bash
# 1. Iniciar sesión en la CLI y vincular el repo a tu proyecto de Supabase
supabase login
supabase link --project-ref <ref-de-tu-proyecto>

# 2. Crear las tablas (aplica supabase/migrations/ a la base de datos remota)
supabase db push --remote
```

3. Copia en `.env.local` las variables de la sección *Supabase* de `.env.example`. La URL y las claves están en `supabase projects api-keys --remote=<ref>` o en el panel del proyecto.
4. Crea una **OAuth App** en GitHub (*Settings → Developer settings → OAuth Apps*):
   - *Homepage URL*: `http://localhost:3000`
   - *Authorization callback URL*: `https://<ref-de-tu-proyecto>.supabase.co/auth/v1/callback`
5. Pega su *Client ID* y *Client Secret* en `.env.local` (`SUPABASE_AUTH_EXTERNAL_GITHUB_*`) y envía la configuración de autenticación a Supabase:
   ```bash
   supabase config push --remote
   ```
   La CLI lee las variables del entorno de la terminal: expórtalas antes de ejecutar el comando.

Si cambias el esquema, crea una migración nueva (`supabase migration new <nombre>`), aplícala con `supabase db push --remote` y regenera los tipos:

```bash
supabase gen types typescript --remote --schema public > types/supabase.ts
```

---

## Stack tecnológico

| Tecnología | Rol |
|---|---|
| **Next.js 16** (App Router) | Framework principal, routing, Server y Client Components |
| **React 19** | Librería de UI |
| **TypeScript** (modo estricto) | Tipado estático en todo el proyecto |
| **Tailwind CSS v4** | Estilos utilitarios con tokens de diseño personalizados |
| **Ollama** | Modelo de IA local para desarrollo |
| **Groq** | API de inferencia en la nube para producción |
| **Supabase** | PostgreSQL y login con GitHub para el reto diario |

---

## Estructura del proyecto

```
app/
  layout.tsx                  # Layout raíz (Server Component)
  page.tsx                    # Página principal
  globals.css                 # Tokens de diseño y animaciones CSS
  error.tsx, global-error.tsx # Pantallas de error (sin detalles técnicos)
  reto/page.tsx               # Página del reto diario
  auth/                       # Login con GitHub (Server Actions + callback)
  api/texto-generado/
    route.ts                  # Endpoint POST — orquesta IA y rate limiting
  api/reto/hoy/
    route.ts                  # Endpoint GET — datos del reto y estado de tu intento
  api/reto/intento/
    route.ts                  # Endpoint POST — empieza el intento oficial (entrega el texto)
    resultado/route.ts        # Endpoint POST — recibe y verifica las pulsaciones
  api/reto/fantasmas/
    route.ts                  # Endpoint GET — fantasmas para la práctica (tu intento y el #1)
componentes/
  MotorTipeo.tsx              # Motor de mecanografía (Client Component)
  PanelResultados.tsx         # Las 4 cifras del resultado (práctica y oficial)
  SelectorTematica.tsx        # Selector de temáticas + fetch a la API
  RetoDelDia.tsx              # Recorrido del reto: aviso, cuenta regresiva, intento, resultado
  AvisoIntentoOficial.tsx     # Reglas del intento oficial antes de empezar
  CuentaRegresiva.tsx         # 3, 2, 1 antes de revelar el texto
  ResultadoOficial.tsx        # Resultado verificado y puesto en el ranking
  RankingDelDia.tsx           # Ranking del día (Server Component, lee la base de datos)
  PracticaReto.tsx            # Práctica del reto con selector de fantasma
  ComparacionFantasma.tsx     # Tus cifras junto a las del fantasma al terminar
  Navbar.tsx                  # Barra de navegación (secciones | cuenta)
  EnlaceNav.tsx               # Enlace que marca la sección actual
hooks/
  useMotorTipeo.ts            # Lógica del motor de tipeo
  useEsTactil.ts              # Detección de pantallas táctiles
  useFantasma.ts              # Mueve el cursor del fantasma (requestAnimationFrame)
lib/
  ollama.ts                   # Lógica de comunicación con Ollama y Groq
  rate-limit.ts               # Rate limiter en memoria (dos ventanas)
  calculos.ts                 # Funciones puras: WPM (neto y bruto) y precisión
  motor.ts                    # Reglas del motor y reproducción del registro de pulsaciones
  verificacion.ts             # Verifica en el servidor el registro de un intento oficial
  intentos.ts                 # Comenzar, consultar y finalizar el intento oficial
  ranking.ts                  # Orden del ranking y precisión mínima
  fantasma.ts                 # Recorrido de un fantasma: dónde va en cada momento
  normalizar.ts               # Limpia el texto de la IA para que sea tecleable
  errores.ts                  # Respuestas de error de la API y registro con referencia
  api.ts                      # Cliente de la API: fetch tipado y ErrorAPI
  reto.ts                     # Fecha, número y temática del reto; obtener o crear el del día
  supabase/                   # Clientes de Supabase (sesión y admin), almacenes de retos e intentos
  pruebas/                    # Ayudas para los tests (almacén falso en memoria)
supabase/
  config.jsonc                # Configuración de la CLI (URLs de login, proveedor GitHub)
  migrations/                 # Esquema de la base de datos en SQL
types/
  index.ts                    # Interfaces TypeScript compartidas
  supabase.ts                 # Tipos generados desde el esquema de la base de datos
proxy.ts                      # Proxy de Next.js 16: renueva la sesión en cada petición
```

---

## Tests

El proyecto usa [Vitest](https://vitest.dev) con entorno `jsdom` para las pruebas unitarias de la lógica en `lib/` (cálculos de WPM/precisión, normalización del texto, construcción de prompts y rate limiting), además de tests de componentes (motor de tipeo y selector de temáticas, incluida su accesibilidad) y del endpoint de la API.

```bash
# Ejecutar todos los tests una vez
npm test

# Ejecutar en modo watch (re-ejecuta al guardar cambios)
npm run test:watch
```

Para una guía detallada sobre qué se prueba, cómo añadir nuevos tests y patrones usados (aislamiento de estado global, mock de `Date.now`, etc.), consulta [`TESTS.md`](TESTS.md).

---

## Seguridad

El proyecto aplica medidas de endurecimiento en la cadena de dependencias npm para proteger tanto la aplicacion en produccion como la maquina del desarrollador. Los detalles estan documentados en [`SEGURIDAD.md`](SEGURIDAD.md).

Puntos clave:
- Todas las dependencias estan fijadas a versiones exactas
- Los scripts de instalacion de paquetes terceros estan bloqueados por defecto (`.npmrc`)
- Las vulnerabilidades conocidas se parchean de forma controlada

Si encuentras un problema de seguridad, abre un issue o contacta al mantenedor directamente.

---

## Licencia

[MIT](LICENSE)
