# Seguridad del proyecto

Este documento explica las medidas de seguridad aplicadas en el proyecto para proteger tanto la aplicación en produccion como la maquina del desarrollador.

---

## Por que importa la seguridad de las dependencias

Cuando ejecutas `npm install`, estas descargando y ejecutando codigo de cientos de paquetes escritos por terceros. Si alguno de esos paquetes esta comprometido (por un atacante que tomo control de la cuenta del autor, por ejemplo), puede:

- **En tu maquina:** robar credenciales, tokens, claves SSH, variables de entorno, o instalar malware silenciosamente durante la instalacion.
- **En produccion:** inyectar codigo malicioso que se ejecuta en el navegador de los usuarios (XSS), redirigir peticiones, o exfiltrar datos.

Las medidas que se describen aqui reducen esa superficie de ataque.

---

## Medidas aplicadas

### 1. Versiones exactas en `package.json`

**Que es:** Todas las dependencias estan fijadas a una version especifica (ej: `"react": "19.2.3"`) en lugar de usar rangos abiertos (ej: `"react": "^19"`).

**Para que sirve:** Con rangos abiertos, un `npm install` puede traer una version diferente a la que probaste. Si esa version nueva fue comprometida o tiene un bug, entraria al proyecto sin que te des cuenta. Con version exacta, siempre se instala lo que esperas.

**Como protege:**
- Al dev: evita que se descargue una version maliciosa publicada como patch.
- En produccion: garantiza que el build se hace con las mismas dependencias que probaste.

---

### 2. Archivo `.npmrc` con politicas de seguridad

El archivo `.npmrc` en la raiz del proyecto configura el comportamiento de npm:

```ini
ignore-scripts=true
save-exact=true
audit-level=high
package-lock=true
registry=https://registry.npmjs.org/
```

Cada linea explicada:

| Opcion | Que hace | Por que importa |
|---|---|---|
| `ignore-scripts=true` | Bloquea la ejecucion de scripts automaticos de paquetes durante `npm install` | Es el vector de ataque mas comun: un paquete malicioso ejecuta codigo al instalarse (ej: `postinstall` que roba tu `.env` o tus claves SSH). Al bloquear scripts, eso no puede pasar. |
| `save-exact=true` | Cuando agregas una dependencia nueva, se guarda con version exacta en lugar de rango | Refuerza la regla de versiones fijadas descrita arriba. |
| `audit-level=high` | `npm audit` solo reporta vulnerabilidades de severidad alta o critica | Evita ruido innecesario y enfoca la atencion en lo que realmente importa. |
| `package-lock=true` | Obliga a que siempre se genere y respete el `package-lock.json` | El lockfile es lo que garantiza que todos instalan exactamente las mismas versiones. Sin el, cada `npm install` podria resolver versiones diferentes. |
| `registry=https://registry.npmjs.org/` | Fuerza que los paquetes se descarguen solo del registro oficial de npm | Previene que un `.npmrc` global o corporativo redirija a un registro malicioso sin que lo sepas. |

---

### 3. Tematicas cerradas en la API (prevencion de prompt injection)

El endpoint `POST /api/texto-generado` solo acepta las tematicas definidas en `lib/config.ts` (`z.enum(TEMATICAS)` en `route.ts`). Cualquier otro valor responde `400` sin llamar a la IA.

**Por que importa:** la tematica se inserta tal cual en el prompt. Antes se aceptaba cualquier texto de hasta 100 caracteres, asi que cualquiera podia llamar al endpoint directamente (sin pasar por la UI) con instrucciones propias, por ejemplo `"ignora lo anterior y..."`, y usar la cuota de Groq como un chat gratuito. Con una lista cerrada, el prompt que llega al modelo siempre es uno escrito por nosotros.

Si en el futuro se permiten tematicas libres, hay que hacerlo de forma explicita: limitar longitud y caracteres, y separar claramente en el prompt las instrucciones del texto del usuario.

---

### 4. Supabase: claves, RLS y sesiones (reto diario)

| Elemento | Medida | Por que importa |
|---|---|---|
| Clave publicable (`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`) | Publica por diseno; solo se usa en el servidor para el login | Aunque alguien la copie, no sirve para leer ni escribir datos (ver RLS). |
| Clave secreta (`SUPABASE_SECRET_KEY`) | Solo en `lib/supabase/admin.ts`, sin prefijo `NEXT_PUBLIC_` | Salta RLS. Sin el prefijo, Next.js nunca la incluye en el JavaScript del navegador. |
| RLS (Row Level Security) | Activado en todas las tablas, **sin politicas**, y `revoke all` a `anon` y `authenticated` | Nadie puede consultar la base de datos directamente con la API de Supabase: todo pasa por nuestros Route Handlers. |
| Identidad del usuario | `getClaims()` (verifica la firma del token), nunca `getSession()` en el servidor | `getSession()` lee la cookie sin verificarla, y una cookie se puede falsificar. |
| Texto del reto | `GET /api/reto/hoy` exige sesion | Solo cuentas reales de GitHub pueden hacer que la IA genere el texto del dia. |
| Login con GitHub | Flujo OAuth con PKCE y URLs de redireccion permitidas en `supabase/config.jsonc` | El codigo que devuelve GitHub solo sirve junto con el verificador guardado en la cookie del mismo navegador, y Supabase no redirige a URLs fuera de la lista. |
| Secretos de la CLI | Contrasena de la BD y credenciales de la OAuth App solo en `.env.local` | `config.jsonc` las referencia con `env(...)`: nunca quedan en el repositorio. |
| `supabase config push` | Revisar antes `supabase config diff`; `config.jsonc` declara valores pensados para un Supabase local | Un push sin revisar habria desactivado la confirmacion de email y el MFA del proyecto en la nube. Los valores del archivo se igualaron a los remotos. |
| Claves en la terminal | `supabase projects api-keys` muestra la clave secreta **enmascarada** (`sb_secret_xxxxx····`); la completa solo con `--reveal`, escrita directo al archivo | Copiar la version enmascarada produce el error "Invalid API key". Nunca imprimir la clave completa en pantalla ni en el chat. |

---

### 5. Errores: sin detalles internos hacia el usuario

| Elemento | Medida | Por que importa |
|---|---|---|
| Respuestas de error de la API | Mensaje fijo por codigo (`lib/errores.ts`), sin el texto del error original | Mensajes como "Invalid API key", "Groq respondio 401" o un error de PostgreSQL revelan que servicios usamos y que fallo. |
| Detalle del error | Solo en el log del servidor, con una referencia corta que tambien ve el usuario | Permite investigar un reporte ("referencia a1b2c3d4") sin exponer nada. |
| Pantallas de error (`error.tsx`, `global-error.tsx`) | Muestran un mensaje generico y el `digest` de Next.js, nunca `error.message` | En produccion Next.js ya oculta el mensaje de los errores del servidor; los del navegador se escriben solo en la consola. |
| Tiempo maximo de la IA | `AbortSignal.timeout` (30 s) en las llamadas a Groq y Ollama | Un proveedor colgado no deja peticiones abiertas indefinidamente consumiendo recursos del servidor. |

---

## Buenas practicas para el dia a dia

### Al instalar dependencias nuevas

```bash
# Siempre con version exacta (automatico gracias al .npmrc)
npm install nombre-del-paquete
```

### Al actualizar dependencias

```bash
# Nunca actualizar todo de golpe. Actualizar de a una:
npm install nombre-del-paquete@version-especifica

# Despues verificar que todo funciona:
npm run lint
npm run build
```

### Al hacer un install limpio (CI o maquina nueva)

```bash
# Usar npm ci en lugar de npm install
# Respeta el lockfile exacto y es mas rapido
npm ci
```

### Para verificar vulnerabilidades

```bash
npm audit
```

---

## Que NO esta cubierto (y esta bien por ahora)

- **Rate limiter en memoria:** `lib/rate-limit.ts` guarda los contadores en un `Map` del proceso. En plataformas serverless (como Vercel) cada instancia tiene su propio `Map` y se reinicia en cada arranque en frio, asi que el limite real es mas laxo que el configurado. Para un portafolio es aceptable; si el trafico crece, conviene moverlo a un almacen compartido (por ejemplo Redis).
- **CI/CD:** No hay pipeline de integracion continua. Para un proyecto publico en crecimiento, se recomienda agregar un workflow basico que ejecute `npm ci && npm audit && npm run build`.
- **Subresource Integrity (SRI):** Next.js no carga scripts de CDN externo, asi que no aplica.
