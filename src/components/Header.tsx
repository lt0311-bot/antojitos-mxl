import Link from 'next/link';

const enlaces = [
  { href: '/', texto: 'Mapa' },
  { href: '/rutas', texto: 'Rutas' },
  { href: '/sugerir', texto: 'Sugerir' },
];

export default function Header() {
  return (
    <header className="bg-chile text-white">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-3">
        <Link href="/" className="text-xl font-extrabold tracking-tight">
          🌮 Antojitos MXL
        </Link>
        <nav aria-label="Principal">
          <ul className="flex gap-4 text-base font-bold">
            {enlaces.map((e) => (
              <li key={e.href}>
                <Link href={e.href} className="underline-offset-4 hover:underline">
                  {e.texto}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}
