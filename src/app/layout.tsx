import type { Metadata, Viewport } from 'next';
import DemoBanner from '@/components/DemoBanner';
import Footer from '@/components/Footer';
import Header from '@/components/Header';
import RegistrarSW from '@/components/RegistrarSW';
import './globals.css';

export const metadata: Metadata = {
  title: 'Antojitos MXL – Comida de la calle en Mexicali',
  description: 'Descubre puestos, carretas y food trucks de Mexicali. Gratis y hecho por la comunidad.',
  appleWebApp: { capable: true, title: 'Antojitos MXL', statusBarStyle: 'default' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#b91c1c',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-MX">
      <body className="min-h-screen font-sans text-base antialiased">
        <a
          href="#contenido"
          className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-maiz focus:p-3 focus:font-bold"
        >
          Saltar al contenido
        </a>
        <DemoBanner />
        <Header />
        <main id="contenido">{children}</main>
        <Footer />
        <RegistrarSW />
      </body>
    </html>
  );
}
