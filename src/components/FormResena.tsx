'use client';
import type { Session } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import { MODO_DEMO } from '@/lib/config';
import { alCambiarSesion, cerrarSesion, enviarResena, getSesion, iniciarSesion, MENSAJE_ERROR } from '@/lib/datos';
import type { Calificacion } from '@/lib/types';

const campo = 'w-full rounded-lg border-2 border-tinta bg-white px-3 py-3 text-lg';
const boton = 'rounded-lg bg-chile px-5 py-3 text-lg font-extrabold text-white disabled:opacity-60';

export default function FormResena({ negocioId }: { negocioId: string }) {
  const [sesion, setSesion] = useState<Session | null>(null);
  const [listo, setListo] = useState(false);
  const [email, setEmail] = useState('');
  const [enlaceEnviado, setEnlaceEnviado] = useState(false);
  const [calif, setCalif] = useState<Calificacion>(5);
  const [texto, setTexto] = useState('');
  const [alias, setAlias] = useState('');
  const [estado, setEstado] = useState<'idle' | 'enviando' | 'ok' | 'duplicada' | 'error'>('idle');

  useEffect(() => {
    getSesion().then((s) => {
      setSesion(s);
      setListo(true);
    });
    return alCambiarSesion(setSesion);
  }, []);

  async function pedirEnlace(e: React.FormEvent) {
    e.preventDefault();
    setEstado('enviando');
    try {
      await iniciarSesion(email.trim());
      setEnlaceEnviado(true);
      setEstado('idle');
    } catch {
      setEstado('error');
    }
  }

  async function mandar(e: React.FormEvent) {
    e.preventDefault();
    setEstado('enviando');
    try {
      const r = await enviarResena({
        negocio_id: negocioId,
        calificacion: calif,
        ...(texto.trim() && { texto: texto.trim() }),
        ...(alias.trim() && { autor_alias: alias.trim() }),
      });
      setEstado(r === 'duplicada' ? 'duplicada' : 'ok');
    } catch {
      setEstado('error');
    }
  }

  if (!listo) return null;

  const puedeEscribir = MODO_DEMO || sesion;
  const terminado = estado === 'ok' || estado === 'duplicada';

  return (
    <section aria-labelledby="titulo-resena" className="rounded-lg border-2 border-tinta bg-white p-4">
      <h2 id="titulo-resena" className="text-xl font-extrabold">
        Deja tu reseña
      </h2>

      {estado === 'ok' && (
        <p role="status" className="mt-3 rounded-lg bg-green-100 p-3 text-lg font-semibold">
          ¡Gracias! Tu reseña aparecerá cuando la revisemos.
          {MODO_DEMO && ' (En modo demostración no se guarda.)'}
        </p>
      )}
      {estado === 'duplicada' && (
        <p role="status" className="mt-3 rounded-lg bg-amber-100 p-3 text-lg font-semibold">
          Ya dejaste reseña aquí.
        </p>
      )}

      {!terminado && !puedeEscribir && (
        <form onSubmit={pedirEnlace} className="mt-3 space-y-3">
          <p>Para reseñar necesitas entrar con tu correo. Te mandamos un enlace, sin contraseñas.</p>
          {enlaceEnviado ? (
            <p role="status" className="rounded-lg bg-green-100 p-3 font-semibold">
              Listo, revisa tu correo y abre el enlace para entrar.
            </p>
          ) : (
            <>
              <label className="block">
                <span className="mb-1 block font-bold">Tu correo</span>
                <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={campo} autoComplete="email" />
              </label>
              <button type="submit" disabled={estado === 'enviando'} className={boton}>
                Mandarme el enlace
              </button>
            </>
          )}
        </form>
      )}

      {!terminado && puedeEscribir && (
        <form onSubmit={mandar} className="mt-3 space-y-3">
          <fieldset>
            <legend className="mb-1 font-bold">Calificación</legend>
            <div className="flex gap-2">
              {([1, 2, 3, 4, 5] as Calificacion[]).map((n) => (
                <label key={n} className="cursor-pointer">
                  <input type="radio" name="calif" value={n} checked={calif === n} onChange={() => setCalif(n)} className="peer sr-only" />
                  <span className="flex h-12 w-12 items-center justify-center rounded-lg border-2 border-tinta text-xl font-extrabold peer-checked:bg-maiz peer-focus-visible:outline-3">
                    {n}★
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <label className="block">
            <span className="mb-1 block font-bold">¿Qué te pareció? (opcional)</span>
            <textarea value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={500} rows={3} className={campo} />
          </label>
          <label className="block">
            <span className="mb-1 block font-bold">Cómo quieres que te llamemos (opcional)</span>
            <input value={alias} onChange={(e) => setAlias(e.target.value)} maxLength={40} className={campo} />
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" disabled={estado === 'enviando'} className={boton}>
              Enviar reseña
            </button>
            {sesion && (
              <button type="button" onClick={() => cerrarSesion()} className="font-bold underline">
                Cerrar sesión
              </button>
            )}
          </div>
        </form>
      )}

      {estado === 'error' && (
        <p role="alert" className="mt-3 rounded-lg bg-red-100 p-3 font-semibold">
          {MENSAJE_ERROR}
        </p>
      )}
    </section>
  );
}
