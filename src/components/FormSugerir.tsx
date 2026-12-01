'use client';
import { useEffect, useRef, useState } from 'react';
import { enviarSugerencia, MENSAJE_ERROR } from '@/lib/datos';
import type { Categoria, SugerenciaNueva } from '@/lib/types';

const campo = 'w-full rounded-lg border-2 border-tinta bg-white px-3 py-3 text-lg';

const valor = (f: FormData, k: string) => String(f.get(k) ?? '').trim();

export default function FormSugerir({
  categorias,
  negocioId,
  negocioNombre,
}: {
  categorias: Categoria[];
  negocioId?: string;
  negocioNombre?: string;
}) {
  const [baja, setBaja] = useState(Boolean(negocioId));
  const [estado, setEstado] = useState<'idle' | 'enviando' | 'ok' | 'error'>('idle');
  const [espera, setEspera] = useState(0);
  const temporizador = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(
    () => () => {
      if (temporizador.current) clearInterval(temporizador.current);
    },
    [],
  );

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    if (f.get('sitio_web')) return; // honeypot: un bot llenó el campo oculto
    const catId = Number(f.get('categoria'));
    const payload: SugerenciaNueva = {
      tipo: baja ? 'baja' : 'nuevo_negocio',
      ...(negocioId && { negocio_id: negocioId }),
      nombre_negocio: valor(f, 'nombre').slice(0, 120),
      ...(!baja && catId > 0 && { categoria_id: catId }),
      ...(valor(f, 'descripcion') && { descripcion: valor(f, 'descripcion').slice(0, 1000) }),
      ...(valor(f, 'referencia') && { referencia: valor(f, 'referencia').slice(0, 300) }),
      ...(valor(f, 'contacto') && { contacto: valor(f, 'contacto').slice(0, 120) }),
    };
    setEstado('enviando');
    try {
      await enviarSugerencia(payload);
      setEstado('ok');
      form.reset();
      setEspera(30);
      temporizador.current = setInterval(() => {
        setEspera((s) => {
          if (s <= 1 && temporizador.current) clearInterval(temporizador.current);
          return Math.max(0, s - 1);
        });
      }, 1000);
    } catch {
      setEstado('error');
    }
  }

  return (
    <form onSubmit={enviar} className="relative space-y-4">
      <label className="flex items-start gap-3 rounded-lg border-2 border-tinta bg-amber-100 p-3 text-lg font-bold">
        <input type="checkbox" checked={baja} onChange={(e) => setBaja(e.target.checked)} className="mt-1 h-6 w-6 accent-chile" />
        <span>Soy el dueño y quiero que me quiten</span>
      </label>

      <label className="block">
        <span className="mb-1 block font-bold">{baja ? 'Nombre del negocio que quieres quitar' : 'Nombre del negocio'}</span>
        <input name="nombre" required maxLength={120} className={campo} defaultValue={negocioNombre} />
      </label>

      {!baja && (
        <label className="block">
          <span className="mb-1 block font-bold">¿Qué venden?</span>
          <select name="categoria" className={campo} defaultValue="">
            <option value="">No sé / otro</option>
            {categorias.map((c) => (
              <option key={c.id} value={c.id}>
                {c.emoji} {c.nombre}
              </option>
            ))}
          </select>
        </label>
      )}

      <label className="block">
        <span className="mb-1 block font-bold">{baja ? 'Cuéntanos más (opcional)' : 'Descripción (opcional)'}</span>
        <textarea name="descripcion" maxLength={1000} rows={3} className={campo} />
      </label>

      <label className="block">
        <span className="mb-1 block font-bold">¿Dónde está? Calle, colonia o referencia</span>
        <input name="referencia" maxLength={300} className={campo} />
      </label>

      <label className="block">
        <span className="mb-1 block font-bold">Tu contacto (opcional)</span>
        <input name="contacto" maxLength={120} className={campo} placeholder="WhatsApp o correo" />
      </label>

      {/* Honeypot anti-spam: oculto para personas */}
      <div aria-hidden="true" className="absolute -left-[9999px]">
        <label>
          No llenar este campo
          <input name="sitio_web" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      {estado === 'ok' && (
        <p role="status" className="rounded-lg bg-green-100 p-3 text-lg font-semibold">
          ¡Gracias! Lo vamos a revisar. Nada se publica sin permiso del dueño.
        </p>
      )}
      {estado === 'error' && (
        <p role="alert" className="rounded-lg bg-red-100 p-3 font-semibold">
          {MENSAJE_ERROR}
        </p>
      )}

      <button
        type="submit"
        disabled={estado === 'enviando' || espera > 0}
        className="rounded-lg bg-chile px-6 py-3 text-lg font-extrabold text-white disabled:opacity-60"
      >
        {espera > 0 ? `Enviado (espera ${espera} s)` : 'Enviar'}
      </button>
    </form>
  );
}
