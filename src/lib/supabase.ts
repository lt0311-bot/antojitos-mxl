import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { MODO_DEMO, SUPABASE_ANON_KEY, SUPABASE_URL } from './config';

let cliente: SupabaseClient | null = null;

/** Cliente único de Supabase. Devuelve null en modo demo. */
export function getSupabase(): SupabaseClient | null {
  if (MODO_DEMO) return null;
  if (!cliente) cliente = createClient(SUPABASE_URL!, SUPABASE_ANON_KEY!);
  return cliente;
}
