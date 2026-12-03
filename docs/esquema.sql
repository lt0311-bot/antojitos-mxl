-- =============================================================================
-- Antojitos MXL — Esquema MVP v0.1 (estado final acumulado)
-- Refleja: 20261109120000_inicial.sql + 20261202120000_notas_privadas.sql
-- (nota_autorizacion se movió de `negocios` a `negocios_notas`, solo admin).
-- Destino: Supabase (Postgres 15+, PostGIS en el esquema `extensions`).
-- Ejecutar UNA vez sobre un proyecto limpio (no es idempotente a propósito:
-- es la migración base; los cambios posteriores van en migraciones nuevas
-- y pasan primero por el arquitecto).
--
-- Fuera de alcance v0.1: reclamo de ficha por el dueño, bazar, eventos.
-- Ver docs/arquitectura.md (decisiones) y docs/contratos.md (API para el frontend).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 0. Extensiones
-- -----------------------------------------------------------------------------
-- En Supabase las extensiones viven en `extensions` (incluido en el search_path
-- de la Data API). Si el proyecto ya tiene PostGIS en `public`, cambiar los
-- prefijos `extensions.` de este archivo.
create extension if not exists postgis with schema extensions;

-- -----------------------------------------------------------------------------
-- 1. Tipos enumerados
-- -----------------------------------------------------------------------------
create type public.estado_negocio    as enum ('pendiente', 'publicado', 'oculto');
create type public.estado_moderacion as enum ('pendiente', 'aprobada', 'rechazada');
create type public.tipo_sugerencia   as enum ('nuevo_negocio', 'correccion', 'baja');
create type public.estado_sugerencia as enum ('nueva', 'aceptada', 'descartada');

-- -----------------------------------------------------------------------------
-- 2. Perfiles y rol admin (lo más simple: un booleano)
-- -----------------------------------------------------------------------------
create table public.perfiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  es_admin   boolean not null default false,
  creado_en  timestamptz not null default now()
);
comment on table public.perfiles is
  'Un renglón por usuario de Auth. es_admin solo se cambia desde el dashboard/SQL o por otro admin.';

-- Crea el perfil automáticamente al registrarse un usuario.
create or replace function public.crear_perfil()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.perfiles (id) values (new.id)
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.crear_perfil();

-- ¿El usuario actual es admin? SECURITY DEFINER para evitar recursión de RLS
-- al consultar `perfiles` desde las políticas.
create or replace function public.es_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select p.es_admin from public.perfiles p where p.id = auth.uid()),
    false
  );
$$;

-- -----------------------------------------------------------------------------
-- 3. Utilidad: actualizado_en automático
-- -----------------------------------------------------------------------------
create or replace function public.tocar_actualizado_en()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.actualizado_en := now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- 4. Categorías
-- -----------------------------------------------------------------------------
create table public.categorias (
  id      smallint generated always as identity primary key,
  slug    text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  nombre  text not null check (char_length(nombre) between 1 and 60),
  emoji   text not null check (char_length(emoji) between 1 and 8),
  orden   smallint not null default 100
);

-- -----------------------------------------------------------------------------
-- 5. Negocios
-- -----------------------------------------------------------------------------
-- lat/lng son la fuente de verdad (fáciles de capturar y de leer desde JS);
-- `ubicacion` es una columna geography GENERADA para consultas PostGIS.
create table public.negocios (
  id                    uuid primary key default gen_random_uuid(),
  slug                  text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  nombre                text not null check (char_length(nombre) between 1 and 120),
  descripcion           text check (char_length(descripcion) <= 300),
  categoria_id          smallint not null references public.categorias (id),

  -- Ubicación (valle de Mexicali, caja amplia para atrapar errores de captura)
  lat                   double precision not null check (lat between 31.5 and 33.0),
  lng                   double precision not null check (lng between -116.5 and -114.5),
  ubicacion             extensions.geography(Point, 4326)
                          generated always as (
                            extensions.st_setsrid(extensions.st_makepoint(lng, lat), 4326)::extensions.geography
                          ) stored,
  ubicacion_aproximada  boolean not null default false,  -- true si es la casa del dueño: el front muestra un círculo, no un pin exacto
  referencia            text check (char_length(referencia) <= 200),  -- "afuera del Oxxo de la Lázaro Cárdenas"
  colonia               text check (char_length(colonia) <= 80),

  -- Datos de la ficha
  rango_precio          smallint check (rango_precio between 1 and 3),     -- null = no sabemos
  whatsapp              text check (whatsapp ~ '^52[0-9]{10}$'),           -- formato wa.me: 52 + 10 dígitos
  facebook              text check (facebook ~ '^https://(www\.|m\.)?facebook\.com/'),
  acepta_tarjeta        boolean,                                          -- null = no sabemos

  -- Publicación y consentimiento del dueño
  estado                public.estado_negocio not null default 'pendiente',
  autorizado_por_dueno  boolean not null default false,
  fecha_autorizacion    timestamptz,
  -- La nota interna de autorización vive en `negocios_notas` (solo admin), NO aquí:
  -- todo lo que esté en esta tabla lo puede leer anon (RLS filtra renglones, no columnas).

  creado_en             timestamptz not null default now(),
  actualizado_en        timestamptz not null default now(),

  -- Defensa en profundidad: además de RLS, la BD impide publicar sin autorización.
  constraint autorizacion_con_fecha
    check (not autorizado_por_dueno or fecha_autorizacion is not null),
  constraint publicado_requiere_autorizacion
    check (estado <> 'publicado' or autorizado_por_dueno)
);

create index negocios_ubicacion_gix on public.negocios using gist (ubicacion);
create index negocios_categoria_idx on public.negocios (categoria_id);
create index negocios_visibles_idx  on public.negocios (id)
  where estado = 'publicado' and autorizado_por_dueno;

create trigger negocios_actualizado_en
  before update on public.negocios
  for each row execute function public.tocar_actualizado_en();

-- 5.1 Notas privadas del negocio (migración 20261202120000_notas_privadas.sql)
-- 1 a 1 con negocios (PK = FK). Solo admin lee/escribe; anon no tiene ningún grant.
-- Regla: cualquier dato interno o personal de un negocio va aquí, nunca en `negocios`.
create table public.negocios_notas (
  negocio_id         uuid primary key references public.negocios (id) on delete cascade,
  nota_autorizacion  text not null check (char_length(nota_autorizacion) between 1 and 300), -- interno: cómo/quién autorizó
  actualizado_en     timestamptz not null default now()
);
comment on table public.negocios_notas is
  'Datos internos del negocio (solo admin). 1 a 1 con negocios: PK = FK.';

create trigger negocios_notas_actualizado_en
  before update on public.negocios_notas
  for each row execute function public.tocar_actualizado_en();

-- -----------------------------------------------------------------------------
-- 6. Horarios
-- -----------------------------------------------------------------------------
-- dia: 0 = domingo … 6 = sábado (igual que extract(dow) y Date.getDay()).
-- Un renglón = un turno que ABRE en `dia`.
--   abre < cierra   → turno dentro del mismo día. Usar cierra = '24:00' para "hasta medianoche".
--   cierra <= abre  → cruza medianoche: abre `dia` a las `abre` y cierra el día siguiente a las `cierra`.
--                     Ej.: viernes 20:00–02:00 → (dia=5, abre=20:00, cierra=02:00).
-- 24 horas: (abre='00:00', cierra='24:00'). Se permiten varios turnos por día.
create table public.horarios (
  id          uuid primary key default gen_random_uuid(),
  negocio_id  uuid not null references public.negocios (id) on delete cascade,
  dia         smallint not null check (dia between 0 and 6),
  abre        time not null check (abre < '24:00'),
  cierra      time not null,
  constraint horario_no_vacio check (abre <> cierra),
  unique (negocio_id, dia, abre)
);
create index horarios_negocio_idx on public.horarios (negocio_id);

-- ¿Está abierto el negocio en un momento dado? Hora local America/Tijuana.
create or replace function public.abierto_en(p_negocio_id uuid, p_momento timestamptz default now())
returns boolean
language sql
stable
set search_path = ''
as $$
  with ahora as (
    select extract(dow from (p_momento at time zone 'America/Tijuana'))::smallint as dow,
           (p_momento at time zone 'America/Tijuana')::time                      as hora
  )
  select exists (
    select 1
    from public.horarios h, ahora a
    where h.negocio_id = p_negocio_id
      and (
            -- turno normal
            (h.abre < h.cierra  and h.dia = a.dow and a.hora >= h.abre and a.hora < h.cierra)
            -- cruza medianoche: parte de la noche del mismo día
         or (h.cierra <= h.abre and h.dia = a.dow and a.hora >= h.abre)
            -- cruza medianoche: madrugada del día siguiente (turno que abrió ayer)
         or (h.cierra <= h.abre and h.dia = (a.dow + 6) % 7 and a.hora < h.cierra)
      )
  );
$$;

-- -----------------------------------------------------------------------------
-- 7. Reseñas
-- -----------------------------------------------------------------------------
create table public.resenas (
  id            uuid primary key default gen_random_uuid(),
  negocio_id    uuid not null references public.negocios (id) on delete cascade,
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  calificacion  smallint not null check (calificacion between 1 and 5),
  texto         text check (char_length(texto) <= 500),
  autor_alias   text check (char_length(autor_alias) between 1 and 40),  -- null → "Anónimo"
  estado        public.estado_moderacion not null default 'pendiente',
  moderado_en   timestamptz,
  creado_en     timestamptz not null default now(),
  unique (negocio_id, user_id)   -- una reseña por persona por negocio
);
create index resenas_negocio_aprobadas_idx on public.resenas (negocio_id, creado_en desc)
  where estado = 'aprobada';
create index resenas_pendientes_idx on public.resenas (creado_en) where estado = 'pendiente';

-- -----------------------------------------------------------------------------
-- 8. Fotos
-- -----------------------------------------------------------------------------
-- storage_path es relativo al bucket:
--   estado 'pendiente' / 'rechazada' → bucket privado `fotos-moderacion`, ruta '{user_id}/{uuid}.webp'
--   estado 'aprobada'                → bucket público  `fotos-publicas`,   ruta '{negocio_id}/{uuid}.webp'
-- Al aprobar, el admin MUEVE el archivo entre buckets y actualiza storage_path.
create table public.fotos (
  id                      uuid primary key default gen_random_uuid(),
  negocio_id              uuid not null references public.negocios (id) on delete cascade,
  resena_id               uuid references public.resenas (id) on delete set null,
  subida_por              uuid default auth.uid() references auth.users (id) on delete set null,
  storage_path            text not null unique check (char_length(storage_path) <= 300),
  alt                     text check (char_length(alt) <= 150),
  es_portada              boolean not null default false,
  orden                   smallint not null default 100,
  estado                  public.estado_moderacion not null default 'pendiente',
  sin_rostros_verificado  boolean not null default false,  -- un admin confirmó: sin caras ni placas
  moderado_en             timestamptz,
  creado_en               timestamptz not null default now()
);
create index fotos_negocio_publicas_idx on public.fotos (negocio_id, orden)
  where estado = 'aprobada' and sin_rostros_verificado;
create index fotos_pendientes_idx on public.fotos (creado_en) where estado = 'pendiente';
-- Máximo una portada por negocio
create unique index fotos_una_portada_idx on public.fotos (negocio_id) where es_portada;

-- -----------------------------------------------------------------------------
-- 9. Rutas temáticas
-- -----------------------------------------------------------------------------
create table public.rutas (
  id           uuid primary key default gen_random_uuid(),
  slug         text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  nombre       text not null check (char_length(nombre) between 1 and 80),
  descripcion  text check (char_length(descripcion) <= 600),
  tema         text not null check (char_length(tema) between 1 and 40),  -- 'asada', 'torta', 'nocturna', 'marisco'…
  color        text not null default '#E4572E' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  trazado      jsonb,     -- GeoJSON LineString precalculado (OpenRouteService, offline). null → el front une paradas en línea recta
  publicada    boolean not null default false,
  orden        smallint not null default 100,
  creado_en    timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  constraint trazado_es_linestring
    check (trazado is null or (trazado ->> 'type') = 'LineString')
);

create trigger rutas_actualizado_en
  before update on public.rutas
  for each row execute function public.tocar_actualizado_en();

create table public.paradas_ruta (
  id          uuid primary key default gen_random_uuid(),
  ruta_id     uuid not null references public.rutas (id) on delete cascade,
  negocio_id  uuid not null references public.negocios (id) on delete cascade,
  orden       smallint not null check (orden >= 1),
  nota        text check (char_length(nota) <= 280),   -- "Pide la de arrachera con todo"
  unique (ruta_id, orden),
  unique (ruta_id, negocio_id)
);
create index paradas_negocio_idx on public.paradas_ruta (negocio_id);

-- -----------------------------------------------------------------------------
-- 10. Sugerencias (anónimas permitidas)
-- -----------------------------------------------------------------------------
-- tipo 'nuevo_negocio' → alguien propone un puesto.
-- tipo 'correccion'    → dato equivocado en una ficha.
-- tipo 'baja'          → "soy el dueño / quiero que me quiten" (PLAN §5).
create table public.sugerencias (
  id              uuid primary key default gen_random_uuid(),
  tipo            public.tipo_sugerencia not null default 'nuevo_negocio',
  negocio_id      uuid references public.negocios (id) on delete set null,
  nombre_negocio  text check (char_length(nombre_negocio) between 1 and 120),
  categoria_id    smallint references public.categorias (id),
  descripcion     text check (char_length(descripcion) <= 1000),
  lat             double precision check (lat between 31.5 and 33.0),
  lng             double precision check (lng between -116.5 and -114.5),
  referencia      text check (char_length(referencia) <= 300),
  contacto        text check (char_length(contacto) <= 120),  -- opcional (correo o WhatsApp); dato personal → aviso de privacidad
  user_id         uuid default auth.uid() references auth.users (id) on delete set null,
  estado          public.estado_sugerencia not null default 'nueva',
  creado_en       timestamptz not null default now(),
  constraint nuevo_requiere_nombre
    check (tipo <> 'nuevo_negocio' or nombre_negocio is not null),
  constraint correccion_o_baja_identifica_negocio
    check (tipo = 'nuevo_negocio' or negocio_id is not null or nombre_negocio is not null),
  constraint lat_lng_juntos
    check ((lat is null) = (lng is null))
);
create index sugerencias_nuevas_idx on public.sugerencias (creado_en) where estado = 'nueva';

-- -----------------------------------------------------------------------------
-- 11. Campos calculados (PostgREST "computed fields": se piden por nombre en select)
-- -----------------------------------------------------------------------------
create or replace function public.calificacion_promedio(n public.negocios)
returns numeric
language sql
stable
set search_path = ''
as $$
  select round(avg(r.calificacion)::numeric, 1)
  from public.resenas r
  where r.negocio_id = n.id and r.estado = 'aprobada';
$$;

create or replace function public.total_resenas(n public.negocios)
returns integer
language sql
stable
set search_path = ''
as $$
  select count(*)::integer
  from public.resenas r
  where r.negocio_id = n.id and r.estado = 'aprobada';
$$;

-- -----------------------------------------------------------------------------
-- 12. RPC: negocios_cercanos
-- -----------------------------------------------------------------------------
-- Devuelve SOLO negocios públicamente visibles, ordenados por distancia.
-- Se usa también como "listado general": sin geolocalización el front manda el
-- centro de Mexicali (32.6245, -115.4523) con radio 20000.
-- Tipo de retorno explícito para no chocar el parámetro `categoria_slug` con una
-- columna de salida del mismo nombre.
create type public.negocio_cercano as (
  id                     uuid,
  slug                   text,
  nombre                 text,
  categoria_id           smallint,
  categoria_slug         text,
  categoria_emoji        text,
  lat                    double precision,
  lng                    double precision,
  ubicacion_aproximada   boolean,
  colonia                text,
  rango_precio           smallint,
  acepta_tarjeta         boolean,
  foto_portada           text,          -- storage_path en bucket fotos-publicas, o null
  calificacion_promedio  numeric,
  total_resenas          integer,
  distancia_m            double precision,
  abierto_ahora          boolean
);

create or replace function public.negocios_cercanos(
  lat             double precision,
  lng             double precision,
  radio_m         integer default 3000,
  categoria_slug  text    default null
)
returns setof public.negocio_cercano
language sql
stable
security invoker          -- respeta RLS del usuario que llama
set search_path = public, extensions
as $$
  select
    n.id,
    n.slug,
    n.nombre,
    c.id,
    c.slug,
    c.emoji,
    n.lat,
    n.lng,
    n.ubicacion_aproximada,
    n.colonia,
    n.rango_precio,
    n.acepta_tarjeta,
    (select f.storage_path
       from public.fotos f
      where f.negocio_id = n.id
        and f.estado = 'aprobada'
        and f.sin_rostros_verificado
      order by f.es_portada desc, f.orden, f.creado_en
      limit 1)                                            as foto_portada,
    r.promedio                                            as calificacion_promedio,
    coalesce(r.total, 0)                                  as total_resenas,
    extensions.st_distance(n.ubicacion, p.punto)          as distancia_m,
    public.abierto_en(n.id, now())                        as abierto_ahora
  from public.negocios n
  join public.categorias c on c.id = n.categoria_id
  cross join (
    select extensions.st_setsrid(
             extensions.st_makepoint(negocios_cercanos.lng, negocios_cercanos.lat), 4326
           )::extensions.geography as punto
  ) p
  left join lateral (
    select round(avg(rs.calificacion)::numeric, 1) as promedio,
           count(*)::integer                       as total
    from public.resenas rs
    where rs.negocio_id = n.id and rs.estado = 'aprobada'
  ) r on true
  where n.estado = 'publicado'
    and n.autorizado_por_dueno
    and extensions.st_dwithin(
          n.ubicacion, p.punto,
          least(greatest(coalesce(negocios_cercanos.radio_m, 3000), 100), 20000)
        )
    and (negocios_cercanos.categoria_slug is null or c.slug = negocios_cercanos.categoria_slug)
  order by distancia_m
  limit 500;
$$;

-- =============================================================================
-- 13. Row Level Security
-- =============================================================================
-- Reglas de visibilidad pública (anon y authenticated):
--   negocio visible  ⇔ estado = 'publicado' AND autorizado_por_dueno = true
--   foto visible     ⇔ estado = 'aprobada'  AND sin_rostros_verificado = true AND negocio visible
--   reseña visible   ⇔ estado = 'aprobada'  AND negocio visible
--   horario visible  ⇔ negocio visible
--   ruta visible     ⇔ publicada
--   parada visible   ⇔ ruta publicada AND negocio visible
--   negocios_notas   ⇔ NUNCA público (solo admin; anon sin grants)
-- Admin (perfiles.es_admin) puede todo en todas las tablas.
-- `(select public.es_admin())` y `(select auth.uid())` van envueltos en select
-- para que Postgres los evalúe una sola vez por consulta.

alter table public.perfiles      enable row level security;
alter table public.categorias    enable row level security;
alter table public.negocios      enable row level security;
alter table public.negocios_notas enable row level security;
alter table public.horarios     enable row level security;
alter table public.fotos         enable row level security;
alter table public.resenas       enable row level security;
alter table public.rutas         enable row level security;
alter table public.paradas_ruta  enable row level security;
alter table public.sugerencias   enable row level security;

-- perfiles ------------------------------------------------------------------
create policy perfiles_leer_propio on public.perfiles
  for select to authenticated
  using (id = (select auth.uid()) or (select public.es_admin()));
create policy perfiles_admin on public.perfiles
  for all to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));
-- Sin políticas de insert/update para usuarios: el trigger crea el perfil y
-- nadie puede auto-otorgarse es_admin.

-- categorias ----------------------------------------------------------------
create policy categorias_lectura_publica on public.categorias
  for select to anon, authenticated
  using (true);
create policy categorias_admin on public.categorias
  for all to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));

-- negocios ------------------------------------------------------------------
create policy negocios_lectura_publica on public.negocios
  for select to anon, authenticated
  using (estado = 'publicado' and autorizado_por_dueno = true);
create policy negocios_admin on public.negocios
  for all to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));

-- negocios_notas (solo admin; sin política para anon) -----------------------
create policy negocios_notas_admin on public.negocios_notas
  for all to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));

-- horarios ------------------------------------------------------------------
create policy horarios_lectura_publica on public.horarios
  for select to anon, authenticated
  using (exists (
    select 1 from public.negocios n
    where n.id = horarios.negocio_id
      and n.estado = 'publicado' and n.autorizado_por_dueno = true
  ));
create policy horarios_admin on public.horarios
  for all to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));

-- fotos ---------------------------------------------------------------------
create policy fotos_lectura_publica on public.fotos
  for select to anon, authenticated
  using (
    estado = 'aprobada'
    and sin_rostros_verificado = true
    and exists (
      select 1 from public.negocios n
      where n.id = fotos.negocio_id
        and n.estado = 'publicado' and n.autorizado_por_dueno = true
    )
  );
-- Usuario autenticado sube foto: siempre entra pendiente, sin verificar, en su carpeta.
create policy fotos_insertar_usuario on public.fotos
  for insert to authenticated
  with check (
    subida_por = (select auth.uid())
    and estado = 'pendiente'
    and sin_rostros_verificado = false
    and es_portada = false
    and storage_path like ((select auth.uid())::text || '/%')
    and exists (
      select 1 from public.negocios n
      where n.id = fotos.negocio_id
        and n.estado = 'publicado' and n.autorizado_por_dueno = true
    )
    and (resena_id is null or exists (
      select 1 from public.resenas r
      where r.id = fotos.resena_id and r.user_id = (select auth.uid())
    ))
  );
create policy fotos_admin on public.fotos
  for all to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));

-- resenas -------------------------------------------------------------------
create policy resenas_lectura_publica on public.resenas
  for select to anon, authenticated
  using (
    estado = 'aprobada'
    and exists (
      select 1 from public.negocios n
      where n.id = resenas.negocio_id
        and n.estado = 'publicado' and n.autorizado_por_dueno = true
    )
  );
create policy resenas_leer_propias on public.resenas
  for select to authenticated
  using (user_id = (select auth.uid()));
create policy resenas_insertar_usuario on public.resenas
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and estado = 'pendiente'
    and moderado_en is null
    and exists (
      select 1 from public.negocios n
      where n.id = resenas.negocio_id
        and n.estado = 'publicado' and n.autorizado_por_dueno = true
    )
  );
create policy resenas_borrar_propias on public.resenas
  for delete to authenticated
  using (user_id = (select auth.uid()));
create policy resenas_admin on public.resenas
  for all to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));

-- rutas ---------------------------------------------------------------------
create policy rutas_lectura_publica on public.rutas
  for select to anon, authenticated
  using (publicada = true);
create policy rutas_admin on public.rutas
  for all to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));

-- paradas_ruta --------------------------------------------------------------
create policy paradas_lectura_publica on public.paradas_ruta
  for select to anon, authenticated
  using (
    exists (select 1 from public.rutas r
            where r.id = paradas_ruta.ruta_id and r.publicada = true)
    and exists (select 1 from public.negocios n
                where n.id = paradas_ruta.negocio_id
                  and n.estado = 'publicado' and n.autorizado_por_dueno = true)
  );
create policy paradas_admin on public.paradas_ruta
  for all to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));

-- sugerencias ---------------------------------------------------------------
-- Cualquiera (incluso anónimo) puede insertar; nadie excepto admin puede leer.
-- OJO frontend: insertar SIN .select() (anon no tiene permiso de lectura).
create policy sugerencias_insertar_publico on public.sugerencias
  for insert to anon, authenticated
  with check (
    estado = 'nueva'
    and (user_id is null or user_id = (select auth.uid()))
  );
create policy sugerencias_admin on public.sugerencias
  for all to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));

-- =============================================================================
-- 14. Permisos explícitos (no depender de los privilegios por defecto)
-- =============================================================================
grant usage on schema public to anon, authenticated;

grant select on public.categorias, public.negocios, public.horarios, public.fotos,
                public.resenas, public.rutas, public.paradas_ruta
  to anon, authenticated;

grant insert, update, delete on public.categorias, public.negocios, public.horarios,
                                public.fotos, public.resenas, public.rutas,
                                public.paradas_ruta, public.sugerencias
  to authenticated;               -- RLS decide quién (admin / dueño de la fila)

grant select on public.perfiles, public.sugerencias to authenticated;
grant update, delete on public.perfiles to authenticated;   -- solo admin vía RLS
grant insert on public.sugerencias to anon;

-- negocios_notas: Supabase da privilegios por defecto en tablas nuevas; se
-- quitan todos y anon se queda SIN NADA. authenticated pasa, pero RLS = solo admin.
revoke all on public.negocios_notas from public, anon, authenticated;
grant select, insert, update, delete on public.negocios_notas to authenticated;

grant usage on all sequences in schema public to authenticated;

grant execute on function public.es_admin()                                  to anon, authenticated;
grant execute on function public.abierto_en(uuid, timestamptz)               to anon, authenticated;
grant execute on function public.calificacion_promedio(public.negocios)      to anon, authenticated;
grant execute on function public.total_resenas(public.negocios)              to anon, authenticated;
grant execute on function public.negocios_cercanos(double precision, double precision, integer, text)
  to anon, authenticated;
revoke execute on function public.crear_perfil() from public, anon, authenticated;

-- =============================================================================
-- 15. Storage (fotos)
-- =============================================================================
-- fotos-moderacion: PRIVADO. Aquí suben los usuarios, en '{user_id}/{uuid}.webp'.
-- fotos-publicas:   PÚBLICO (URL directa por CDN, sin firmar). Solo admin escribe.
-- El cliente comprime a WebP ≤ 1280 px antes de subir (las transformaciones de
-- imagen de Supabase no están en el plan gratis). Re-codificar en canvas
-- elimina EXIF/GPS.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('fotos-moderacion', 'fotos-moderacion', false, 2097152, array['image/webp', 'image/jpeg']),
  ('fotos-publicas',   'fotos-publicas',   true,  2097152, array['image/webp', 'image/jpeg'])
on conflict (id) do nothing;

-- Usuario autenticado: sube solo a su carpeta en fotos-moderacion.
create policy storage_moderacion_subir_propia on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'fotos-moderacion'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Admin: todo en ambos buckets (ver pendientes, mover, borrar).
create policy storage_admin on storage.objects
  for all to authenticated
  using (bucket_id in ('fotos-moderacion', 'fotos-publicas') and (select public.es_admin()))
  with check (bucket_id in ('fotos-moderacion', 'fotos-publicas') and (select public.es_admin()));
-- La lectura de fotos-publicas no necesita política: el bucket es público.

-- =============================================================================
-- 16. Seed: categorías iniciales
-- =============================================================================
insert into public.categorias (slug, nombre, emoji, orden) values
  ('asada',                 'Asada',                  '🥩', 10),
  ('tacos',                 'Tacos',                  '🌮', 20),
  ('tortas',                'Tortas',                 '🥪', 30),
  ('mariscos',              'Mariscos',               '🦐', 40),
  ('hot-dogs',              'Hot dogs',               '🌭', 50),
  ('birria',                'Birria',                 '🍲', 60),
  ('elotes-y-snacks',       'Elotes y snacks',        '🌽', 70),
  ('comida-china-mexicana', 'Comida china-mexicana',  '🥡', 80),
  ('postres',               'Postres',                '🍨', 90),
  ('otros',                 'Otros',                  '🍽️', 999)
on conflict (slug) do update
  set nombre = excluded.nombre, emoji = excluded.emoji, orden = excluded.orden;

-- Primer admin (ejecutar a mano después de que el autor inicie sesión una vez):
-- update public.perfiles set es_admin = true
--  where id = (select id from auth.users where email = 'TU_CORREO@ejemplo.com');
