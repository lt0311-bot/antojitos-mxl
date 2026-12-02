// TODO: confirmar la URL real de Fiestalogía antes de publicar.
export const FIESTALOGIA_URL = 'https://fiestalogia.com';

export const MEXICALI_CENTRO = { lat: 32.6245, lng: -115.4523 };
export const RADIO_CIUDAD_M = 20000; // "todo Mexicali"
export const RADIO_CERCA_M = 3000; // "cerca de mí"
export const ZONA_HORARIA = 'America/Tijuana';

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
// Llave pública de Supabase. La nueva se llama "publishable" (sb_publishable_...);
// se acepta también el nombre viejo ANON_KEY. Nunca poner aquí la "secret".
// (Next.js solo inyecta NEXT_PUBLIC_* si se escriben literal, por eso van los dos.)
export const SUPABASE_ANON_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** true si faltan las variables de Supabase: la app usa datos ficticios locales. */
export const MODO_DEMO = !SUPABASE_URL || !SUPABASE_ANON_KEY;

/** URL pública de una foto aprobada (null en modo demo: se usa el emoji). */
export const fotoUrl = (storage_path: string): string | null =>
  MODO_DEMO ? null : `${SUPABASE_URL}/storage/v1/object/public/fotos-publicas/${storage_path}`;
