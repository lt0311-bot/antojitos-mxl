import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import Abierto from '@/components/Abierto';
import Estrellas from '@/components/Estrellas';
import FormResena from '@/components/FormResena';
import { fotoUrl } from '@/lib/config';
import { getNegocioDetalle } from '@/lib/datos';
import { NOMBRES_DIA, formatoHora } from '@/lib/horario';
import { fechaCorta, precioTexto, urlGoogleMaps, urlWaze } from '@/lib/util';

export const revalidate = 600;

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const n = await getNegocioDetalle(decodeURIComponent(id));
  return { title: n ? `${n.nombre} – Antojitos MXL` : 'Negocio no encontrado' };
}

const botonEnlace =
  'inline-flex items-center justify-center rounded-lg border-2 border-tinta px-4 py-3 text-lg font-extrabold';

// El parámetro [id] es el slug del negocio (contratos.md P3 consulta por slug).
export default async function Ficha({ params }: Props) {
  const { id } = await params;
  const n = await getNegocioDetalle(decodeURIComponent(id));
  if (!n) notFound();

  const horarios = [...n.horarios].sort((a, b) => a.dia - b.dia || a.abre.localeCompare(b.abre));

  return (
    <article className="mx-auto max-w-3xl space-y-6 px-4 py-6">
      <Link href="/" className="font-bold underline">
        ← Volver al mapa
      </Link>

      <header>
        <p className="text-lg font-bold">
          <span aria-hidden="true">{n.categoria.emoji}</span> {n.categoria.nombre}
        </p>
        <h1 className="text-3xl font-extrabold">{n.nombre}</h1>
        <p className="mt-2 flex flex-wrap items-center gap-3 text-lg font-semibold">
          <Abierto horarios={n.horarios} />
          <span>{precioTexto(n.rango_precio)}</span>
          <Estrellas valor={n.calificacion_promedio} total={n.total_resenas} />
        </p>
      </header>

      {n.fotos.length > 0 ? (
        <ul className="flex snap-x gap-3 overflow-x-auto" aria-label="Fotos">
          {n.fotos.map((f) => (
            <li key={f.id} className="shrink-0 snap-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={fotoUrl(f.storage_path) ?? ''}
                alt={f.alt ?? `Foto de ${n.nombre}`}
                loading="lazy"
                width={320}
                height={240}
                className="h-60 w-80 rounded-lg border-2 border-tinta object-cover"
              />
            </li>
          ))}
        </ul>
      ) : (
        <div
          className="flex h-40 items-center justify-center rounded-lg border-2 border-dashed border-tinta bg-amber-100 text-7xl"
          role="img"
          aria-label={`Todavía no hay fotos de ${n.nombre}`}
        >
          {n.categoria.emoji}
        </div>
      )}

      {n.descripcion && <p className="text-lg">{n.descripcion}</p>}

      <section aria-labelledby="titulo-donde" className="space-y-3">
        <h2 id="titulo-donde" className="text-xl font-extrabold">
          Dónde está
        </h2>
        <p className="text-lg">
          {[n.referencia, n.colonia].filter(Boolean).join(' · ') || 'Mexicali, B.C.'}
          {n.ubicacion_aproximada && ' (ubicación aproximada)'}
        </p>
        <div className="flex flex-wrap gap-3">
          <a href={urlGoogleMaps(n.lat, n.lng)} target="_blank" rel="noopener noreferrer" className={`${botonEnlace} bg-chile text-white`}>
            🧭 Cómo llegar (Google Maps)
          </a>
          <a href={urlWaze(n.lat, n.lng)} target="_blank" rel="noopener noreferrer" className={`${botonEnlace} bg-white`}>
            Waze
          </a>
        </div>
      </section>

      <section aria-labelledby="titulo-horario">
        <h2 id="titulo-horario" className="text-xl font-extrabold">
          Horario
        </h2>
        {horarios.length === 0 ? (
          <p className="mt-2 text-lg">Horario sin confirmar.</p>
        ) : (
          <ul className="mt-2 text-lg">
            {horarios.map((h, i) => (
              <li key={i}>
                <strong>{NOMBRES_DIA[h.dia]}:</strong> {formatoHora(h.abre)} a {formatoHora(h.cierra)}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="titulo-contacto" className="space-y-2">
        <h2 id="titulo-contacto" className="text-xl font-extrabold">
          Contacto y pagos
        </h2>
        <p className="text-lg">
          Tarjeta:{' '}
          <strong>{n.acepta_tarjeta === null ? 'sin confirmar' : n.acepta_tarjeta ? 'sí aceptan' : 'solo efectivo'}</strong>
        </p>
        <div className="flex flex-wrap gap-3">
          {n.whatsapp && (
            <a href={`https://wa.me/${n.whatsapp}`} target="_blank" rel="noopener noreferrer" className={`${botonEnlace} bg-nopal text-white`}>
              WhatsApp
            </a>
          )}
          {n.facebook && (
            <a href={n.facebook} target="_blank" rel="noopener noreferrer" className={`${botonEnlace} bg-white`}>
              Facebook
            </a>
          )}
        </div>
      </section>

      <section aria-labelledby="titulo-resenas" className="space-y-3">
        <h2 id="titulo-resenas" className="text-xl font-extrabold">
          Lo que dice la banda
        </h2>
        {n.resenas.length === 0 ? (
          <p className="text-lg">Todavía no hay reseñas. ¡Sé el primero!</p>
        ) : (
          <ul className="space-y-3">
            {n.resenas.map((r) => (
              <li key={r.id} className="rounded-lg border-2 border-tinta bg-white p-3">
                <p className="font-extrabold">
                  <span aria-label={`${r.calificacion} de 5`}>{'★'.repeat(r.calificacion)}</span>{' '}
                  <span className="font-semibold">{r.autor_alias ?? 'Anónimo'}</span>
                  <span className="text-sm font-normal text-stone-700"> · {fechaCorta(r.creado_en)}</span>
                </p>
                {r.texto && <p className="mt-1 text-lg">{r.texto}</p>}
              </li>
            ))}
          </ul>
        )}
        <FormResena negocioId={n.id} />
      </section>

      <p className="text-sm">
        ¿Eres el dueño?{' '}
        <Link
          href={`/sugerir?negocio=${encodeURIComponent(n.id)}&nombre=${encodeURIComponent(n.nombre)}`}
          className="font-bold underline"
        >
          Pide que lo quitemos o corrijamos
        </Link>
        .
      </p>
    </article>
  );
}
