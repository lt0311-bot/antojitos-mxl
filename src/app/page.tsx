import Explorador from '@/components/Explorador';
import { getCategorias } from '@/lib/datos';

export const revalidate = 86400; // categorías: cachear 1 día

export default async function Inicio() {
  const categorias = await getCategorias();
  return <Explorador categorias={categorias} />;
}
