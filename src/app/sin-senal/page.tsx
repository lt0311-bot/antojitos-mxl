import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Sin señal – Antojitos MXL', robots: { index: false } };

// La guarda el service worker para mostrarla cuando no hay internet.
export default function SinSenal() {
  return (
    <div className="mx-auto max-w-xl px-4 py-10 text-center">
      <p className="text-5xl" aria-hidden="true">📵</p>
      <h1 className="mt-3 text-3xl font-extrabold">Se fue la señal</h1>
      <p className="mt-3 text-lg">
        No pudimos cargar esta página. Las que ya abriste antes siguen disponibles sin internet.
      </p>
      {/* <a> a propósito: recarga completa, para que el service worker vuelva a intentar con la red. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/" className="mt-5 inline-block rounded-lg bg-chile px-6 py-3 text-lg font-extrabold text-white">
        Reintentar
      </a>
    </div>
  );
}
