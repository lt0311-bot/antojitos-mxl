// Llamadas del panel /admin (docs/contratos.md §3.4). Solo funcionan con una sesión de admin:
// la seguridad real está en RLS (public.es_admin()); este archivo no decide permisos.
import type { SupabaseClient } from '@supabase/supabase-js';
import { MENSAJE_ERROR } from './datos';
import { getSupabase } from './supabase';
import type {
  EstadoNegocio,
  FotoPendiente,
  NegocioFila,
  ResenaPendiente,
  ResumenAdmin,
  Sugerencia,
} from './types';

function fallo(error: unknown): never {
  console.error(error);
  throw new Error(MENSAJE_ERROR);
}

function sb(): SupabaseClient {
  const cliente = getSupabase();
  if (!cliente) throw new Error('El panel necesita Supabase (no funciona en modo demostración).');
  return cliente;
}

const ahora = () => new Date().toISOString();

// ---------- A4 ----------
export async function esAdmin(): Promise<boolean> {
  const { data, error } = await sb().rpc('es_admin');
  if (error) fallo(error);
  return data === true;
}

/** Cuántas cosas esperan revisión (para los contadores de las pestañas). */
export async function getResumen(): Promise<ResumenAdmin> {
  const contar = (tabla: string, columna: string, valor: string) =>
    sb().from(tabla).select('id', { count: 'exact', head: true }).eq(columna, valor);
  const [r, f, s, n] = await Promise.all([
    contar('resenas', 'estado', 'pendiente'),
    contar('fotos', 'estado', 'pendiente'),
    contar('sugerencias', 'estado', 'nueva'),
    contar('negocios', 'estado', 'pendiente'),
  ]);
  const error = r.error ?? f.error ?? s.error ?? n.error;
  if (error) fallo(error);
  return { resenas: r.count ?? 0, fotos: f.count ?? 0, sugerencias: s.count ?? 0, negociosPendientes: n.count ?? 0 };
}

// ---------- D8 ----------
export async function getResenasPendientes(): Promise<ResenaPendiente[]> {
  const { data, error } = await sb()
    .from('resenas')
    .select('id, negocio_id, calificacion, texto, autor_alias, creado_en, estado, negocio:negocios ( nombre, slug )')
    .eq('estado', 'pendiente')
    .order('creado_en');
  if (error) fallo(error);
  return (data ?? []) as unknown as ResenaPendiente[];
}

export async function moderarResena(id: string, estado: 'aprobada' | 'rechazada'): Promise<void> {
  const { error } = await sb().from('resenas').update({ estado, moderado_en: ahora() }).eq('id', id);
  if (error) fallo(error);
}

// ---------- D4-D6 ----------
export type FotoConVista = FotoPendiente & { url: string | null };

export async function getFotosPendientes(): Promise<FotoConVista[]> {
  const cliente = sb();
  const { data, error } = await cliente
    .from('fotos')
    .select('id, negocio_id, resena_id, storage_path, creado_en, negocio:negocios ( nombre, slug )')
    .eq('estado', 'pendiente')
    .order('creado_en');
  if (error) fallo(error);
  const fotos = (data ?? []) as unknown as FotoPendiente[];
  if (fotos.length === 0) return [];
  // Vista previa con URL firmada (el bucket fotos-moderacion es privado). Vence en 1 hora.
  const { data: firmadas } = await cliente.storage
    .from('fotos-moderacion')
    .createSignedUrls(fotos.map((f) => f.storage_path), 3600);
  const porRuta = new Map((firmadas ?? []).map((u) => [u.path, u.signedUrl]));
  return fotos.map((f) => ({ ...f, url: porRuta.get(f.storage_path) ?? null }));
}

/** Solo llamar después de que el admin confirmó: sin caras ni placas. */
export async function aprobarFoto(foto: FotoPendiente): Promise<void> {
  const cliente = sb();
  const ext = foto.storage_path.match(/\.(webp|jpe?g)$/i)?.[1].toLowerCase() ?? 'webp';
  const nuevo = `${foto.negocio_id}/${crypto.randomUUID()}.${ext}`;
  const mov = await cliente.storage
    .from('fotos-moderacion')
    .move(foto.storage_path, nuevo, { destinationBucket: 'fotos-publicas' });
  if (mov.error) fallo(mov.error);
  const { error } = await cliente
    .from('fotos')
    .update({ estado: 'aprobada', sin_rostros_verificado: true, storage_path: nuevo, moderado_en: ahora() })
    .eq('id', foto.id);
  if (error) {
    // Regresa el archivo a moderación para no dejar una foto pública sin registro aprobado.
    const reversa = await cliente.storage
      .from('fotos-publicas')
      .move(nuevo, foto.storage_path, { destinationBucket: 'fotos-moderacion' });
    if (reversa.error) {
      // No se ve en el sitio (sin_rostros_verificado sigue en false), pero hay que limpiarlo a mano.
      console.error('Foto quedó en fotos-publicas sin aprobar:', nuevo, reversa.error);
      throw new Error(`No se pudo aprobar la foto y quedó un archivo suelto en fotos-publicas (${nuevo}). Avísale al equipo técnico.`);
    }
    fallo(error);
  }
}

export async function rechazarFoto(foto: FotoPendiente): Promise<void> {
  const cliente = sb();
  const { error } = await cliente.from('fotos').update({ estado: 'rechazada', moderado_en: ahora() }).eq('id', foto.id);
  if (error) fallo(error);
  // Borra el archivo; si falla, sigue privado y ya está marcado como rechazado.
  const rm = await cliente.storage.from('fotos-moderacion').remove([foto.storage_path]);
  if (rm.error) console.error(rm.error);
}

// ---------- D9 ----------
export async function getSugerenciasNuevas(): Promise<Sugerencia[]> {
  const { data, error } = await sb().from('sugerencias').select('*').eq('estado', 'nueva').order('creado_en');
  if (error) fallo(error);
  return (data ?? []) as Sugerencia[];
}

export async function marcarSugerencia(id: string, estado: 'aceptada' | 'descartada'): Promise<void> {
  const { error } = await sb().from('sugerencias').update({ estado }).eq('id', id);
  if (error) fallo(error);
}

// ---------- D1 / D2 ----------
export async function getNegociosAdmin(): Promise<NegocioFila[]> {
  const { data, error } = await sb()
    .from('negocios')
    .select(
      'id, slug, nombre, colonia, estado, autorizado_por_dueno, fecha_autorizacion, creado_en, categoria:categorias ( slug, nombre, emoji ), notas:negocios_notas ( nota_autorizacion )',
    )
    .order('creado_en', { ascending: false });
  if (error) fallo(error);
  return (data ?? []) as unknown as NegocioFila[];
}

/**
 * Publica un negocio. Si aún no tenía autorización, se registra ahora con la nota de cómo/quién
 * autorizó (la BD rechaza publicar sin autorización).
 */
export async function publicarNegocio(n: NegocioFila, notaAutorizacion?: string): Promise<void> {
  const cliente = sb();
  const nota = notaAutorizacion?.trim().slice(0, 300);
  if (!n.autorizado_por_dueno && nota) {
    // La nota va primero (tabla privada negocios_notas): así no queda publicado sin registro de quién autorizó.
    const { error } = await cliente
      .from('negocios_notas')
      .upsert({ negocio_id: n.id, nota_autorizacion: nota }, { onConflict: 'negocio_id' });
    if (error) fallo(error);
  }
  const cambios = n.autorizado_por_dueno
    ? { estado: 'publicado' as const }
    : { estado: 'publicado' as const, autorizado_por_dueno: true, fecha_autorizacion: ahora() };
  const { error } = await cliente.from('negocios').update(cambios).eq('id', n.id);
  if (error) fallo(error);
}

export async function cambiarEstadoNegocio(id: string, estado: Exclude<EstadoNegocio, 'publicado'>): Promise<void> {
  const { error } = await sb().from('negocios').update({ estado }).eq('id', id);
  if (error) fallo(error);
}
