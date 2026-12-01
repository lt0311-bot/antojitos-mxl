import type { Metadata } from 'next';
import FormSugerir from '@/components/FormSugerir';
import { getCategorias } from '@/lib/datos';

export const metadata: Metadata = { title: 'Sugerir un negocio – Antojitos MXL' };

type Props = { searchParams: Promise<{ negocio?: string; nombre?: string }> };

export default async function Sugerir({ searchParams }: Props) {
  const [categorias, sp] = await Promise.all([getCategorias(), searchParams]);
  return (
    <div className="mx-auto max-w-xl px-4 py-6">
      <h1 className="text-3xl font-extrabold">Sugerir un negocio</h1>
      <p className="mt-1 text-lg">
        ¿Conoces un puesto que merece estar en el mapa? Cuéntanos. Antes de publicar, pedimos permiso al dueño. Nunca
        mostramos caras ni placas.
      </p>
      <div className="mt-5">
        <FormSugerir categorias={categorias} negocioId={sp.negocio} negocioNombre={sp.nombre} />
      </div>
    </div>
  );
}
