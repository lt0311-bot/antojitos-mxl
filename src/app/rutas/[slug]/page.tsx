import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import Abierto from '@/components/Abierto';
import MapaDinamico from '@/components/MapaDinamico';
import { getRutaDetalle } from '@/lib/datos';

export const revalidate = 3600;

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const r = await getRutaDetalle(slug);
  return { title: r ? `${r.nombre} – Antojitos MXL` : 'Ruta no encontrada' };
}

export default async function DetalleRuta({ params }: Props) {
  const { slug } = await params;
  const ruta = await getRutaDetalle(slug);
  if (!ruta) notFound();

  // Se omiten paradas cuyo negocio ya no es visible (contratos.md P6)
  const paradas = ruta.paradas_ruta.filter((p) => p.negocio !== null).sort((a, b) => a.orden - b.orden);

  const puntos = paradas.map((p, i) => ({
    id: p.negocio!.id,
    lat: p.negocio!.lat,
    lng: p.negocio!.lng,
    numero: i + 1,
    titulo: p.negocio!.nombre,
    subtitulo: p.nota ?? undefined,
    href: `/negocio/${p.negocio!.slug}`,
  }));

  // trazado viene como [lng, lat]; Leaflet usa [lat, lng]. Sin trazado: línea recta entre paradas.
  const linea: [number, number][] = ruta.trazado
    ? ruta.trazado.coordinates.map(([lng, lat]) => [lat, lng])
    : puntos.map((p) => [p.lat, p.lng]);

  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <Link href="/rutas" className="font-bold underline">
        ← Todas las rutas
      </Link>
      <h1 className="mt-2 text-3xl font-extrabold">{ruta.nombre}</h1>
      {ruta.descripcion && <p className="mt-1 text-lg">{ruta.descripcion}</p>}

      <div className="mt-4 h-[50vh] min-h-[300px] overflow-hidden rounded-lg border-2 border-tinta">
        <MapaDinamico puntos={puntos} linea={linea} color={ruta.color} ajustar />
      </div>

      <ol className="mt-5 space-y-3">
        {paradas.map((p, i) => (
          <li key={p.negocio!.id} className="flex gap-3 rounded-lg border-2 border-tinta bg-white p-3">
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xl font-extrabold text-white"
              style={{ backgroundColor: ruta.color }}
              aria-hidden="true"
            >
              {i + 1}
            </span>
            <div className="min-w-0 flex-1">
              <Link href={`/negocio/${p.negocio!.slug}`} className="text-lg font-extrabold underline">
                <span aria-hidden="true">{p.negocio!.categoria.emoji}</span> {p.negocio!.nombre}
              </Link>
              <p className="text-sm">{p.negocio!.colonia ?? 'Mexicali'}</p>
              {p.nota && <p className="mt-1 text-lg">{p.nota}</p>}
              <p className="mt-1">
                <Abierto horarios={p.negocio!.horarios} />
              </p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
