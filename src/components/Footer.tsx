import Link from 'next/link';

export default function Footer() {
  return (
    <footer className="mt-10 border-t-2 border-tinta bg-white">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-5 text-sm">
        <p>Hecho en Mexicali con cariño. Mapa © OpenStreetMap.</p>
        <ul className="flex flex-wrap gap-4 font-semibold underline underline-offset-4">
          <li><Link href="/sugerir">Sugerir un negocio</Link></li>
          <li><Link href="/privacidad">Privacidad</Link></li>
          <li><Link href="/para-tu-evento">¿Organizas una fiesta?</Link></li>
        </ul>
      </div>
    </footer>
  );
}
