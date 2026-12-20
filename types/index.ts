export interface ITextoGenerado {
    texto: string,
    tematica: string
}

// Reto diario: el mismo texto para todos durante un día (hora de Chile).
export interface IReto {
    fecha: string      // "AAAA-MM-DD"
    numero: number     // #1, #2... calculado desde RETO.fechaInicio
    tematica: string
    texto: string
}

// ── Intento oficial del reto (Fase 4, etapa 2) ───────────────────────────────

// Resultado verificado por el servidor, con la posición en el ranking del día.
export interface IResultadoOficial {
    wpm: number
    wpmBruto: number
    precision: number
    tiempo: number              // segundos, medidos por el servidor
    puesto: number | null       // null = no entra al ranking (precisión bajo el mínimo)
    participantes: number       // cuántos jugadores hay en el ranking del día
}

// Lo que el jugador ve según su intento de hoy. El texto solo viaja cuando
// el intento ya empezó: antes de eso, nadie puede verlo ni practicarlo.
export type EstadoIntento =
    | { estado: "sin_intento" }
    | { estado: "en_curso"; texto: string; msTranscurridos: number }
    | { estado: "vencido"; texto: string }
    | { estado: "completado"; texto: string; resultado: IResultadoOficial }
    | { estado: "rechazado"; texto: string; motivo: string }

// Respuesta de GET /api/reto/hoy: datos públicos del reto + tu intento.
export interface IRetoHoy {
    fecha: string
    numero: number
    tematica: string
    largo: number               // cantidad de caracteres (el texto no se envía)
    intento: EstadoIntento
}

// Una fila del ranking tal como se muestra.
export interface IFilaRanking {
    puesto: number
    usuario: string
    avatarUrl: string | null
    wpm: number
    precision: number
    esTuyo: boolean
}

// Un "fantasma": la repetición de un intento oficial, para correr contra él.
// Las pulsaciones se reproducen en el navegador al mismo ritmo en que se
// escribieron.
export interface IFantasma {
    usuario: string
    avatarUrl: string | null
    wpm: number
    precision: number
    pulsaciones: { t: number; tecla: string }[]
}

// Los fantasmas disponibles en la práctica del reto de hoy.
// lider es null si no hay nadie en el ranking o si el #1 eres tú (en ese caso
// tu fantasma ya es el del líder).
export interface IFantasmasDelDia {
    tuyo: IFantasma | null
    lider: IFantasma | null
}

// Usuario con sesión iniciada (datos públicos de su cuenta de GitHub).
export interface IUsuarioSesion {
    id: string
    usuario: string
    avatarUrl: string | null
}

// ── Errores de la API ─────────────────────────────────────────────────────────
// Cada error lleva un código fijo además del mensaje. El mensaje es para el
// usuario; el código es para el código del cliente, que decide qué hacer
// (ej: con SIN_SESION muestra el botón de entrar en vez de "reintentar").
export type CodigoError =
    | "SIN_SESION"
    | "DATOS_INVALIDOS"
    | "LIMITE_MINUTO"
    | "LIMITE_DIA"
    | "IA_NO_DISPONIBLE"
    | "RETO_NO_DISPONIBLE"
    | "INTENTO_PENDIENTE"

// Forma de TODA respuesta de error de nuestra API.
export interface IRespuestaError {
    error: string          // mensaje listo para mostrar, sin detalles técnicos
    codigo: CodigoError
    referencia?: string    // solo en errores inesperados: une lo que ve el usuario con el registro del servidor
}
