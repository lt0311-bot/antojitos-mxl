// Datos FICTICIOS para el modo demostración. Ningún negocio aquí es real.
import type { Categoria, DiaSemana, Horario, NegocioDetalle, Resena, RutaDetalle } from './types';

export const DEMO_CATEGORIAS: Categoria[] = [
  { id: 1, slug: 'asada', nombre: 'Carne asada', emoji: '🥩', orden: 1 },
  { id: 2, slug: 'tacos', nombre: 'Tacos', emoji: '🌮', orden: 2 },
  { id: 3, slug: 'tortas', nombre: 'Tortas', emoji: '🥪', orden: 3 },
  { id: 4, slug: 'mariscos', nombre: 'Mariscos', emoji: '🦐', orden: 4 },
  { id: 5, slug: 'hot-dogs', nombre: 'Hot dogs', emoji: '🌭', orden: 5 },
  { id: 6, slug: 'birria', nombre: 'Birria', emoji: '🍲', orden: 6 },
  { id: 7, slug: 'elotes-y-snacks', nombre: 'Elotes y snacks', emoji: '🌽', orden: 7 },
  { id: 8, slug: 'comida-china-mexicana', nombre: 'Comida china', emoji: '🥡', orden: 8 },
  { id: 9, slug: 'postres', nombre: 'Postres', emoji: '🍧', orden: 9 },
  { id: 10, slug: 'otros', nombre: 'Otros', emoji: '🍽️', orden: 10 },
];

const cat = (slug: string) => {
  const c = DEMO_CATEGORIAS.find((x) => x.slug === slug)!;
  return { id: c.id, slug: c.slug, nombre: c.nombre, emoji: c.emoji };
};

const turnos = (dias: DiaSemana[], abre: string, cierra: string): Horario[] =>
  dias.map((dia) => ({ dia, abre, cierra }));
const TODOS: DiaSemana[] = [0, 1, 2, 3, 4, 5, 6];

const resenasDemo = (a: string, b: string): Resena[] => [
  { id: `${a}-r1`, calificacion: 5, texto: 'Reseña de ejemplo: todo muy rico y bien servido.', autor_alias: 'Visitante demo', creado_en: '2026-10-01T18:00:00Z' },
  { id: `${b}-r2`, calificacion: 4, texto: 'Reseña de ejemplo: buen sazón, se llena los fines de semana.', autor_alias: null, creado_en: '2026-09-20T20:30:00Z' },
];

const base = {
  facebook: null,
  actualizado_en: '2026-10-15T12:00:00Z',
  fotos: [],
  ubicacion_aproximada: false,
};

export const DEMO_NEGOCIOS: NegocioDetalle[] = [
  {
    ...base,
    id: 'demo-1',
    slug: 'demo-asada-del-centro',
    nombre: 'Demo – Asada del Centro',
    descripcion: 'Negocio ficticio. Carne asada al carbón con tortillas de harina y salsa macha.',
    lat: 32.6642,
    lng: -115.4678,
    referencia: 'Frente a la plaza (ejemplo)',
    colonia: 'Centro Cívico',
    rango_precio: 2,
    whatsapp: '526860000001',
    facebook: 'https://facebook.com/',
    acepta_tarjeta: false,
    calificacion_promedio: 4.5,
    total_resenas: 2,
    categoria: cat('asada'),
    horarios: turnos([1, 2, 3, 4, 5, 6], '17:00:00', '23:30:00'),
    resenas: resenasDemo('d1', 'd1b'),
  },
  {
    ...base,
    id: 'demo-2',
    slug: 'demo-tacos-la-chinesca',
    nombre: 'Demo – Tacos La Chinesca',
    descripcion: 'Negocio ficticio. Tacos de asada y de adobada, abierto hasta la madrugada.',
    lat: 32.6489,
    lng: -115.4391,
    referencia: 'Esquina con la calle del mercado (ejemplo)',
    colonia: 'Industrial',
    rango_precio: 1,
    whatsapp: '526860000002',
    acepta_tarjeta: null,
    calificacion_promedio: 4.2,
    total_resenas: 2,
    categoria: cat('tacos'),
    horarios: turnos([5, 6], '20:00:00', '02:00:00'),
    resenas: resenasDemo('d2', 'd2b'),
  },
  {
    ...base,
    id: 'demo-3',
    slug: 'demo-carreta-el-norteno',
    nombre: 'Demo – Carreta El Norteño',
    descripcion: 'Negocio ficticio. Carreta de asada con papas y cebollitas cambray.',
    lat: 32.6301,
    lng: -115.4812,
    referencia: 'Junto a la tienda (ejemplo)',
    colonia: 'Pueblo Nuevo',
    rango_precio: 2,
    whatsapp: null,
    acepta_tarjeta: true,
    calificacion_promedio: null,
    total_resenas: 0,
    categoria: cat('asada'),
    horarios: turnos(TODOS, '00:00:00', '24:00:00'),
    resenas: [],
  },
  {
    ...base,
    id: 'demo-4',
    slug: 'demo-tortas-do-a-lupe',
    nombre: 'Demo – Tortas Doña Lupe',
    descripcion: 'Negocio ficticio. Tortas ahogadas y de milanesa, aguas frescas del día.',
    lat: 32.6178,
    lng: -115.4536,
    referencia: 'Puesto sobre la banqueta (ejemplo)',
    colonia: 'Cachanilla',
    rango_precio: 1,
    whatsapp: '526860000004',
    acepta_tarjeta: false,
    calificacion_promedio: 4.8,
    total_resenas: 2,
    categoria: cat('tortas'),
    horarios: turnos([1, 2, 3, 4, 5, 6], '08:00:00', '14:00:00'),
    resenas: resenasDemo('d4', 'd4b'),
  },
  {
    ...base,
    id: 'demo-5',
    slug: 'demo-mariscos-el-cachanilla',
    nombre: 'Demo – Mariscos El Cachanilla',
    descripcion: 'Negocio ficticio. Ceviche, tostadas y camarones al mojo de ajo.',
    lat: 32.6569,
    lng: -115.4105,
    referencia: 'Camión estacionado (ejemplo)',
    colonia: 'Santa Isabel',
    rango_precio: 3,
    whatsapp: '526860000005',
    facebook: 'https://facebook.com/',
    acepta_tarjeta: true,
    calificacion_promedio: 4.0,
    total_resenas: 1,
    categoria: cat('mariscos'),
    horarios: turnos([0, 5, 6], '11:00:00', '20:00:00'),
    resenas: [resenasDemo('d5', 'd5')[0]],
  },
  {
    ...base,
    id: 'demo-6',
    slug: 'demo-asadero-la-ruta',
    nombre: 'Demo – Asadero La Ruta',
    descripcion: 'Negocio ficticio. Tacos de asada, quesadillas y frijoles charros.',
    lat: 32.6725,
    lng: -115.4952,
    referencia: 'Sobre la avenida (ejemplo)',
    colonia: 'Zona Norte',
    rango_precio: 2,
    whatsapp: '526860000006',
    acepta_tarjeta: null,
    calificacion_promedio: 4.4,
    total_resenas: 2,
    categoria: cat('asada'),
    ubicacion_aproximada: true,
    horarios: turnos([2, 3, 4, 5, 6, 0], '18:00:00', '01:00:00'),
    resenas: resenasDemo('d6', 'd6b'),
  },
];

const parada = (orden: number, id: string, nota: string) => {
  const n = DEMO_NEGOCIOS.find((x) => x.id === id)!;
  return {
    orden,
    nota,
    negocio: {
      id: n.id,
      slug: n.slug,
      nombre: n.nombre,
      lat: n.lat,
      lng: n.lng,
      ubicacion_aproximada: n.ubicacion_aproximada,
      colonia: n.colonia,
      categoria: { slug: n.categoria.slug, emoji: n.categoria.emoji },
      horarios: n.horarios,
    },
  };
};

export const DEMO_RUTAS: RutaDetalle[] = [
  {
    id: 'demo-ruta-1',
    slug: 'ruta-de-la-asada',
    nombre: 'Ruta de la Asada',
    descripcion: 'Un recorrido ficticio por tres asaderos y un taquero para probar la carne asada norteña.',
    tema: 'asada',
    color: '#B91C1C',
    trazado: null, // sin trazado: se unen las paradas con línea recta
    paradas_ruta: [
      parada(1, 'demo-3', 'Arranca aquí: carreta abierta a todas horas.'),
      parada(2, 'demo-1', 'Pide la asada con salsa macha.'),
      parada(3, 'demo-2', 'Cierra con tacos de adobada de madrugada.'),
      parada(4, 'demo-6', 'Postre salado: frijoles charros.'),
    ],
  },
];
