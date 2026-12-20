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

// Forma de TODA respuesta de error de nuestra API.
export interface IRespuestaError {
    error: string          // mensaje listo para mostrar, sin detalles técnicos
    codigo: CodigoError
    referencia?: string    // solo en errores inesperados: une lo que ve el usuario con el registro del servidor
}
