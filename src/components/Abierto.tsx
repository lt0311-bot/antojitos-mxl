'use client';
import { useSyncExternalStore } from 'react';
import { estaAbierto } from '@/lib/horario';
import type { Horario } from '@/lib/types';

const sinSuscripcion = () => () => {};

/** Se calcula en el cliente porque las páginas son ISR (contratos.md §2). */
export default function Abierto({ horarios }: { horarios: Horario[] }) {
  const abierto = useSyncExternalStore(
    sinSuscripcion,
    () => estaAbierto(horarios),
    () => null,
  );
  if (abierto === null) return null;
  return (
    <span
      className={`inline-block rounded-full px-3 py-1 text-sm font-extrabold ${
        abierto ? 'bg-nopal text-white' : 'bg-stone-300 text-tinta'
      }`}
    >
      {abierto ? 'Abierto ahora' : 'Cerrado ahorita'}
    </span>
  );
}
