'use client';

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto max-w-xl px-4 py-10 text-center" role="alert">
      <h1 className="text-3xl font-extrabold">Se nos cayó el comal</h1>
      <p className="mt-3 text-lg">Intenta de nuevo en un momentito.</p>
      <button type="button" onClick={reset} className="mt-5 rounded-lg bg-chile px-6 py-3 text-lg font-extrabold text-white">
        Reintentar
      </button>
    </div>
  );
}
