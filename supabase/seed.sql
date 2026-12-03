-- =============================================================================
-- Antojitos MXL — Datos de DEMOSTRACIÓN (todo es ficticio)
-- Requiere haber corrido antes las migraciones 20261109120000_inicial.sql
-- (ahí ya van las categorías) y 20261202120000_notas_privadas.sql.
-- Se puede correr varias veces: borra y vuelve a crear solo los registros demo
-- (slugs que empiezan con 'demo-' y la ruta 'ruta-de-la-asada').
-- Para quitar los datos demo antes del lanzamiento:
--   delete from public.rutas    where slug = 'ruta-de-la-asada';
--   delete from public.negocios where slug like 'demo-%';
-- Sin fotos a propósito.
-- =============================================================================
begin;

delete from public.rutas    where slug = 'ruta-de-la-asada';
delete from public.negocios where slug like 'demo-%';

insert into public.negocios
  (slug, nombre, descripcion, categoria_id, lat, lng, ubicacion_aproximada, referencia,
   colonia, rango_precio, acepta_tarjeta, estado, autorizado_por_dueno,
   fecha_autorizacion)
select v.slug, v.nombre, v.descripcion, c.id, v.lat, v.lng, v.aprox, v.referencia,
       v.colonia, v.precio, v.tarjeta, 'publicado', true,
       now()
from (values
  ('demo-asadero-ejemplo',      'Demo – Asadero Ejemplo',
   'Negocio de demostración (ficticio). Carne asada al carbón.',
   'asada',    32.6520::float8, -115.4680::float8, false, 'Dato ficticio de demostración', 'Centro', 2::smallint, true),
  ('demo-carne-asada-muestra',  'Demo – Carne Asada La Muestra',
   'Negocio de demostración (ficticio). Tacos y tortas de asada.',
   'asada',    32.6380::float8, -115.4700::float8, false, 'Dato ficticio de demostración', 'Pueblo Nuevo', 1::smallint, false),
  ('demo-asada-nocturna',       'Demo – Asada Nocturna de Prueba',
   'Negocio de demostración (ficticio). Abre de noche, cierra de madrugada.',
   'asada',    32.6250::float8, -115.4550::float8, false, 'Dato ficticio de demostración', 'Centro Cívico', 2::smallint, null::boolean),
  ('demo-tacos-ejemplo',        'Demo – Tacos El Ejemplo',
   'Negocio de demostración (ficticio).',
   'tacos',    32.6310::float8, -115.4410::float8, false, 'Dato ficticio de demostración', 'Industrial', 1::smallint, false),
  ('demo-mariscos-de-prueba',   'Demo – Mariscos de Prueba',
   'Negocio de demostración (ficticio).',
   'mariscos', 32.6600::float8, -115.4300::float8, false, 'Dato ficticio de demostración', 'Zona Río', 3::smallint, true),
  ('demo-hot-dogs-ficticios',   'Demo – Hot Dogs Ficticios',
   'Negocio de demostración (ficticio). Ubicación aproximada para probar el círculo en el mapa.',
   'hot-dogs', 32.6450::float8, -115.4900::float8, true,  'Dato ficticio de demostración', 'Nueva', 1::smallint, false)
) as v(slug, nombre, descripcion, cat, lat, lng, aprox, referencia, colonia, precio, tarjeta)
join public.categorias c on c.slug = v.cat;

-- Nota interna de autorización (tabla privada, solo admin)
insert into public.negocios_notas (negocio_id, nota_autorizacion)
select n.id, 'DEMO ficticio: negocio inventado para pruebas'
from public.negocios n
where n.slug like 'demo-%';

-- Horarios (dia: 0 = domingo … 6 = sábado)
insert into public.horarios (negocio_id, dia, abre, cierra)
select n.id, h.dia::smallint, h.abre::time, h.cierra::time
from (values
  -- Asadero Ejemplo: martes a domingo 12:00–22:00
  ('demo-asadero-ejemplo', 2, '12:00', '22:00'), ('demo-asadero-ejemplo', 3, '12:00', '22:00'),
  ('demo-asadero-ejemplo', 4, '12:00', '22:00'), ('demo-asadero-ejemplo', 5, '12:00', '22:00'),
  ('demo-asadero-ejemplo', 6, '12:00', '22:00'), ('demo-asadero-ejemplo', 0, '12:00', '22:00'),
  -- Carne Asada La Muestra: todos los días en la mañana; viernes y sábado también de noche
  ('demo-carne-asada-muestra', 0, '09:00', '14:00'), ('demo-carne-asada-muestra', 1, '09:00', '14:00'),
  ('demo-carne-asada-muestra', 2, '09:00', '14:00'), ('demo-carne-asada-muestra', 3, '09:00', '14:00'),
  ('demo-carne-asada-muestra', 4, '09:00', '14:00'), ('demo-carne-asada-muestra', 5, '09:00', '14:00'),
  ('demo-carne-asada-muestra', 6, '09:00', '14:00'),
  ('demo-carne-asada-muestra', 5, '18:00', '24:00'), ('demo-carne-asada-muestra', 6, '18:00', '24:00'),
  -- Asada Nocturna: jueves a sábado 20:00–02:00 (cruza medianoche)
  ('demo-asada-nocturna', 4, '20:00', '02:00'), ('demo-asada-nocturna', 5, '20:00', '02:00'),
  ('demo-asada-nocturna', 6, '20:00', '02:00'),
  -- Tacos El Ejemplo: lunes a sábado 18:00–24:00
  ('demo-tacos-ejemplo', 1, '18:00', '24:00'), ('demo-tacos-ejemplo', 2, '18:00', '24:00'),
  ('demo-tacos-ejemplo', 3, '18:00', '24:00'), ('demo-tacos-ejemplo', 4, '18:00', '24:00'),
  ('demo-tacos-ejemplo', 5, '18:00', '24:00'), ('demo-tacos-ejemplo', 6, '18:00', '24:00'),
  -- Mariscos de Prueba: viernes a domingo 10:00–18:00
  ('demo-mariscos-de-prueba', 5, '10:00', '18:00'), ('demo-mariscos-de-prueba', 6, '10:00', '18:00'),
  ('demo-mariscos-de-prueba', 0, '10:00', '18:00'),
  -- Hot Dogs Ficticios: 24 horas los fines de semana, tardes entre semana
  ('demo-hot-dogs-ficticios', 6, '00:00', '24:00'), ('demo-hot-dogs-ficticios', 0, '00:00', '24:00'),
  ('demo-hot-dogs-ficticios', 1, '17:00', '23:00'), ('demo-hot-dogs-ficticios', 2, '17:00', '23:00'),
  ('demo-hot-dogs-ficticios', 3, '17:00', '23:00'), ('demo-hot-dogs-ficticios', 4, '17:00', '23:00'),
  ('demo-hot-dogs-ficticios', 5, '17:00', '23:00')
) as h(slug, dia, abre, cierra)
join public.negocios n on n.slug = h.slug;

-- Ruta demo con 3 paradas
insert into public.rutas (slug, nombre, descripcion, tema, color, publicada, orden)
values ('ruta-de-la-asada', 'Ruta de la asada (demo)',
        'Ruta de demostración con negocios ficticios: tres paradas de carne asada.',
        'asada', '#E4572E', true, 10);

insert into public.paradas_ruta (ruta_id, negocio_id, orden, nota)
select r.id, n.id, p.orden::smallint, p.nota
from (values
  ('demo-asadero-ejemplo',     1, 'Nota de demostración: empieza con unos tacos.'),
  ('demo-carne-asada-muestra', 2, 'Nota de demostración: pide la torta de asada.'),
  ('demo-asada-nocturna',      3, 'Nota de demostración: cierra la noche aquí.')
) as p(slug, orden, nota)
join public.negocios n on n.slug = p.slug
cross join public.rutas r
where r.slug = 'ruta-de-la-asada';

commit;
