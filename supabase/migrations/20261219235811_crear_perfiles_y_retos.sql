-- ── Fase 4, etapa 1: perfiles y retos diarios ──────────────────────────────
--
-- Regla del proyecto: la base de datos SOLO se usa desde el servidor de Next.js
-- (Route Handlers y Server Components, con la clave secreta).
--
-- Por eso todas las tablas tienen RLS (Row Level Security) activado y NINGUNA
-- política: con la clave publicable, que es la que podría usar un navegador,
-- no se puede leer ni escribir nada. La clave secreta salta RLS y nunca sale
-- del servidor. Además, se revocan los permisos de los roles públicos como
-- segunda capa de protección.


-- ── Perfiles ────────────────────────────────────────────────────────────────
-- auth.users es la tabla interna de Supabase Auth y no se expone por la API.
-- Aquí guardamos solo los datos públicos que mostrará el ranking.

create table public.perfiles (
  id             uuid primary key references auth.users (id) on delete cascade,
  usuario_github text not null,
  avatar_url     text,
  creado_en      timestamptz not null default now()
);

alter table public.perfiles enable row level security;
revoke all on public.perfiles from anon, authenticated;


-- Crea (o actualiza) el perfil cuando alguien entra con GitHub.
-- Se ejecuta al crear el usuario y cada vez que GitHub envía metadatos nuevos
-- (por ejemplo, si cambia su avatar o su nombre de usuario).
--
-- "security definer": la función corre con los permisos de su dueño, necesario
-- porque el trigger se dispara desde el esquema auth.
-- "set search_path = ''": obliga a escribir los nombres completos
-- (public.perfiles), así nadie puede "colar" una tabla con el mismo nombre.
create function public.sincronizar_perfil()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.perfiles (id, usuario_github, avatar_url)
  values (
    new.id,
    coalesce(
      new.raw_user_meta_data ->> 'user_name',
      new.raw_user_meta_data ->> 'preferred_username',
      'usuario'
    ),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do update
    set usuario_github = excluded.usuario_github,
        avatar_url     = excluded.avatar_url;
  return new;
end;
$$;

-- Nadie debe poder llamar a esta función directamente: solo el trigger.
revoke execute on function public.sincronizar_perfil() from public, anon, authenticated;

create trigger al_crear_o_actualizar_usuario
  after insert or update of raw_user_meta_data on auth.users
  for each row execute function public.sincronizar_perfil();


-- ── Retos diarios ───────────────────────────────────────────────────────────
-- Un texto por día, el mismo para todos. La fecha es la clave primaria: es lo
-- que garantiza "un solo reto por día" incluso si dos visitas llegan a la vez
-- y ambas intentan crearlo (la segunda inserción se rechaza).
--
-- El número del reto (#1, #2...) no se guarda: se calcula a partir de la fecha
-- en lib/reto.ts, así no hay huecos en la numeración.

create table public.retos (
  fecha     date primary key,
  tematica  text not null,
  texto     text not null,
  creado_en timestamptz not null default now()
);

alter table public.retos enable row level security;
revoke all on public.retos from anon, authenticated;
