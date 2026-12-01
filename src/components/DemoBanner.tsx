import { MODO_DEMO } from '@/lib/config';

export default function DemoBanner() {
  if (!MODO_DEMO) return null;
  return (
    <div className="bg-tinta px-4 py-2 text-center text-sm font-bold text-maiz" role="status">
      Modo demostración: estos negocios son ficticios y nada se guarda.
    </div>
  );
}
