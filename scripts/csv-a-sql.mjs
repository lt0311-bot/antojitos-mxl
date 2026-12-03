#!/usr/bin/env node
// Convierte data/negocios.csv en INSERTs SQL para Supabase (Node 22, sin dependencias).
//
// Uso:
//   node scripts/csv-a-sql.mjs [entrada.csv] [salida.sql]
// Por defecto: data/negocios.csv -> data/negocios.sql
// Prueba con la plantilla:
//   node scripts/csv-a-sql.mjs data/negocios.plantilla.csv data/negocios.plantilla.sql
//
// Columnas: nombre, categoria, lat, lng, colonia, referencia (opcional), horario, dias, precio_rango,
//   whatsapp, facebook, acepta_tarjeta, permiso_fotos, notas, autorizado
//   - horario: "HH:MM-HH:MM" (24 h); varios turnos separados por ";" -> "09:00-14:00;18:00-24:00".
//              Si cierra <= abre cruza medianoche (20:00-02:00). "00:00" al cierre = 24:00.
//   - dias: "lun,mar,mie,jue,vie,sab,dom", rangos "lun-vie" o "todos".
//   - autorizado: si/no. Solo "si" deja el negocio publicado (autorizado_por_dueno = true);
//                 cualquier otra cosa lo deja pendiente y NO se publica.
//   - permiso_fotos y notas son informativas (notas va a la tabla privada negocios_notas).

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const entrada = resolve(process.argv[2] ?? `${raiz}/data/negocios.csv`);
const salida = resolve(process.argv[3] ?? `${raiz}/data/negocios.sql`);

const advertencias = [];
const avisa = (fila, msg) => advertencias.push(`Fila ${fila}: ${msg}`);

// ---------- CSV (comillas dobles, comas y saltos de línea dentro de comillas) ----------
function parseCsv(texto) {
  if (texto.charCodeAt(0) === 0xfeff) texto = texto.slice(1);
  const filas = [];
  let fila = [];
  let campo = '';
  let enComillas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (enComillas) {
      if (c === '"' && texto[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') enComillas = false;
      else campo += c;
    } else if (c === '"') enComillas = true;
    else if (c === ',') { fila.push(campo); campo = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && texto[i + 1] === '\n') i++;
      fila.push(campo); campo = '';
      if (fila.some((x) => x.trim() !== '')) filas.push(fila);
      fila = [];
    } else campo += c;
  }
  fila.push(campo);
  if (fila.some((x) => x.trim() !== '')) filas.push(fila);
  return filas;
}

// ---------- Utilidades ----------
const sinAcentos = (s) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '');
const slugify = (s) =>
  sinAcentos(s).toLowerCase().replace(/&/g, ' y ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const esc = (s) => `'${String(s).replace(/'/g, "''")}'`;     // escapa comillas simples
const sqlTxt = (s) => (s ? esc(s) : 'null');
const siNo = (s) => {
  const v = sinAcentos(String(s ?? '')).trim().toLowerCase();
  if (['si', 's', 'yes', 'true', '1'].includes(v)) return true;
  if (['no', 'n', 'false', '0'].includes(v)) return false;
  return null;
};

const DIAS = { dom: 0, lun: 1, mar: 2, mie: 3, jue: 4, vie: 5, sab: 6 };
const CATEGORIAS = [
  'asada', 'tacos', 'tortas', 'mariscos', 'hot-dogs', 'birria',
  'elotes-y-snacks', 'comida-china-mexicana', 'postres', 'otros',
];

function parseDias(txt, fila) {
  const t = sinAcentos(txt).toLowerCase().trim();
  if (!t) return [];
  if (t === 'todos' || t === 'diario' || t === 'todos los dias') return [0, 1, 2, 3, 4, 5, 6];
  const set = new Set();
  for (const parte of t.split(/[,;\s]+/).filter(Boolean)) {
    const [a, b] = parte.split('-').map((x) => DIAS[x.slice(0, 3)]);
    if (parte.includes('-')) {
      if (a === undefined || b === undefined) { avisa(fila, `días no reconocidos: "${parte}"`); continue; }
      for (let d = a; ; d = (d + 1) % 7) { set.add(d); if (d === b) break; }
    } else {
      const d = DIAS[parte.slice(0, 3)];
      if (d === undefined) avisa(fila, `día no reconocido: "${parte}"`); else set.add(d);
    }
  }
  return [...set].sort();
}

function parseHora(h) {
  const m = /^(\d{1,2}):?(\d{2})?$/.exec(h.trim());
  if (!m) return null;
  const hh = Number(m[1]);
  const mm = Number(m[2] ?? 0);
  if (mm > 59 || hh > 24 || (hh === 24 && mm !== 0)) return null;
  return [hh, mm];
}
const fmt = ([h, m]) => `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;

function parseTurnos(txt, fila) {
  const turnos = [];
  for (const parte of txt.split(';').map((x) => x.trim()).filter(Boolean)) {
    const [a, b] = parte.split('-').map((x) => parseHora(x ?? ''));
    if (!a || !b) { avisa(fila, `horario no reconocido: "${parte}" (usa HH:MM-HH:MM)`); continue; }
    let abre = a;
    if (abre[0] === 24) abre = [0, 0];
    let cierra = b;
    if (cierra[0] === 0 && cierra[1] === 0 && fmt(abre) !== '00:00') cierra = [24, 0]; // "hasta 00:00" = medianoche
    if (fmt(abre) === fmt(cierra)) { avisa(fila, `turno vacío ignorado: "${parte}"`); continue; }
    turnos.push([fmt(abre), fmt(cierra)]);
  }
  return turnos;
}

// ---------- Main ----------
const filas = parseCsv(readFileSync(entrada, 'utf8'));
if (filas.length === 0) { console.error('El CSV está vacío.'); process.exit(1); }
const cols = filas[0].map((c) => sinAcentos(c).trim().toLowerCase());
for (const req of ['nombre', 'categoria', 'lat', 'lng']) {
  if (!cols.includes(req)) { console.error(`Falta la columna obligatoria "${req}".`); process.exit(1); }
}
if (!cols.includes('autorizado')) {
  console.warn('Aviso: no hay columna "autorizado"; todos los negocios quedarán PENDIENTES (sin publicar).');
}

const usados = new Set();
const bloques = [];
let publicados = 0;
let pendientes = 0;

filas.slice(1).forEach((valores, idx) => {
  const n = idx + 2; // número de fila en el archivo (encabezado = 1)
  const r = Object.fromEntries(cols.map((c, i) => [c, (valores[i] ?? '').trim()]));
  if (!r.nombre) { avisa(n, 'sin nombre, se omite'); return; }

  const lat = Number(r.lat);
  const lng = Number(r.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < 31.5 || lat > 33 || lng < -116.5 || lng > -114.5) {
    avisa(n, `"${r.nombre}": coordenadas inválidas o fuera del valle de Mexicali, se omite`);
    return;
  }

  let catSlug = slugify(r.categoria);
  if (!CATEGORIAS.includes(catSlug)) {
    if (r.categoria) avisa(n, `categoría "${r.categoria}" no existe, se usa "otros"`);
    catSlug = 'otros';
  }

  let slug = slugify(r.nombre) || `negocio-${n}`;
  for (let k = 2; usados.has(slug); k++) slug = `${slugify(r.nombre)}-${k}`;
  usados.add(slug);

  const precioTxt = /^\$+$/.test(r.precio_rango) ? String(r.precio_rango.length) : r.precio_rango;
  let precio = precioTxt ? Number(precioTxt) : null;
  if (precio !== null && ![1, 2, 3].includes(precio)) { avisa(n, `precio_rango "${r.precio_rango}" inválido, se deja vacío`); precio = null; }

  let wa = r.whatsapp.replace(/\D/g, '');
  if (wa.length === 10) wa = `52${wa}`;
  if (wa && !/^52\d{10}$/.test(wa)) { avisa(n, `whatsapp "${r.whatsapp}" no es 52 + 10 dígitos, se deja vacío`); wa = ''; }

  let fb = r.facebook;
  if (fb && !/^https:\/\/(www\.|m\.)?facebook\.com\//.test(fb)) { avisa(n, `facebook "${fb}" no es una URL https de facebook.com, se deja vacío`); fb = ''; }

  const tarjeta = siNo(r.acepta_tarjeta);
  const autorizado = siNo(r.autorizado) === true;
  if (r.permiso_fotos && siNo(r.permiso_fotos) !== true) avisa(n, `"${r.nombre}": sin permiso de fotos, no subas fotos de este negocio`);

  const turnos = parseTurnos(r.horario, n);
  const dias = parseDias(r.dias, n);
  if ((turnos.length > 0) !== (dias.length > 0)) avisa(n, `"${r.nombre}": horario y días deben ir juntos, se omiten horarios`);

  const nota = [r.notas].filter(Boolean).join(' ').slice(0, 300);
  const lineas = [];
  lineas.push(`-- Fila ${n}: ${r.nombre.replace(/[\r\n]+/g, ' ')}`);
  lineas.push(
    'insert into public.negocios (slug, nombre, categoria_id, lat, lng, colonia, referencia, rango_precio, whatsapp, facebook, acepta_tarjeta, estado, autorizado_por_dueno, fecha_autorizacion)\n' +
    `select ${esc(slug)}, ${esc(r.nombre.slice(0, 120))}, c.id, ${lat}, ${lng}, ${sqlTxt(r.colonia.slice(0, 80))}, ${sqlTxt((r.referencia ?? '').slice(0, 200))}, ${precio ?? 'null'}, ${sqlTxt(wa)}, ${sqlTxt(fb)}, ${tarjeta === null ? 'null' : tarjeta}, ` +
    `${autorizado ? "'publicado'" : "'pendiente'"}, ${autorizado}, ${autorizado ? 'now()' : 'null'}\n` +
    `from public.categorias c where c.slug = ${esc(catSlug)}\n` +
    'on conflict (slug) do nothing;'
  );
  if (nota.trim()) {
    // Nota interna (quién/cómo autorizó): tabla privada, solo admin la lee.
    lineas.push(
      'insert into public.negocios_notas (negocio_id, nota_autorizacion)\n' +
      `select n.id, ${esc(nota.trim())} from public.negocios n where n.slug = ${esc(slug)}\n` +
      'on conflict (negocio_id) do nothing;'
    );
  }
  if (turnos.length > 0 && dias.length > 0) {
    const valores = dias.flatMap((d) => turnos.map(([a, c]) => `(${d}, '${a}', '${c}')`)).join(', ');
    lineas.push(
      'insert into public.horarios (negocio_id, dia, abre, cierra)\n' +
      `select n.id, v.dia::smallint, v.abre::time, v.cierra::time\n` +
      `from public.negocios n cross join (values ${valores}) as v(dia, abre, cierra)\n` +
      `where n.slug = ${esc(slug)}\n` +
      'on conflict (negocio_id, dia, abre) do nothing;'
    );
  }
  bloques.push(lineas.join('\n'));
  if (autorizado) publicados++; else pendientes++;
});

const encabezado =
  `-- Generado por scripts/csv-a-sql.mjs a partir de ${entrada.replace(raiz, '.').replace(/\\/g, '/')}\n` +
  '-- Pegar en el SQL Editor de Supabase. Es seguro repetirlo: usa "on conflict do nothing".\n' +
  '-- Solo se publican los negocios con autorizado = si.\n';
writeFileSync(salida, `${encabezado}begin;\n\n${bloques.join('\n\n')}\n\ncommit;\n`, 'utf8');

console.log(`Listo: ${bloques.length} negocios (${publicados} publicados, ${pendientes} pendientes) -> ${salida}`);
if (advertencias.length) {
  console.log(`\nAdvertencias (${advertencias.length}):`);
  for (const a of advertencias) console.log(`  - ${a}`);
}
