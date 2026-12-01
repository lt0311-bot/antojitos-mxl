// ÚNICO punto de acceso a datos. Aquí vive el cambio demo/real (MODO_DEMO).
// Las llamadas a Supabase son exactamente las de docs/contratos.md §3.
import type { Session } from '@supabase/supabase-js';
import { DEMO_CATEGORIAS, DEMO_NEGOCIOS, DEMO_RUTAS } from './demo-data';
import { estaAbierto } from './horario';
import { getSupabase } from './supabase';
import type {
  Categoria,
  Negocio,
  NegocioDetalle,
  ResenaNueva,
  Ruta,
  RutaDetalle,
  SugerenciaNueva,
} from './types';

export const MENSAJE_ERROR = 'Se nos cayó el comal, intenta de nuevo.';

function fallo(error: unknown): never {
  console.error(error);
  throw new Error(MENSAJE_ERROR);
}

function distanciaM(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const rad = (d: number) => (d * Math.PI) / 180;
  const a =
    Math.sin(rad(lat2 - lat1) / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lng2 - lng1) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

// ---------- P1 ----------
export async function getCategorias(): Promise<Categoria[]> {
  const sb = getSupabase();
  if (!sb) return DEMO_CATEGORIAS;
  const { data, error } = await sb.from('categorias').select('id, slug, nombre, emoji, orden').order('orden');
  if (error) fallo(error);
  return (data ?? []) as Categoria[];
}

// ---------- P2 ----------
export async function getNegociosCercanos(p: {
  lat: number;
  lng: number;
  radio_m: number;
  categoria_slug: string | null;
}): Promise<Negocio[]> {
  const sb = getSupabase();
  if (!sb) {
    return DEMO_NEGOCIOS.filter((n) => !p.categoria_slug || n.categoria.slug === p.categoria_slug)
      .map<Negocio>((n) => ({
        id: n.id,
        slug: n.slug,
        nombre: n.nombre,
        categoria_id: n.categoria.id,
        categoria_slug: n.categoria.slug,
        categoria_emoji: n.categoria.emoji,
        lat: n.lat,
        lng: n.lng,
        ubicacion_aproximada: n.ubicacion_aproximada,
        colonia: n.colonia,
        rango_precio: n.rango_precio,
        acepta_tarjeta: n.acepta_tarjeta,
        foto_portada: null,
        calificacion_promedio: n.calificacion_promedio,
        total_resenas: n.total_resenas,
        distancia_m: distanciaM(p.lat, p.lng, n.lat, n.lng),
        abierto_ahora: estaAbierto(n.horarios),
      }))
      .filter((n) => n.distancia_m <= Math.min(Math.max(p.radio_m, 100), 20000))
      .sort((a, b) => a.distancia_m - b.distancia_m);
  }
  const { data, error } = await sb.rpc('negocios_cercanos', {
    lat: p.lat,
    lng: p.lng,
    radio_m: p.radio_m,
    categoria_slug: p.categoria_slug,
  });
  if (error) fallo(error);
  return (data ?? []) as Negocio[];
}

// ---------- P3 ----------
export async function getNegocioDetalle(slug: string): Promise<NegocioDetalle | null> {
  const sb = getSupabase();
  if (!sb) return DEMO_NEGOCIOS.find((n) => n.slug === slug || n.id === slug) ?? null;
  const { data, error } = await sb
    .from('negocios')
    .select(
      `
    id, slug, nombre, descripcion, lat, lng, ubicacion_aproximada, referencia, colonia,
    rango_precio, whatsapp, facebook, acepta_tarjeta, actualizado_en,
    calificacion_promedio, total_resenas,
    categoria:categorias ( id, slug, nombre, emoji ),
    horarios ( dia, abre, cierra ),
    fotos ( id, storage_path, alt, es_portada, orden ),
    resenas ( id, calificacion, texto, autor_alias, creado_en )
  `,
    )
    .eq('slug', slug)
    .eq('estado', 'publicado')
    .eq('autorizado_por_dueno', true)
    .eq('fotos.estado', 'aprobada')
    .eq('fotos.sin_rostros_verificado', true)
    .eq('resenas.estado', 'aprobada')
    .order('es_portada', { referencedTable: 'fotos', ascending: false })
    .order('orden', { referencedTable: 'fotos' })
    .order('creado_en', { referencedTable: 'resenas', ascending: false })
    .limit(20, { referencedTable: 'resenas' })
    .maybeSingle();
  if (error) fallo(error);
  return data as unknown as NegocioDetalle | null;
}

// ---------- P5 ----------
export async function getRutas(): Promise<Ruta[]> {
  const sb = getSupabase();
  if (!sb) return DEMO_RUTAS.map(({ id, slug, nombre, descripcion, tema, color }) => ({ id, slug, nombre, descripcion, tema, color }));
  const { data, error } = await sb
    .from('rutas')
    .select('id, slug, nombre, descripcion, tema, color')
    .eq('publicada', true)
    .order('orden');
  if (error) fallo(error);
  return (data ?? []) as Ruta[];
}

// ---------- P6 ----------
export async function getRutaDetalle(slug: string): Promise<RutaDetalle | null> {
  const sb = getSupabase();
  if (!sb) return DEMO_RUTAS.find((r) => r.slug === slug) ?? null;
  const { data, error } = await sb
    .from('rutas')
    .select(
      `
    id, slug, nombre, descripcion, tema, color, trazado,
    paradas_ruta (
      orden, nota,
      negocio:negocios ( id, slug, nombre, lat, lng, ubicacion_aproximada, colonia,
        categoria:categorias ( slug, emoji ),
        horarios ( dia, abre, cierra ) )
    )
  `,
    )
    .eq('slug', slug)
    .eq('publicada', true)
    .order('orden', { referencedTable: 'paradas_ruta' })
    .maybeSingle();
  if (error) fallo(error);
  return data as unknown as RutaDetalle | null;
}

// ---------- P7 (SIN .select(): anon no puede leer sugerencias) ----------
export async function enviarSugerencia(payload: SugerenciaNueva): Promise<void> {
  const sb = getSupabase();
  if (!sb) return; // demo: no se guarda nada
  const { error } = await sb.from('sugerencias').insert(payload satisfies SugerenciaNueva);
  if (error) fallo(error);
}

// ---------- A1-A3 ----------
export async function iniciarSesion(email: string): Promise<void> {
  const sb = getSupabase();
  if (!sb) return;
  const { error } = await sb.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${window.location.origin}/auth/listo` },
  });
  if (error) fallo(error);
}

export async function getSesion(): Promise<Session | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const { data } = await sb.auth.getSession();
  return data.session;
}

/** Devuelve la función para cancelar la suscripción. */
export function alCambiarSesion(cb: (s: Session | null) => void): () => void {
  const sb = getSupabase();
  if (!sb) return () => {};
  const { data } = sb.auth.onAuthStateChange((_e, s) => cb(s));
  return () => data.subscription.unsubscribe();
}

export async function cerrarSesion(): Promise<void> {
  await getSupabase()?.auth.signOut();
}

// ---------- U1 ----------
/** Devuelve 'duplicada' si ya había reseña (23505), 'ok' en caso contrario. */
export async function enviarResena(nueva: ResenaNueva): Promise<'ok' | 'duplicada'> {
  const sb = getSupabase();
  if (!sb) return 'ok'; // demo: no se guarda nada
  const { error } = await sb
    .from('resenas')
    .insert(nueva satisfies ResenaNueva)
    .select('id')
    .single();
  if (error) {
    if (error.code === '23505') return 'duplicada';
    fallo(error);
  }
  return 'ok';
}
