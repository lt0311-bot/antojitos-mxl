// Tipos copiados tal cual de docs/contratos.md §2 (parte pública y de usuario).

// ---------- Enumerados ----------
export type EstadoNegocio = 'pendiente' | 'publicado' | 'oculto';
export type EstadoModeracion = 'pendiente' | 'aprobada' | 'rechazada';
export type TipoSugerencia = 'nuevo_negocio' | 'correccion' | 'baja';
export type EstadoSugerencia = 'nueva' | 'aceptada' | 'descartada';
export type RangoPrecio = 1 | 2 | 3; // $ / $$ / $$$
export type Calificacion = 1 | 2 | 3 | 4 | 5;
export type DiaSemana = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = domingo (como Date.getDay())

// ---------- Categoría ----------
export interface Categoria {
  id: number;
  slug: string;
  nombre: string;
  emoji: string;
  orden: number;
}

// ---------- Negocio (renglón de la RPC negocios_cercanos) ----------
export interface Negocio {
  id: string;
  slug: string;
  nombre: string;
  categoria_id: number;
  categoria_slug: string;
  categoria_emoji: string;
  lat: number;
  lng: number;
  ubicacion_aproximada: boolean;
  colonia: string | null;
  rango_precio: RangoPrecio | null;
  acepta_tarjeta: boolean | null;
  foto_portada: string | null;
  calificacion_promedio: number | null;
  total_resenas: number;
  distancia_m: number;
  abierto_ahora: boolean;
}

// ---------- Horario ----------
export interface Horario {
  dia: DiaSemana;
  abre: string; // "HH:MM:SS"
  cierra: string; // "HH:MM:SS" (puede ser "24:00:00")
}

// ---------- Foto ----------
export interface Foto {
  id: string;
  storage_path: string;
  alt: string | null;
  es_portada: boolean;
  orden: number;
}

// ---------- Reseña (pública) ----------
export interface Resena {
  id: string;
  calificacion: Calificacion;
  texto: string | null;
  autor_alias: string | null;
  creado_en: string;
}

// ---------- Ficha completa ----------
export interface NegocioDetalle {
  id: string;
  slug: string;
  nombre: string;
  descripcion: string | null;
  lat: number;
  lng: number;
  ubicacion_aproximada: boolean;
  referencia: string | null;
  colonia: string | null;
  rango_precio: RangoPrecio | null;
  whatsapp: string | null;
  facebook: string | null;
  acepta_tarjeta: boolean | null;
  actualizado_en: string;
  calificacion_promedio: number | null;
  total_resenas: number;
  categoria: Pick<Categoria, 'id' | 'slug' | 'nombre' | 'emoji'>;
  horarios: Horario[];
  fotos: Foto[];
  resenas: Resena[];
}

// ---------- Rutas ----------
export interface Ruta {
  id: string;
  slug: string;
  nombre: string;
  descripcion: string | null;
  tema: string;
  color: string;
}

export interface ParadaNegocio {
  id: string;
  slug: string;
  nombre: string;
  lat: number;
  lng: number;
  ubicacion_aproximada: boolean;
  colonia: string | null;
  categoria: Pick<Categoria, 'slug' | 'emoji'>;
  horarios: Horario[];
}

export interface Parada {
  orden: number;
  nota: string | null;
  negocio: ParadaNegocio | null;
}

export interface GeoJSONLineString {
  type: 'LineString';
  coordinates: [number, number][]; // [lng, lat]
}

export interface RutaDetalle extends Ruta {
  trazado: GeoJSONLineString | null;
  paradas_ruta: Parada[];
}

// ---------- Sugerencia ----------
export interface SugerenciaNueva {
  tipo: TipoSugerencia;
  negocio_id?: string;
  nombre_negocio?: string;
  categoria_id?: number;
  descripcion?: string;
  lat?: number;
  lng?: number;
  referencia?: string;
  contacto?: string;
}

// ---------- Reseña nueva ----------
export interface ResenaNueva {
  negocio_id: string;
  calificacion: Calificacion;
  texto?: string;
  autor_alias?: string;
}

// ---------- Admin (docs/contratos.md §2, "Tipos admin") ----------
export interface Sugerencia extends SugerenciaNueva {
  id: string;
  user_id: string | null;
  estado: EstadoSugerencia;
  creado_en: string;
}

export interface FotoPendiente {
  id: string;
  negocio_id: string;
  resena_id: string | null;
  storage_path: string; // relativo a fotos-moderacion
  creado_en: string;
  negocio: { nombre: string; slug: string };
}

export interface ResenaPendiente extends Resena {
  negocio_id: string;
  estado: EstadoModeracion;
  negocio: { nombre: string; slug: string };
}

/** Renglón resumido de D1 para la lista del panel (no trae horarios ni fotos). */
export interface NegocioFila {
  id: string;
  slug: string;
  nombre: string;
  colonia: string | null;
  estado: EstadoNegocio;
  autorizado_por_dueno: boolean;
  fecha_autorizacion: string | null;
  creado_en: string;
  categoria: Pick<Categoria, 'slug' | 'nombre' | 'emoji'>;
  /** Tabla privada negocios_notas (solo admin). null si no hay nota. */
  notas: { nota_autorizacion: string } | null;
}

export interface ResumenAdmin {
  resenas: number;
  fotos: number;
  sugerencias: number;
  negociosPendientes: number;
}
