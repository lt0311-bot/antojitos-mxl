import type { Metadata } from 'next';
import Link from 'next/link';
import { getRutas } from '@/lib/datos';

export const revalidate = 3600;
export const metadata: Metadata = { title: 'Rutas – Antojitos MXL' };

export default async function Rutas() {
  const rutas = await getRutas();
  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <h1 className="text-3xl font-extrabold">Rutas para antojarse</h1>
      <p className="mt-1 text-lg">Recorridos armados por paradas. Escoge una y ándale.</p>
      {rutas.length === 0 && <p className="mt-4 text-lg">Pronto habrá rutas por aquí.</p>}
      <ul className="mt-4 space-y-3">
        {rutas.map((r) => (
          <li key={r.id}>
            <Link
              href={`/rutas/${r.slug}`}
              className="block rounded-lg border-2 border-tinta bg-white p-4 hover:bg-amber-100"
              style={{ borderLeftWidth: 12, borderLeftColor: r.color }}
            >
              <span className="block text-xl font-extrabold">{r.nombre}</span>
              {r.descripcion && <span className="mt-1 block text-lg">{r.descripcion}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
