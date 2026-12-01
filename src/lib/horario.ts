import { ZONA_HORARIA } from './config';
import type { DiaSemana, Horario } from './types';

const DIAS: Record<string, DiaSemana> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

function ahoraEnMexicali(ahora: Date): { dia: DiaSemana; hora: string } {
  const partes = new Intl.DateTimeFormat('en-US', {
    timeZone: ZONA_HORARIA,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(ahora);
  const get = (t: string) => partes.find((p) => p.type === t)?.value ?? '00';
  const hh = get('hour') === '24' ? '00' : get('hour');
  return { dia: DIAS[get('weekday')], hora: `${hh}:${get('minute')}:${get('second')}` };
}

/** Misma lógica que public.abierto_en() (docs/contratos.md §4). */
export function estaAbierto(horarios: Horario[], ahora: Date = new Date()): boolean {
  const { dia, hora } = ahoraEnMexicali(ahora);
  const ayer = ((dia + 6) % 7) as DiaSemana;
  return horarios.some(
    (h) =>
      (h.abre < h.cierra && h.dia === dia && hora >= h.abre && hora < h.cierra) ||
      (h.cierra <= h.abre && h.dia === dia && hora >= h.abre) ||
      (h.cierra <= h.abre && h.dia === ayer && hora < h.cierra),
  );
}

export const NOMBRES_DIA = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

/** "20:00:00" -> "8:00 p. m." */
export function formatoHora(t: string): string {
  if (t.startsWith('24')) return '12:00 a. m.';
  const [h, m] = t.split(':').map(Number);
  const suf = h >= 12 ? 'p. m.' : 'a. m.';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suf}`;
}
