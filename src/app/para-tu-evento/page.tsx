import type { Metadata } from 'next';
import { FIESTALOGIA_URL } from '@/lib/config';

export const metadata: Metadata = { title: 'Para tu evento – Antojitos MXL' };

export default function ParaTuEvento() {
  return (
    <div className="mx-auto max-w-xl px-4 py-6">
      <h1 className="text-3xl font-extrabold">Para tu evento 🎉</h1>
      <p className="mt-3 text-lg">
        ¿Organizas una fiesta, una boda o una reunión de la oficina? En Fiestalogía te ayudamos a armar tu evento, y ahí
        puedes encontrar opciones para que no falte la comida.
      </p>
      <a
        href={FIESTALOGIA_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-5 inline-block rounded-lg bg-chile px-6 py-3 text-lg font-extrabold text-white"
      >
        Ir a Fiestalogía
      </a>
      <p className="mt-6 text-sm">Antojitos MXL es gratis para los puestos y para ti, siempre.</p>
    </div>
  );
}
