'use client';
import type { Session } from '@supabase/supabase-js';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import {
  aprobarFoto,
  cambiarEstadoNegocio,
  esAdmin,
  getFotosPendientes,
  getNegociosAdmin,
  getResenasPendientes,
  getResumen,
  getSugerenciasNuevas,
  marcarSugerencia,
  moderarResena,
  publicarNegocio,
  rechazarFoto,
  type FotoConVista,
} from '@/lib/admin';
import { MODO_DEMO } from '@/lib/config';
import { alCambiarSesion, cerrarSesion, getSesion, iniciarSesion, MENSAJE_ERROR } from '@/lib/datos';
import type { NegocioFila, ResenaPendiente, ResumenAdmin, Sugerencia, TipoSugerencia } from '@/lib/types';

const boton = 'rounded-lg px-4 py-2 text-base font-extrabold disabled:opacity-50';
const btnSi = `${boton} bg-nopal text-white`;
const btnNo = `${boton} border-2 border-tinta bg-white`;
const tarjeta = 'rounded-lg border-2 border-tinta bg-white p-4';

const fecha = (iso: string) =>
  new Date(iso).toLocaleString('es-MX', { timeZone: 'America/Tijuana', dateStyle: 'medium', timeStyle: 'short' });

/** Carga datos al montar y cuando se llama recargar(). */
function useCarga<T>(fn: () => Promise<T>) {
  const [res, setRes] = useState<{ datos?: T; error?: string }>({});
  const [vuelta, setVuelta] = useState(0);
  useEffect(() => {
    let vigente = true;
    fn().then(
      (datos) => vigente && setRes({ datos }),
      () => vigente && setRes({ error: MENSAJE_ERROR }),
    );
    return () => {
      vigente = false;
    };
  }, [fn, vuelta]);
  const recargar = useCallback(() => setVuelta((v) => v + 1), []);
  return { ...res, recargar };
}

/** Ejecuta una acción, marca qué renglón está ocupado y recarga al terminar. */
function useAccion(alTerminar: () => void) {
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  async function correr(id: string, accion: () => Promise<void>) {
    setOcupado(id);
    setError(null);
    try {
      await accion();
      alTerminar();
    } catch (e) {
      setError(e instanceof Error ? e.message : MENSAJE_ERROR);
    } finally {
      setOcupado(null);
    }
  }
  return { ocupado, error, correr };
}

function Estado({ error, vacio, cargando, textoVacio = 'Nada pendiente por aquí. 🙌' }: { error?: string; vacio: boolean; cargando: boolean; textoVacio?: string }) {
  if (error) return <p role="alert" className="rounded-lg bg-red-100 p-3 text-lg font-semibold">{error}</p>;
  if (cargando) return <p className="text-lg">Cargando…</p>;
  if (vacio) return <p className="text-lg">{textoVacio}</p>;
  return null;
}

function ErrorAccion({ error }: { error: string | null }) {
  return error ? <p role="alert" className="mb-3 rounded-lg bg-red-100 p-3 text-lg font-semibold">{error}</p> : null;
}

// ---------------------------------------------------------------- Reseñas
function Resenas({ alCambiar }: { alCambiar: () => void }) {
  const { datos, error, recargar } = useCarga<ResenaPendiente[]>(getResenasPendientes);
  const { ocupado, error: errAccion, correr } = useAccion(() => (recargar(), alCambiar()));
  return (
    <div className="space-y-3">
      <ErrorAccion error={errAccion} />
      <Estado error={error} cargando={!datos} vacio={datos?.length === 0} />
      {datos?.map((r) => (
        <article key={r.id} className={tarjeta}>
          <p className="text-sm text-stone-700">
            {fecha(r.creado_en)} ·{' '}
            <Link href={`/negocio/${r.negocio.slug}`} className="font-bold underline">
              {r.negocio.nombre}
            </Link>
          </p>
          <p className="mt-1 text-lg">
            <span role="img" aria-label={`${r.calificacion} de 5 estrellas`}>{'★'.repeat(r.calificacion)}</span> —{' '}
            <strong>{r.autor_alias ?? 'Anónimo'}</strong>
          </p>
          {r.texto && <p className="mt-2 whitespace-pre-wrap text-lg">{r.texto}</p>}
          <div className="mt-3 flex gap-2">
            <button className={btnSi} disabled={ocupado === r.id} onClick={() => correr(r.id, () => moderarResena(r.id, 'aprobada'))}>
              Aprobar
            </button>
            <button className={btnNo} disabled={ocupado === r.id} onClick={() => correr(r.id, () => moderarResena(r.id, 'rechazada'))}>
              Rechazar
            </button>
          </div>
        </article>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- Fotos
function FotoPendienteCard({ foto, ocupado, correr }: { foto: FotoConVista; ocupado: boolean; correr: (id: string, a: () => Promise<void>) => void }) {
  const [sinRostros, setSinRostros] = useState(false);
  return (
    <article className={tarjeta}>
      <p className="text-sm text-stone-700">
        {fecha(foto.creado_en)} ·{' '}
        <Link href={`/negocio/${foto.negocio.slug}`} className="font-bold underline">
          {foto.negocio.nombre}
        </Link>
      </p>
      {foto.url ? (
        // eslint-disable-next-line @next/next/no-img-element -- URL firmada temporal, no pasa por next/image
        <img src={foto.url} alt="Foto pendiente de revisión" className="mt-2 max-h-96 w-full rounded-lg object-contain bg-stone-100" />
      ) : (
        <p className="mt-2 text-lg">No se pudo cargar la vista previa.</p>
      )}
      <label className="mt-3 flex items-start gap-2 text-lg">
        <input type="checkbox" className="mt-1 h-5 w-5" checked={sinRostros} onChange={(e) => setSinRostros(e.target.checked)} />
        <span>Revisé la foto: <strong>no hay caras ni placas</strong>, solo comida, puesto, letrero o menú.</span>
      </label>
      <div className="mt-3 flex gap-2">
        <button className={btnSi} disabled={!sinRostros || ocupado} onClick={() => correr(foto.id, () => aprobarFoto(foto))}>
          Aprobar
        </button>
        <button className={btnNo} disabled={ocupado} onClick={() => confirm('¿Rechazar y borrar esta foto? No se puede deshacer.') && correr(foto.id, () => rechazarFoto(foto))}>
          Rechazar y borrar
        </button>
      </div>
    </article>
  );
}

function Fotos({ alCambiar }: { alCambiar: () => void }) {
  const { datos, error, recargar } = useCarga<FotoConVista[]>(getFotosPendientes);
  const { ocupado, error: errAccion, correr } = useAccion(() => (recargar(), alCambiar()));
  return (
    <div className="space-y-3">
      <ErrorAccion error={errAccion} />
      <Estado error={error} cargando={!datos} vacio={datos?.length === 0} />
      {datos?.map((f) => (
        <FotoPendienteCard key={f.id} foto={f} ocupado={ocupado === f.id} correr={correr} />
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- Sugerencias
const TIPO: Record<TipoSugerencia, string> = {
  nuevo_negocio: '🆕 Negocio nuevo',
  correccion: '✏️ Corrección',
  baja: '🚫 Pide que lo quiten',
};

function Sugerencias({ alCambiar }: { alCambiar: () => void }) {
  const { datos, error, recargar } = useCarga<Sugerencia[]>(getSugerenciasNuevas);
  const { ocupado, error: errAccion, correr } = useAccion(() => (recargar(), alCambiar()));
  return (
    <div className="space-y-3">
      <ErrorAccion error={errAccion} />
      <Estado error={error} cargando={!datos} vacio={datos?.length === 0} />
      {datos?.map((s) => (
        <article key={s.id} className={tarjeta}>
          <p className="text-sm text-stone-700">{fecha(s.creado_en)}</p>
          <h3 className="mt-1 text-xl font-extrabold">
            {TIPO[s.tipo]}
            {s.nombre_negocio && `: ${s.nombre_negocio}`}
          </h3>
          {s.descripcion && <p className="mt-2 whitespace-pre-wrap text-lg">{s.descripcion}</p>}
          <dl className="mt-2 space-y-1 text-base">
            {s.referencia && (
              <div><dt className="inline font-bold">Referencia: </dt><dd className="inline">{s.referencia}</dd></div>
            )}
            {s.lat != null && s.lng != null && (
              <div>
                <dt className="inline font-bold">Ubicación: </dt>
                <dd className="inline">
                  <a className="underline" target="_blank" rel="noopener noreferrer" href={`https://www.openstreetmap.org/?mlat=${s.lat}&mlon=${s.lng}#map=18/${s.lat}/${s.lng}`}>
                    ver en el mapa
                  </a>
                </dd>
              </div>
            )}
            {s.contacto && (
              <div><dt className="inline font-bold">Contacto: </dt><dd className="inline">{s.contacto}</dd></div>
            )}
          </dl>
          {s.tipo === 'baja' && !s.negocio_id && (
            <p className="mt-2 text-base font-semibold">Búscalo en la pestaña Negocios y ocúltalo ahí.</p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            {s.tipo === 'baja' && s.negocio_id && (
              <button
                className={`${boton} bg-chile text-white`}
                disabled={ocupado === s.id}
                onClick={() => confirm('¿Ocultar este negocio del sitio?') && correr(s.id, async () => {
                  await cambiarEstadoNegocio(s.negocio_id!, 'oculto');
                  await marcarSugerencia(s.id, 'aceptada');
                })}
              >
                Ocultar el negocio
              </button>
            )}
            <button className={btnSi} disabled={ocupado === s.id} onClick={() => correr(s.id, () => marcarSugerencia(s.id, 'aceptada'))}>
              Ya la atendí
            </button>
            <button className={btnNo} disabled={ocupado === s.id} onClick={() => correr(s.id, () => marcarSugerencia(s.id, 'descartada'))}>
              Descartar
            </button>
          </div>
        </article>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- Negocios
/** Para el recorrido de campo: da las coordenadas del GPS del celular, listas para copiar. */
function MiUbicacion() {
  const [estado, setEstado] = useState<{ texto?: string; error?: string; copiado?: boolean; buscando?: boolean }>({});
  function buscar() {
    if (!('geolocation' in navigator)) return setEstado({ error: 'Tu navegador no da la ubicación.' });
    setEstado({ buscando: true });
    navigator.geolocation.getCurrentPosition(
      (p) =>
        setEstado({
          texto: `${p.coords.latitude.toFixed(5)}, ${p.coords.longitude.toFixed(5)}`
            + (p.coords.accuracy > 30 ? ` (precisión ±${Math.round(p.coords.accuracy)} m: acércate o sal a cielo abierto)` : ''),
        }),
      () => setEstado({ error: 'No pudimos leer tu ubicación. Revisa que el sitio tenga permiso de ubicación.' }),
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 },
    );
  }
  async function copiar() {
    if (!estado.texto) return;
    try {
      await navigator.clipboard.writeText(estado.texto.split(' (')[0]);
      setEstado((e) => ({ ...e, copiado: true }));
    } catch {
      /* si no deja copiar, el texto sigue visible para copiarlo a mano */
    }
  }
  return (
    <div className="rounded-lg border-2 border-dashed border-tinta bg-white p-3">
      <button className={`${boton} bg-chile text-white`} onClick={buscar} disabled={estado.buscando}>
        📍 Mi ubicación
      </button>
      <span className="ml-2 text-base text-stone-700">para anotar dónde está un puesto</span>
      {estado.buscando && <p className="mt-2 text-lg">Buscando señal de GPS…</p>}
      {estado.error && <p role="alert" className="mt-2 text-lg font-semibold text-chile">{estado.error}</p>}
      {estado.texto && (
        <p className="mt-2 flex flex-wrap items-center gap-2 text-lg" aria-live="polite">
          <strong className="select-all">{estado.texto}</strong>
          <button className={btnNo} onClick={copiar}>{estado.copiado ? '¡Copiado!' : 'Copiar'}</button>
        </p>
      )}
    </div>
  );
}

const ESTADO_NEGOCIO = {
  pendiente: { texto: 'Pendiente', clase: 'bg-amber-100' },
  publicado: { texto: 'Publicado', clase: 'bg-green-100' },
  oculto: { texto: 'Oculto', clase: 'bg-stone-200' },
} as const;

function NegocioCard({ n, ocupado, correr }: { n: NegocioFila; ocupado: boolean; correr: (id: string, a: () => Promise<void>) => void }) {
  const [abierto, setAbierto] = useState(false);
  const [autorizo, setAutorizo] = useState(false);
  const [nota, setNota] = useState('');
  const est = ESTADO_NEGOCIO[n.estado];
  return (
    <article className={tarjeta}>
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-xl font-extrabold">
          {n.categoria.emoji} {n.nombre}
        </h3>
        <span className={`rounded px-2 py-0.5 text-sm font-bold ${est.clase}`}>{est.texto}</span>
      </div>
      <p className="text-base text-stone-700">
        {n.categoria.nombre}
        {n.colonia && ` · ${n.colonia}`} · {n.autorizado_por_dueno ? `Autorizado${n.fecha_autorizacion ? ` ${fecha(n.fecha_autorizacion)}` : ''}` : 'Sin autorización del dueño'}
      </p>
      {n.notas && <p className="text-base text-stone-700">Nota interna: {n.notas.nota_autorizacion}</p>}

      <div className="mt-3 flex flex-wrap gap-2">
        {n.estado === 'publicado' && (
          <>
            <Link href={`/negocio/${n.slug}`} className={btnNo}>Ver ficha</Link>
            <button className={btnNo} disabled={ocupado} onClick={() => confirm(`¿Ocultar "${n.nombre}" del sitio?`) && correr(n.id, () => cambiarEstadoNegocio(n.id, 'oculto'))}>
              Ocultar
            </button>
          </>
        )}
        {n.estado !== 'publicado' && n.autorizado_por_dueno && (
          <button className={btnSi} disabled={ocupado} onClick={() => correr(n.id, () => publicarNegocio(n))}>
            Publicar
          </button>
        )}
        {n.estado !== 'publicado' && !n.autorizado_por_dueno && !abierto && (
          <button className={btnSi} onClick={() => setAbierto(true)}>Publicar…</button>
        )}
      </div>

      {abierto && !n.autorizado_por_dueno && (
        <form
          className="mt-3 space-y-2 rounded-lg bg-sol p-3"
          onSubmit={(e) => {
            e.preventDefault();
            correr(n.id, () => publicarNegocio(n, nota));
          }}
        >
          <label className="flex items-start gap-2 text-lg">
            <input type="checkbox" required className="mt-1 h-5 w-5" checked={autorizo} onChange={(e) => setAutorizo(e.target.checked)} />
            <span>El dueño o vendedor <strong>me dio permiso</strong> de publicar su ficha y fotos.</span>
          </label>
          <label className="block text-lg">
            ¿Cómo y quién autorizó?
            <input
              required
              maxLength={300}
              value={nota}
              onChange={(e) => setNota(e.target.value)}
              placeholder="Ej.: Don Chuy, en persona, 30 nov"
              className="mt-1 w-full rounded-lg border-2 border-tinta bg-white px-3 py-2 text-lg"
            />
          </label>
          <div className="flex gap-2">
            <button type="submit" className={btnSi} disabled={!autorizo || !nota.trim() || ocupado}>Publicar</button>
            <button type="button" className={btnNo} onClick={() => setAbierto(false)}>Cancelar</button>
          </div>
        </form>
      )}
    </article>
  );
}

function Negocios({ alCambiar }: { alCambiar: () => void }) {
  const { datos, error, recargar } = useCarga<NegocioFila[]>(getNegociosAdmin);
  const { ocupado, error: errAccion, correr } = useAccion(() => (recargar(), alCambiar()));
  const orden = { pendiente: 0, oculto: 1, publicado: 2 } as const;
  const lista = datos && [...datos].sort((a, b) => orden[a.estado] - orden[b.estado]);
  return (
    <div className="space-y-3">
      <MiUbicacion />
      <p className="text-base text-stone-700">
        Para dar de alta negocios sigue la guía de campo (<code>docs/guia-campo.md</code>).
      </p>
      <ErrorAccion error={errAccion} />
      <Estado error={error} cargando={!datos} vacio={datos?.length === 0} textoVacio="Aún no hay negocios." />
      {lista?.map((n) => (
        <NegocioCard key={n.id} n={n} ocupado={ocupado === n.id} correr={correr} />
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- Panel
type Pestana = 'resenas' | 'fotos' | 'sugerencias' | 'negocios';
const PESTANAS: { id: Pestana; texto: string; cuenta: (r: ResumenAdmin) => number }[] = [
  { id: 'resenas', texto: 'Reseñas', cuenta: (r) => r.resenas },
  { id: 'fotos', texto: 'Fotos', cuenta: (r) => r.fotos },
  { id: 'sugerencias', texto: 'Sugerencias', cuenta: (r) => r.sugerencias },
  { id: 'negocios', texto: 'Negocios', cuenta: (r) => r.negociosPendientes },
];

function Tablero() {
  const [pestana, setPestana] = useState<Pestana>('resenas');
  const { datos: resumen, recargar } = useCarga<ResumenAdmin>(getResumen);
  const Seccion = { resenas: Resenas, fotos: Fotos, sugerencias: Sugerencias, negocios: Negocios }[pestana];
  return (
    <>
      <div role="tablist" aria-label="Secciones del panel" className="mt-4 flex flex-wrap gap-2">
        {PESTANAS.map((p) => {
          const n = resumen ? p.cuenta(resumen) : 0;
          const activa = p.id === pestana;
          return (
            <button
              key={p.id}
              id={`tab-${p.id}`}
              role="tab"
              aria-selected={activa}
              aria-controls="panel-admin"
              aria-label={n > 0 ? `${p.texto}, ${n} pendientes` : p.texto}
              onClick={() => setPestana(p.id)}
              className={`${boton} ${activa ? 'bg-chile text-white' : 'border-2 border-tinta bg-white'}`}
            >
              {p.texto}
              {n > 0 && <span className="ml-1 rounded-full bg-maiz px-2 text-tinta">{n}</span>}
            </button>
          );
        })}
      </div>
      <section id="panel-admin" role="tabpanel" aria-labelledby={`tab-${pestana}`} className="mt-4">
        <Seccion key={pestana} alCambiar={recargar} />
      </section>
    </>
  );
}

type Acceso = 'revisando' | 'sin-sesion' | 'no-admin' | 'admin' | 'error';

async function revisarAcceso(sesion: Session | null): Promise<Acceso> {
  if (!sesion) return 'sin-sesion';
  try {
    return (await esAdmin()) ? 'admin' : 'no-admin';
  } catch {
    return 'error';
  }
}

function Entrar() {
  const [email, setEmail] = useState('');
  const [estado, setEstado] = useState<'idle' | 'enviando' | 'enviado' | 'error'>('idle');
  if (estado === 'enviado') {
    return (
      <p role="status" className="mt-4 rounded-lg bg-green-100 p-3 text-lg font-semibold">
        Te mandamos un enlace. Ábrelo en este mismo navegador y luego regresa a esta página.
      </p>
    );
  }
  return (
    <form
      className="mt-4 space-y-2"
      onSubmit={async (e) => {
        e.preventDefault();
        setEstado('enviando');
        try {
          await iniciarSesion(email.trim());
          setEstado('enviado');
        } catch {
          setEstado('error');
        }
      }}
    >
      <label className="block text-lg">
        Tu correo
        <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 w-full rounded-lg border-2 border-tinta bg-white px-3 py-3 text-lg" />
      </label>
      {estado === 'error' && <p role="alert" className="text-lg font-semibold text-chile">{MENSAJE_ERROR}</p>}
      <button type="submit" disabled={estado === 'enviando'} className={`${boton} bg-chile text-white`}>
        Mandarme el enlace
      </button>
    </form>
  );
}

export default function PanelAdmin() {
  const [acceso, setAcceso] = useState<Acceso>('revisando');

  useEffect(() => {
    if (MODO_DEMO) return;
    let vigente = true;
    const revisar = (s: Session | null) => revisarAcceso(s).then((a) => vigente && setAcceso(a));
    getSesion().then(revisar);
    const cancelar = alCambiarSesion(revisar);
    return () => {
      vigente = false;
      cancelar();
    };
  }, []);

  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-3xl font-extrabold">Panel de admin</h1>
        {(acceso === 'admin' || acceso === 'no-admin') && (
          <button className={btnNo} onClick={() => cerrarSesion()}>Cerrar sesión</button>
        )}
      </div>

      {MODO_DEMO ? (
        <p className="mt-4 text-lg">El panel necesita Supabase; en modo demostración no hay nada que revisar.</p>
      ) : acceso === 'revisando' ? (
        <p className="mt-4 text-lg">Revisando tu sesión…</p>
      ) : acceso === 'sin-sesion' ? (
        <>
          <p className="mt-4 text-lg">Entra con tu correo de administrador.</p>
          <Entrar />
        </>
      ) : acceso === 'no-admin' ? (
        <p className="mt-4 text-lg">Esta sección es solo para administradores.</p>
      ) : acceso === 'error' ? (
        <p role="alert" className="mt-4 rounded-lg bg-red-100 p-3 text-lg font-semibold">{MENSAJE_ERROR}</p>
      ) : (
        <Tablero />
      )}
    </div>
  );
}
