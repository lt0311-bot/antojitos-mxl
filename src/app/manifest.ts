import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Antojitos MXL – Comida de la calle en Mexicali',
    short_name: 'Antojitos MXL',
    description: 'Descubre puestos, carretas y food trucks de Mexicali. Gratis y hecho por la comunidad.',
    lang: 'es-MX',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#fff7e6',
    theme_color: '#b91c1c',
    categories: ['food', 'travel', 'lifestyle'],
    icons: [
      { src: '/icons/icono-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icono-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/icono-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
