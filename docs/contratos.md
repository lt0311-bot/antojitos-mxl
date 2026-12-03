# Contratos frontend ↔ backend — Antojitos MXL v0.1

Fuente de verdad del esquema: `docs/esquema.sql`. Este documento es el **acuerdo** entre
`backend-supabase` y `frontend-mapa`: si algo de aquí no se puede cumplir, se propone el
cambio al arquitecto; nadie lo cambia por su cuenta.

- Backend garantiza: que cada llamada de la sección 3 funcione **tal cual** con la anon key y RLS.
- Frontend garantiza: no hacer ninguna llamada a Supabase que no esté en la sección 3.
- Para trabajar sin backend, el frontend puede mockear con los tipos de la sección 2
  (p. ej. `src/lib/mocks.ts`); los nombres de campos son exactos.

---

## 1. Variables de entorno

| Variable | Dónde | Uso |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Vercel + `.env.local` | URL del proyecto (`https://xxxx.supabase.co`) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Vercel + `.env.local` | Llave pública `sb_publishable_...` (segura en el navegador gracias a RLS). Se acepta el nombre viejo `NEXT_PUBLIC_SUPABASE_ANON_KEY`. |

Nada más en el frontend. **Nunca** la llave secret (`sb_secret_...`, antes `service_role`) en el frontend ni en Vercel.
La key de OpenRouteService solo la usa un script offline del backend (ver arquitectura §6), no la app.

Cliente único (`src/lib/supabase.ts`):

```ts
import { createClient } from '@supabase/supabase-js';
export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
);
```

URL pública de una foto aprobada (sin llamada de red extra):

```ts
export const fotoUrl = (storage_path: string) =>
  `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/fotos-publicas/${storage_path}`;
```

Constantes:

```ts
export const MEXICALI_CENTRO = { lat: 32.6245, lng: -115.4523 };
export const RADIO_CIUDAD_M = 20000;   // "todo Mexicali"
export const RADIO_CERCA_M = 3000;     // "cerca de mí"
export const ZONA_HORARIA = 'America/Tijuana';
```

---

## 2. Tipos TypeScript (`src/lib/types.ts`)

Copiar tal cual. Fechas = string ISO 8601. `time` de Postgres llega como `"HH:MM:SS"`.

```ts
// ---------- Enumerados ----------
export type EstadoNegocio = 'pendiente' | 'publicado' | 'oculto';
export type EstadoModeracion = 'pendiente' | 'aprobada' | 'rechazada';
export type TipoSugerencia = 'nuevo_negocio' | 'correccion' | 'baja';
export type EstadoSugerencia = 'nueva' | 'aceptada' | 'descartada';
export type RangoPrecio = 1 | 2 | 3;              // $ / $$ / $$$
export type Calificacion = 1 | 2 | 3 | 4 | 5;
export type DiaSemana = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = domingo (como Date.getDay())

// ---------- Categoría ----------
export interface Categoria {
  id: number;
  slug: string;   // 'asada' | 'tacos' | 'tortas' | 'mariscos' | 'hot-dogs' | 'birria'
                  // | 'elotes-y-snacks' | 'comida-china-mexicana' | 'postres' | 'otros'
  nombre: string;
  emoji: string;
  orden: number;
}

// ---------- Negocio (renglón de la RPC negocios_cercanos: mapa y lista) ----------
export interface Negocio {
  id: string;
  slug: string;
  nombre: string;
  categoria_id: number;
  categoria_slug: string;
  categoria_emoji: string;
  lat: number;
  lng: number;
  ubicacion_aproximada: boolean;      // true → dibujar círculo (~150 m), no pin exacto
  colonia: string | null;
  rango_precio: RangoPrecio | null;   // null = no sabemos
  acepta_tarjeta: boolean | null;     // null = no sabemos
  foto_portada: string | null;        // storage_path en fotos-publicas → usar fotoUrl()
  calificacion_promedio: number | null; // 1 decimal; null si no hay reseñas
  total_resenas: number;
  distancia_m: number;                // metros desde el punto consultado
  abierto_ahora: boolean;             // calculado en el servidor, hora de America/Tijuana
}

// ---------- Horario ----------
// abre < cierra   → turno el mismo día ('24:00:00' = hasta medianoche)
// cierra <= abre  → cruza medianoche: cierra al día siguiente
export interface Horario {
  dia: DiaSemana;
  abre: string;    // "HH:MM:SS"
  cierra: string;  // "HH:MM:SS" (puede ser "24:00:00")
}

// ---------- Foto (solo aprobadas y sin rostros llegan al público) ----------
export interface Foto {
  id: string;
  storage_path: string;  // relativo al bucket fotos-publicas
  alt: string | null;
  es_portada: boolean;
  orden: number;
}

// ---------- Reseña (pública) ----------
export interface Resena {
  id: string;
  calificacion: Calificacion;
  texto: string | null;        // ≤ 500 caracteres
  autor_alias: string | null;  // null → mostrar "Anónimo"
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
  whatsapp: string | null;     // '52' + 10 dígitos → https://wa.me/{whatsapp}
  facebook: string | null;     // URL completa
  acepta_tarjeta: boolean | null;
  actualizado_en: string;
  calificacion_promedio: number | null;  // campo calculado
  total_resenas: number;                 // campo calculado
  categoria: Pick<Categoria, 'id' | 'slug' | 'nombre' | 'emoji'>;
  horarios: Horario[];
  fotos: Foto[];
  resenas: Resena[];           // máx. 20, más recientes primero
}
// Nota: NegocioDetalle NO trae abierto_ahora; se calcula en el cliente con
// estaAbierto(horarios) (sección 4) porque la página es ISR y quedaría viejo.

// ---------- Rutas ----------
export interface Ruta {
  id: string;
  slug: string;
  nombre: string;
  descripcion: string | null;
  tema: string;        // 'asada' | 'torta' | 'nocturna' | 'marisco' | …
  color: string;       // '#RRGGBB' para la línea en el mapa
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
  nota: string | null;             // ≤ 280
  negocio: ParadaNegocio | null;   // null si el negocio dejó de ser visible → omitir la parada
}

export interface GeoJSONLineString {
  type: 'LineString';
  coordinates: [number, number][];  // [lng, lat] ¡ojo con el orden!
}

export interface RutaDetalle extends Ruta {
  trazado: GeoJSONLineString | null;  // null → unir paradas con línea recta
  paradas_ruta: Parada[];             // ordenadas por `orden`
}

// ---------- Sugerencia ----------
// Lo que manda el formulario público (anónimo permitido):
export interface SugerenciaNueva {
  tipo: TipoSugerencia;
  negocio_id?: string;        // obligatorio si tipo = 'correccion' | 'baja'
  nombre_negocio?: string;    // obligatorio si tipo = 'nuevo_negocio' (≤ 120)
  categoria_id?: number;
  descripcion?: string;       // ≤ 1000
  lat?: number;               // lat y lng van juntos o ninguno
  lng?: number;
  referencia?: string;        // ≤ 300
  contacto?: string;          // ≤ 120, opcional
}
// Renglón completo (solo admin lo lee):
export interface Sugerencia extends SugerenciaNueva {
  id: string;
  user_id: string | null;
  estado: EstadoSugerencia;
  creado_en: string;
}

// ---------- Reseña nueva (usuario con sesión) ----------
export interface ResenaNueva {
  negocio_id: string;
  calificacion: Calificacion;
  texto?: string;        // ≤ 500
  autor_alias?: string;  // 1–40
}

// ---------- Tipos admin ----------
export interface NegocioAdmin extends Omit<NegocioDetalle,
  'calificacion_promedio' | 'total_resenas' | 'categoria' | 'horarios' | 'fotos' | 'resenas'> {
  categoria_id: number;
  estado: EstadoNegocio;
  autorizado_por_dueno: boolean;
  fecha_autorizacion: string | null;
  creado_en: string;
  // Tabla aparte `negocios_notas` (solo admin; anon NO puede leerla). Relación 1-1:
  // el embed devuelve objeto o null (null = sin nota). Ver D1/D2.
  notas: { nota_autorizacion: string } | null;
}
// Lo que se escribe en negocios_notas (D2):
export interface NegocioNota {
  negocio_id: string;
  nota_autorizacion: string;   // 1–300, ya recortada (trim)
}
export interface FotoPendiente {
  id: string;
  negocio_id: string;
  resena_id: string | null;
  storage_path: string;   // relativo a fotos-moderacion
  creado_en: string;
  negocio: { nombre: string; slug: string };
}
export interface ResenaPendiente extends Resena {
  negocio_id: string;
  estado: EstadoModeracion;
  negocio: { nombre: string; slug: string };
}
```

---

## 3. Llamadas exactas a supabase-js (v2)

Convención: toda llamada revisa `error` y muestra un mensaje amable ("Se nos cayó el comal,
intenta de nuevo"). Las de páginas públicas filtran visibilidad **explícitamente** aunque
RLS ya lo haga, para que un admin con sesión vea lo mismo que el público.

### 3.1 Públicas (anon, sin sesión)

**P1. Categorías** — barra de filtros. Pocas filas, cachear (ISR / revalidate 1 día).
```ts
const { data } = await supabase
  .from('categorias')
  .select('id, slug, nombre, emoji, orden')
  .order('orden');
// data: Categoria[]
```

**P2. Mapa / lista / "cerca de mí"** — en el cliente, en vivo.
```ts
const { data } = await supabase.rpc('negocios_cercanos', {
  lat,                      // del GPS, o MEXICALI_CENTRO.lat
  lng,                      // del GPS, o MEXICALI_CENTRO.lng
  radio_m,                  // RADIO_CERCA_M con GPS; RADIO_CIUDAD_M sin GPS. El servidor lo acota a [100, 20000]
  categoria_slug,           // string o null (todas)
});
// data: Negocio[] ordenado por distancia_m, máx. 500
```
- Filtro **"abierto ahora"**: en el cliente, `data.filter(n => n.abierto_ahora)`.
- **Búsqueda por nombre**: en el cliente sobre el resultado de P2 con `RADIO_CIUDAD_M`,
  normalizando acentos (`str.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()`).
  No hay endpoint de búsqueda en v0.1.
- Cambiar de categoría vuelve a llamar P2 (o filtra en cliente si ya se tiene "todas"; ambas valen).

**P3. Ficha del negocio** — página `/n/[slug]`, ISR `revalidate = 600`.
```ts
const { data } = await supabase
  .from('negocios')
  .select(`
    id, slug, nombre, descripcion, lat, lng, ubicacion_aproximada, referencia, colonia,
    rango_precio, whatsapp, facebook, acepta_tarjeta, actualizado_en,
    calificacion_promedio, total_resenas,
    categoria:categorias ( id, slug, nombre, emoji ),
    horarios ( dia, abre, cierra ),
    fotos ( id, storage_path, alt, es_portada, orden ),
    resenas ( id, calificacion, texto, autor_alias, creado_en )
  `)
  .eq('slug', slug)
  .eq('estado', 'publicado')
  .eq('autorizado_por_dueno', true)
  .eq('fotos.estado', 'aprobada')
  .eq('fotos.sin_rostros_verificado', true)
  .eq('resenas.estado', 'aprobada')
  .order('es_portada', { referencedTable: 'fotos', ascending: false })
  .order('orden', { referencedTable: 'fotos' })
  .order('creado_en', { referencedTable: 'resenas', ascending: false })
  .limit(20, { referencedTable: 'resenas' })
  .maybeSingle();
// data: NegocioDetalle | null  → null = notFound()
```

**P4. Slugs para generateStaticParams y sitemap.xml** (build/servidor).
```ts
const { data } = await supabase
  .from('negocios')
  .select('slug, actualizado_en')
  .eq('estado', 'publicado')
  .eq('autorizado_por_dueno', true);
```

**P5. Lista de rutas** — página `/rutas`, ISR `revalidate = 3600`.
```ts
const { data } = await supabase
  .from('rutas')
  .select('id, slug, nombre, descripcion, tema, color')
  .eq('publicada', true)
  .order('orden');
// data: Ruta[]
```

**P6. Detalle de ruta** — página `/rutas/[slug]`, ISR `revalidate = 3600`.
```ts
const { data } = await supabase
  .from('rutas')
  .select(`
    id, slug, nombre, descripcion, tema, color, trazado,
    paradas_ruta (
      orden, nota,
      negocio:negocios ( id, slug, nombre, lat, lng, ubicacion_aproximada, colonia,
        categoria:categorias ( slug, emoji ),
        horarios ( dia, abre, cierra ) )
    )
  `)
  .eq('slug', slug)
  .eq('publicada', true)
  .order('orden', { referencedTable: 'paradas_ruta' })
  .maybeSingle();
// data: RutaDetalle | null. Omitir paradas con negocio === null.
```

**P7. Sugerir negocio / corrección / "quiero que me quiten"** — anónimo permitido.
```ts
const { error } = await supabase.from('sugerencias').insert(payload satisfies SugerenciaNueva);
// ¡SIN .select()! anon no puede leer sugerencias; con .select() falla por RLS.
```
Anti-spam v0.1: campo honeypot oculto en el formulario + deshabilitar el botón 30 s tras enviar.

### 3.2 Sesión de usuario (Supabase Auth, enlace mágico por correo)

**A1. Iniciar sesión**
```ts
await supabase.auth.signInWithOtp({
  email,
  options: { emailRedirectTo: `${window.location.origin}/auth/listo` },
});
```
**A2. Sesión actual**: `supabase.auth.getSession()` / `supabase.auth.onAuthStateChange(...)`.
**A3. Cerrar sesión**: `supabase.auth.signOut()`.
**A4. ¿Es admin?** (para mostrar el enlace `/admin`)
```ts
const { data: esAdmin } = await supabase.rpc('es_admin');  // boolean
```

### 3.3 Usuario con sesión

**U1. Escribir reseña**
```ts
const { data, error } = await supabase
  .from('resenas')
  .insert(nueva satisfies ResenaNueva)   // user_id y estado los pone la BD
  .select('id')
  .single();
// error.code === '23505' → "Ya dejaste reseña aquí".
// Mostrar: "¡Gracias! Tu reseña aparecerá cuando la revisemos."
```

**U2. Subir foto (opcional, con o sin reseña)**
```ts
// 1) Comprimir en el cliente: WebP, lado mayor ≤ 1280 px, calidad ~0.75 (canvas → quita EXIF/GPS)
const path = `${user.id}/${crypto.randomUUID()}.webp`;
const up = await supabase.storage
  .from('fotos-moderacion')
  .upload(path, blob, { contentType: 'image/webp', upsert: false });
// 2) Registrar
const { error } = await supabase
  .from('fotos')
  .insert({ negocio_id, resena_id /* o null */, storage_path: path });
// ¡SIN .select()! el usuario no puede leer fotos pendientes.
```
Aviso obligatorio junto al botón: "Solo comida, puesto, letrero o menú. Sin caras ni placas."

**U3. Borrar mi reseña**
```ts
await supabase.from('resenas').delete().eq('id', resenaId);
```

### 3.4 Admin (`/admin`, requiere `es_admin`)

**D1. Negocios (todos los estados)**
```ts
supabase.from('negocios')
  .select('*, categoria:categorias ( slug, nombre, emoji ), notas:negocios_notas ( nota_autorizacion )')
  .order('creado_en', { ascending: false });
// n.notas?.nota_autorizacion ?? null  (objeto o null: relación 1-1 por PK = FK)
```
Ojo: el embed `negocios_notas` SOLO funciona con sesión admin. Con anon falla por permisos:
nunca lo pongan en consultas públicas (P1–P7).

**D2. Crear / editar negocio** — `insert(obj)` / `update(obj).eq('id', id)` con campos de
`NegocioAdmin` (sin `id`, `ubicacion`, `creado_en`, `actualizado_en`, `categoria` ni `notas`). Para publicar:
`{ autorizado_por_dueno: true, fecha_autorizacion: new Date().toISOString(), estado: 'publicado' }`
(la BD rechaza `publicado` sin autorización).

La nota de autorización se guarda aparte, después de tener el `id` del negocio:
```ts
const nota = notaAutorizacion?.trim();
if (nota) {
  await supabase.from('negocios_notas')
    .upsert({ negocio_id: id, nota_autorizacion: nota } satisfies NegocioNota,
            { onConflict: 'negocio_id' });
} else {
  await supabase.from('negocios_notas').delete().eq('negocio_id', id);  // borrar la nota
}
```
(La BD exige 1–300 caracteres; cadena vacía = borrar, no upsert.)

**D3. Reemplazar horarios de un negocio**
```ts
await supabase.from('horarios').delete().eq('negocio_id', id);
await supabase.from('horarios').insert(horarios.map(h => ({ ...h, negocio_id: id })));
```
**D4. Fotos pendientes**
```ts
supabase.from('fotos')
  .select('id, negocio_id, resena_id, storage_path, creado_en, negocio:negocios ( nombre, slug )')
  .eq('estado', 'pendiente')
  .order('creado_en');
// Vista previa:
supabase.storage.from('fotos-moderacion').createSignedUrl(storage_path, 600);
```
**D5. Aprobar foto** (solo si el admin verificó: sin rostros ni placas)
```ts
const nuevo = `${negocio_id}/${crypto.randomUUID()}.webp`;
await supabase.storage.from('fotos-moderacion')
  .move(storage_path, nuevo, { destinationBucket: 'fotos-publicas' });
await supabase.from('fotos').update({
  estado: 'aprobada', sin_rostros_verificado: true,
  storage_path: nuevo, moderado_en: new Date().toISOString(),
}).eq('id', fotoId);
```
**D6. Rechazar foto**
```ts
await supabase.storage.from('fotos-moderacion').remove([storage_path]);
await supabase.from('fotos').update({ estado: 'rechazada', moderado_en: new Date().toISOString() }).eq('id', fotoId);
```
**D7. Marcar portada**: `update({ es_portada: false }).eq('negocio_id', id).eq('es_portada', true)` y luego
`update({ es_portada: true }).eq('id', fotoId)` (índice único: una portada por negocio).

**D8. Reseñas pendientes / moderar**
```ts
supabase.from('resenas')
  .select('id, negocio_id, calificacion, texto, autor_alias, creado_en, estado, negocio:negocios ( nombre, slug )')
  .eq('estado', 'pendiente').order('creado_en');
supabase.from('resenas').update({ estado: 'aprobada' /* | 'rechazada' */, moderado_en: new Date().toISOString() }).eq('id', id);
```
**D9. Sugerencias**
```ts
supabase.from('sugerencias').select('*').eq('estado', 'nueva').order('creado_en');
supabase.from('sugerencias').update({ estado: 'aceptada' /* | 'descartada' */ }).eq('id', id);
```
Una sugerencia `baja` se atiende poniendo el negocio en `estado: 'oculto'` (D2).

**D10. Rutas y paradas** — `from('rutas').insert/update` y para paradas, reemplazo completo:
`delete().eq('ruta_id', id)` + `insert([{ ruta_id, negocio_id, orden, nota }])`.
El `trazado` lo carga el script offline del backend.

---

## 4. Lógica compartida: `estaAbierto` (`src/lib/horario.ts`)

Debe dar **exactamente** el mismo resultado que `public.abierto_en()` en SQL.

```
estaAbierto(horarios: Horario[], ahora: Date = new Date()): boolean
  1. Obtener día (0–6) y hora "HH:MM:SS" de `ahora` en America/Tijuana
     con Intl.DateTimeFormat('en-US', { timeZone: 'America/Tijuana', weekday, hour12: false, ... }).
  2. ayer = (dia + 6) % 7
  3. abierto si existe h tal que:
       (h.abre <  h.cierra && h.dia === dia  && hora >= h.abre && hora < h.cierra) ||
       (h.cierra <= h.abre && h.dia === dia  && hora >= h.abre) ||
       (h.cierra <= h.abre && h.dia === ayer && hora <  h.cierra)
     (comparar strings "HH:MM:SS" funciona porque tienen ancho fijo; "24:00:00" > cualquier hora)
```
Casos de prueba mínimos (QA): viernes 20:00–02:00 → abierto sábado 01:30, cerrado sábado 02:00;
00:00–24:00 → siempre abierto ese día; lunes 08:00–14:00 → cerrado lunes 14:00.

---

## 5. Lo que NO existe en v0.1 (no lo llamen)

Reclamo de ficha por el dueño, cuentas de negocio, bazar, "contrata para tu evento",
búsqueda en servidor, transformaciones de imagen de Supabase, llamadas a OpenRouteService
desde el navegador, Edge Functions.
