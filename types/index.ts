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