'use client';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { MEXICALI_CENTRO, RADIO_CERCA_M, RADIO_CIUDAD_M } from '@/lib/config';
import { getNegociosCercanos } from '@/lib/datos';
import type { Categoria, Negocio } from '@/lib/types';
import { distanciaTexto, normalizar, precioTexto } from '@/lib/util';
import Estrellas from './Estrellas';
import MapaDinamico from './MapaDinamico';

type Coords = { lat: number; lng: number };

export default function Explorador({ categorias }: { categorias: Categoria[] }) {
  const [categoria, setCategoria] = useState<string | null>(null);
  const [soloAbiertos, setSoloAbiertos] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const [usuario, setUsuario] = useState<Coords | null>(null);
  const [avisoGps, setAvisoGps] = useState<string | null>(null);
  const [resultado, setResultado] = useState<{ clave: string; datos: Negocio[]; error: boolean } | null>(null);

  const hayBusqueda = busqueda.trim().length > 0;
  // La búsqueda por nombre usa el radio de toda la ciudad (contratos.md §3.1 P2)
  const radio = usuario && !hayBusqueda ? RADIO_CERCA_M : RADIO_CIUDAD_M;
  const centro = usuario ?? MEXICALI_CENTRO;
  const clave = `${categoria}|${centro.lat}|${centro.lng}|${radio}`;

  useEffect(() => {
    let vigente = true;
    getNegociosCercanos({ lat: centro.lat, lng: centro.lng, radio_m: radio, categoria_slug: categoria })
      .then((datos) => vigente && setResultado({ clave, datos, error: false }))
      .catch(() => vigente && setResultado({ clave, datos: [], error: true }));
    return () => {
      vigente = false;
    };
  }, [clave, categoria, centro.lat, centro.lng, radio]);

  const cargando = resultado?.clave !== clave;
  const negocios = useMemo(() => {
    const q = normalizar(busqueda.trim());
    return (resultado?.datos ?? [])
      .filter((n) => !soloAbiertos || n.abierto_ahora)
      .filter((n) => !q || normalizar(n.nombre).includes(q));
  }, [resultado, soloAbiertos, busqueda]);

  function cercaDeMi() {
    if (!navigator.geolocation) {
      setAvisoGps('Tu navegador no permite saber dónde andas.');
      return;
    }
    setAvisoGps('Buscando tu ubicación…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUsuario({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setAvisoGps(null);
      },
      () => setAvisoGps('No pudimos ubicarte. Revisa el permiso de ubicación e intenta otra vez.'),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  const puntos = negocios.map((n) => ({
    id: n.id,
    lat: n.lat,
    lng: n.lng,
    emoji: n.categoria_emoji,
    aproximada: n.ubicacion_aproximada,
    titulo: n.nombre,
    subtitulo: `${precioTexto(n.rango_precio)}${n.abierto_ahora ? ' · Abierto ahora' : ''}`,
    href: `/negocio/${n.slug}`,
  }));

  const chip = (activo: boolean) =>
    `shrink-0 rounded-full border-2 border-tinta px-4 py-2 text-base font-bold ${
      activo ? 'bg-tinta text-white' : 'bg-white text-tinta'
    }`;

  return (
    <div>
      <section className="mx-auto max-w-5xl px-4 pt-4">
        <h1 className="text-3xl font-extrabold">¿Qué se te antoja?</h1>
        <p className="mt-1 text-lg">Puestos, carretas y food trucks de Mexicali.</p>

        <div className="mt-3 flex flex-col gap-3 sm:flex-row">
          <label className="flex-1">
            <span className="sr-only">Buscar por nombre</span>
            <input
              type="search"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por nombre…"
              className="w-full rounded-lg border-2 border-tinta bg-white px-3 py-3 text-lg"
            />
          </label>
          <button type="button" onClick={cercaDeMi} className="rounded-lg bg-chile px-4 py-3 text-lg font-extrabold text-white">
            📍 Cerca de mí
          </button>
        </div>
        {avisoGps && (
          <p role="status" className="mt-2 font-semibold">
            {avisoGps}
          </p>
        )}
        {usuario && (
          <p className="mt-2 text-sm">
            Mostrando lo que está a 3 km de ti.{' '}
            <button type="button" className="font-bold underline" onClick={() => setUsuario(null)}>
              Ver todo Mexicali
            </button>
          </p>
        )}

        <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-2" role="group" aria-label="Categorías">
          <button type="button" aria-pressed={categoria === null} onClick={() => setCategoria(null)} className={chip(categoria === null)}>
            Todo
          </button>
          {categorias.map((c) => (
            <button
              key={c.slug}
              type="button"
              aria-pressed={categoria === c.slug}
              onClick={() => setCategoria(categoria === c.slug ? null : c.slug)}
              className={chip(categoria === c.slug)}
            >
              <span aria-hidden="true">{c.emoji}</span> {c.nombre}
            </button>
          ))}
        </div>

        <label className="mt-2 flex items-center gap-3 text-lg font-bold">
          <input
            type="checkbox"
            checked={soloAbiertos}
            onChange={(e) => setSoloAbiertos(e.target.checked)}
            className="h-6 w-6 accent-chile"
          />
          Abierto ahora
        </label>
      </section>

      <div className="mx-auto mt-4 max-w-5xl lg:grid lg:grid-cols-[1fr_380px] lg:gap-4 lg:px-4">
        <div className="h-[55vh] min-h-[320px] border-y-2 border-tinta lg:order-2 lg:h-[70vh] lg:rounded-lg lg:border-2">
          <MapaDinamico puntos={puntos} usuario={usuario} />
        </div>

        <section aria-labelledby="titulo-lista" className="px-4 pt-4 lg:order-1 lg:px-0">
          <h2 id="titulo-lista" className="text-xl font-extrabold">
            {cargando ? 'Buscando antojitos…' : `${negocios.length} ${negocios.length === 1 ? 'lugar' : 'lugares'}`}
          </h2>
          {resultado?.error && (
            <p role="alert" className="mt-2 rounded-lg bg-red-100 p-3 font-semibold">
              Se nos cayó el comal, intenta de nuevo.
            </p>
          )}
          {!cargando && !resultado?.error && negocios.length === 0 && (
            <p className="mt-2 text-lg">No encontramos nada con esos filtros. Prueba quitando alguno.</p>
          )}
          <ul className="mt-3 space-y-3">
            {negocios.map((n) => (
              <li key={n.id}>
                <Link
                  href={`/negocio/${n.slug}`}
                  className="flex gap-3 rounded-lg border-2 border-tinta bg-white p-3 hover:bg-amber-100"
                >
                  <span className="text-4xl" aria-hidden="true">
                    {n.categoria_emoji}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-lg font-extrabold">{n.nombre}</span>
                    <span className="block text-sm">
                      {n.colonia ?? 'Mexicali'} · {precioTexto(n.rango_precio)} · {distanciaTexto(n.distancia_m)}
                    </span>
                    <span className="mt-1 flex flex-wrap items-center gap-2 text-sm font-semibold">
                      <Estrellas valor={n.calificacion_promedio} total={n.total_resenas} />
                      <span className={n.abierto_ahora ? 'text-nopal' : 'text-stone-700'}>
                        {n.abierto_ahora ? '● Abierto ahora' : '○ Cerrado'}
                      </span>
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
