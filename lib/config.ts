// ── Configuración centralizada del proyecto ──────────────────────────────────
//
// Todas las constantes "mágicas" que antes estaban dispersas por los componentes
// y módulos viven aquí. Un solo lugar para ajustar el comportamiento de la app.
//
// Beneficios:
// - Facilita agregar dificultad variable (cambiar longitud de texto)
// - A/B testing de prompts sin tocar lógica
// - Configuración por entorno si se necesita en el futuro

// ── Temáticas disponibles ────────────────────────────────────────────────────
// Antes vivían hardcodeadas en page.tsx. Al centralizarlas, una futura migración
// a base de datos solo cambia este archivo.
export const TEMATICAS = [
  "programación",
  "historia",
  "ciencia",
  "filosofía",
  "literatura",
] as const

export type Tematica = (typeof TEMATICAS)[number]

// ── Reto diario ──────────────────────────────────────────────────────────────
export const RETO = {
  // "El día" del reto cambia a medianoche de esta zona horaria, igual para
  // todos los jugadores (hay un solo ranking, así que necesita un solo reloj).
  zonaHoraria: "America/Santiago",
  // Fecha del reto #1. El número de cada reto se calcula a partir de aquí.
  fechaInicio: "2026-12-19",

  // ── Intento oficial ──
  // Segundos de cuenta regresiva antes de pedir el texto: es el aviso para
  // que el jugador esté atento. El reloj del servidor empieza DESPUÉS.
  cuentaRegresivaS: 3,
  // Tiempo máximo para terminar. Pasado este tiempo, el intento vence.
  tiempoMaximoIntentoMs: 10 * 60_000,
  // Margen para la latencia y las diferencias entre el reloj del navegador
  // y el del servidor al comparar el registro con el tiempo real.
  toleranciaRelojMs: 2_000,
  // Por encima de esta velocidad (WPM bruto) el intento se rechaza: el récord
  // humano sostenido ronda los 200 WPM.
  wpmMaximo: 250,
  // Precisión mínima (%) para entrar al ranking.
  precisionMinimaRanking: 80,
  // Cuántas filas muestra el ranking del día.
  filasRanking: 20,
} as const

// ── IA ───────────────────────────────────────────────────────────────────────
export const IA = {
  // Tiempo máximo de espera de una respuesta de Groq u Ollama. Sin un límite,
  // si el proveedor se cuelga la petición queda abierta para siempre y el
  // usuario ve "cargando..." sin fin. Ollama necesita margen: la primera
  // petición carga el modelo en memoria.
  tiempoMaximoMs: 30_000,
} as const

// ── Rate limiting ────────────────────────────────────────────────────────────
// Antes hardcodeados en lib/rate-limit.ts como constantes locales.
export const RATE_LIMIT = {
  maxPorMinuto: 5,
  ventanaMinutoMs: 60_000,
  maxPorDia: 30,
  ventanaDiaMs: 24 * 60 * 60_000,
  limpiezaIntervaloMs: 30 * 60 * 1000,
} as const

// ── Motor de tipeo ──────────────────────────────────────────────────────────
export const MOTOR = {
  // Cada cuántos ms se actualizan las métricas en vivo (WPM, precisión)
  metricasUpdateMs: 500,
  // Duración de la animación del contador de resultados
  contadorAnimacionMs: 800,
} as const

// ── Móvil ────────────────────────────────────────────────────────────────────
export const MOVIL = {
  // Si el viewport visual es menor que este % del viewport total,
  // consideramos que el teclado virtual está abierto.
  viewportUmbral: 0.85,
  // Delay del readOnly trick para forzar teclado en algunos navegadores
  readOnlyDelayMs: 50,
} as const
