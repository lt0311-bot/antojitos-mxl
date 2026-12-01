'use client';
import dynamic from 'next/dynamic';

const Mapa = dynamic(() => import('./Mapa'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center bg-amber-100 text-lg font-semibold" role="status">
      Cargando mapa…
    </div>
  ),
});
export default Mapa;
