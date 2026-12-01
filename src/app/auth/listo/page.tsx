import Link from 'next/link';

// supabase-js procesa el token del enlace mágico en el navegador (detectSessionInUrl).
export default function AuthListo() {
  return (
    <div className="mx-auto max-w-xl px-4 py-10 text-center">
      <h1 className="text-3xl font-extrabold">¡Listo, ya entraste!</h1>
      <p className="mt-3 text-lg">Ya puedes dejar tu reseña en cualquier negocio.</p>
      <Link href="/" className="mt-5 inline-block rounded-lg bg-chile px-6 py-3 text-lg font-extrabold text-white">
        Volver al mapa
      </Link>
    </div>
  );
}
