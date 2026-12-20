-- ── Intentos oficiales del reto diario (Fase 4, etapa 2) ─────────────────────
--
-- Una fila por usuario y día. Se crea cuando el servidor le muestra el texto
-- (iniciado_en) y se completa cuando llega el registro de pulsaciones.
--
-- Las métricas (wpm, precisión, tiempo) las calcula el SERVIDOR reproduciendo
-- las pulsaciones: nunca se guardan cifras enviadas por el navegador.

create table public.intentos (
  id uuid primary key default gen_random_uuid(),

  usuario_id uuid not null references public.perfiles (id) on delete cascade,
  fecha date not null references public.retos (fecha) on delete cascade,

  -- en_curso: el texto ya se mostró y el reloj corre.
  -- completado: verificado; entra al ranking si la precisión alcanza el mínimo.
  -- rechazado: no pasó la verificación (o se envió fuera de tiempo).
  estado text not null default 'en_curso'
    check (estado in ('en_curso', 'completado', 'rechazado')),

  iniciado_en timestamptz not null default now(),
  terminado_en timestamptz,

  wpm integer,
  wpm_bruto integer,
  precision numeric(4, 1),
  tiempo_ms integer,

  -- Registro de pulsaciones [{ t, tecla }]: prueba del intento y, en la
  -- etapa 3, el recorrido del "fantasma".
  pulsaciones jsonb,
  motivo_rechazo text,

  -- La regla "un intento oficial por día" vive en la base de datos: aunque
  -- lleguen dos peticiones a la vez, solo una fila puede existir.
  unique (usuario_id, fecha)
);

-- Para armar el ranking de un día rápido.
create index intentos_fecha_estado_idx on public.intentos (fecha, estado);

-- Misma política que el resto de tablas (regla 4.5 de claude.md): RLS activo
-- sin políticas y sin permisos para los roles públicos. Solo el servidor,
-- con la clave secreta, puede leer y escribir.
alter table public.intentos enable row level security;
revoke all on table public.intentos from anon, authenticated;
