import Link from 'next/link';

export default function NoEncontrado() {
  return (
    <div className="mx-auto max-w-xl px-4 py-10 text-center">
      <h1 className="text-3xl font-extrabold">Aquí no hay tacos 😅</h1>
      <p className="mt-3 text-lg">No encontramos esa página.</p>
      <Link href="/" className="mt-5 inline-block rounded-lg bg-chile px-6 py-3 text-lg font-extrabold text-white">
        Volver al mapa
      </Link>
    </div>
  );
}
