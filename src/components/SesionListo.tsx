'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { getSesion } from '@/lib/datos';

type Resultado = { estado: 'revisando' | 'listo' | 'fallo'; motivo?: string };

/** Lee el enlace mágico de la URL y dice si quedó una sesión guardada. */
async function revisarEnlace(): Promise<Resultado> {
  // Supabase manda el error en el hash (#error_code=...) o en la query (?error_code=...).
  const params = new URLSearchParams(window.location.hash.slice(1) || window.location.search);
  const error = params.get('error_code') ?? params.get('error');
  if (error) {
    return {
      estado: 'fallo',
      motivo: error === 'otp_expired'
        ? 'El enlace ya venció o ya se usó. Pide uno nuevo.'
        : 'El enlace no funcionó. Pide uno nuevo.',
    };
  }
  try {
    const sesion = await getSesion();
    if (!sesion) {
      return { estado: 'fallo', motivo: 'No encontramos tu sesión. Abre el enlace en el mismo navegador donde lo pediste.' };
    }
    // Quita el token de la barra de direcciones (no debe quedar en el historial).
    window.history.replaceState(null, '', window.location.pathname);
    return { estado: 'listo' };
  } catch {
    return { estado: 'fallo', motivo: 'Se nos cayó el comal. Intenta de nuevo.' };
  }
}

/**
 * Procesa el enlace mágico. Al crear el cliente de Supabase en el navegador, supabase-js lee el
 * token que viene en la URL (detectSessionInUrl) y guarda la sesión; getSesion() espera a que termine.
 * Sin este componente la página decía "ya entraste" pero la sesión nunca se guardaba.
 */
export default function SesionListo() {
  const [{ estado, motivo }, setResultado] = useState<Resultado>({ estado: 'revisando' });

  useEffect(() => {
    let vigente = true;
    revisarEnlace().then((r) => vigente && setResultado(r));
    return () => { vigente = false; };
  }, []);

  return (
    <div className="mx-auto max-w-xl px-4 py-10 text-center" aria-live="polite">
      {estado === 'revisando' && <h1 className="text-3xl font-extrabold">Revisando tu enlace…</h1>}
      {estado === 'listo' && (
        <>
          <h1 className="text-3xl font-extrabold">¡Listo, ya entraste!</h1>
          <p className="mt-3 text-lg">Ya puedes dejar tu reseña en cualquier negocio.</p>
        </>
      )}
      {estado === 'fallo' && (
        <>
          <h1 className="text-3xl font-extrabold">No pudimos iniciar tu sesión</h1>
          <p className="mt-3 text-lg">{motivo}</p>
        </>
      )}
      {estado !== 'revisando' && (
        <Link href="/" className="mt-5 inline-block rounded-lg bg-chile px-6 py-3 text-lg font-extrabold text-white">
          Volver al mapa
        </Link>
      )}
    </div>
  );
}
