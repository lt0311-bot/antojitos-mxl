-- =============================================================================
-- Antojitos MXL — Migración: notas de autorización privadas
-- Problema: `negocios.nota_autorizacion` (quién/cómo autorizó el dueño; dato
-- personal interno) se podía leer con la llave publishable, porque `anon` tiene
-- `select` sobre toda la tabla `negocios` y RLS solo filtra renglones, no columnas.
-- No usamos grants por columna: romperían los campos calculados de PostgREST
-- (`calificacion_promedio(n public.negocios)` recibe el renglón completo).
-- Solución: mover la nota a una tabla aparte, `negocios_notas` (1 a 1 con
-- negocios), que solo los admins pueden leer o escribir.
--
-- Ejecutar UNA vez, después de 20261109120000_inicial.sql. Va dentro de una
-- transacción: si algo falla (o si se corre dos veces), no cambia nada.
-- =============================================================================
begin;

-- 1. Tabla nueva ---------------------------------------------------------------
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

-- 2. Copiar las notas que ya existían (sin las vacías) ------------------------
insert into public.negocios_notas (negocio_id, nota_autorizacion)
select n.id, btrim(n.nota_autorizacion)
from public.negocios n
where n.nota_autorizacion is not null
  and btrim(n.nota_autorizacion) <> ''
on conflict (negocio_id) do nothing;

-- 3. Quitar la columna expuesta -----------------------------------------------
alter table public.negocios drop column nota_autorizacion;

-- 4. Seguridad: solo admin ----------------------------------------------------
alter table public.negocios_notas enable row level security;

create policy negocios_notas_admin on public.negocios_notas
  for all to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));

-- Supabase da privilegios por defecto a anon/authenticated en tablas nuevas:
-- los quitamos todos y damos solo lo necesario. anon: NADA.
revoke all on public.negocios_notas from public, anon, authenticated;
grant select, insert, update, delete on public.negocios_notas to authenticated;  -- RLS: solo admin

-- Refresca el caché de esquema de la API (PostgREST).
notify pgrst, 'reload schema';

commit;
