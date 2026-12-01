# Arquitectura — Antojitos MXL v0.1 (MVP)

Documentos hermanos: `docs/esquema.sql` (base de datos, RLS, storage, seed) y
`docs/contratos.md` (tipos TypeScript y llamadas exactas de supabase-js).

**Alcance v0.1:** mapa con filtros, ficha, rutas temáticas, reseñas con foto moderadas,
sugerir negocio (incluye "quiero que me quiten"), panel admin mínimo, enlace a Fiestalogía.
**Fuera:** reclamo de ficha por el dueño (v0.2), PWA offline completa (v0.2), bazar y
eventos (v0.3+).

Principios: lo más simple que funcione · $0 en planes gratis · móvil primero con señal débil.

---

## 1. Componentes

```
 Celular (navegador)
 ┌──────────────────────────────────────────────┐
 │ Next.js (App Router) + Tailwind              │
 │  • Páginas ISR: /n/[slug], /rutas, /rutas/[slug], /para-tu-evento
 │  • Cliente: mapa Leaflet (import dinámico), filtros, formularios
 │  • /admin (client-side, requiere es_admin)    │
 └──────────────┬───────────────────────────────┘
                │ supabase-js (anon key + JWT del usuario)
                ▼
 Supabase (plan free)
 ┌──────────────────────────────────────────────┐
 │ PostgREST ─► Postgres 15 + PostGIS            │
 │   tablas + RLS + RPC negocios_cercanos        │
 │ Auth (enlace mágico por correo)               │
 │ Storage: fotos-moderacion (privado)           │
 │          fotos-publicas  (público, CDN)       │
 └──────────────────────────────────────────────┘
 Tiles: OpenStreetMap      Vercel Hobby: hosting + ISR
 Script offline (backend): OpenRouteService → rutas.trazado (GeoJSON)
```

No hay servidor propio, ni API routes, ni Edge Functions: el frontend habla directo con
Supabase y **RLS es la capa de seguridad**.

## 2. Modelo de datos (resumen)

| Tabla | Para qué | Notas clave |
|---|---|---|
| `perfiles` | 1 renglón por usuario de Auth | `es_admin` booleano; se crea por trigger |
| `categorias` | Filtros y pines | `slug`, `emoji`, `orden`; seed de 10 |
| `negocios` | La ficha | `lat/lng` + `ubicacion geography(Point,4326)` generada; `estado` + `autorizado_por_dueno` |
| `horarios` | Turnos por día | `dia` 0–6 (0=domingo); cruce de medianoche si `cierra <= abre` |
| `fotos` | Galería y fotos de reseña | `estado` de moderación + `sin_rostros_verificado` |
| `rutas` / `paradas_ruta` | Rutas temáticas | `trazado` GeoJSON precalculado; paradas con `orden` y `nota` |
| `resenas` | Calificación 1–5 + texto ≤ 500 | moderadas; una por usuario por negocio |
| `sugerencias` | Proponer / corregir / pedir baja | anónimas permitidas; solo admin lee |

## 3. Reglas de visibilidad (en RLS, no en el frontend)

- **Negocio** visible ⇔ `estado = 'publicado' AND autorizado_por_dueno = true`.
  Además un `CHECK` impide guardar `publicado` sin autorización (defensa en profundidad).
- **Foto** visible ⇔ `estado = 'aprobada' AND sin_rostros_verificado = true` y su negocio visible.
- **Reseña** visible ⇔ `aprobada` y negocio visible. El autor ve las suyas.
- **Horarios / paradas** visibles solo si su negocio (y ruta) lo es.
- **Sugerencias**: insertar cualquiera, leer solo admin.
- **Admin**: política `for all` en cada tabla con `public.es_admin()` (SECURITY DEFINER para
  evitar recursión de RLS sobre `perfiles`). Nadie puede auto-otorgarse `es_admin`
  (no hay política de update para usuarios). El primer admin se marca a mano por SQL.
- La RPC `negocios_cercanos` es SECURITY INVOKER (respeta RLS) **y** además filtra
  visibilidad explícitamente, para que un admin con sesión vea el mapa igual que el público.

## 4. Flujos

**Explorar (mapa):** el cliente pide GPS → `rpc('negocios_cercanos', {lat,lng,radio_m,categoria_slug})`.
Sin GPS: centro de Mexicali y 20 km. La RPC devuelve hasta 500 negocios con
`distancia_m`, `abierto_ahora`, portada y promedio en **una sola llamada** (≈30 KB gzip).
"Abierto ahora" y búsqueda por nombre se filtran en el cliente sobre ese resultado.

**Ficha:** página ISR (revalidate 10 min) con una sola consulta embebida
(negocio + categoría + horarios + fotos + 20 reseñas + promedio). "Abierto ahora" se calcula
en el cliente con `estaAbierto()` (misma lógica que SQL) para que no quede viejo por el caché.

**Rutas:** ISR (1 h). Una consulta trae ruta + paradas ordenadas + negocios + horarios.
El trazado ya viene en `rutas.trazado`; si es null se unen las paradas en línea recta.

**Reseña con foto:** login por enlace mágico → insert en `resenas` (entra `pendiente`) →
el cliente comprime la foto a WebP ≤ 1280 px (quita EXIF/GPS) → sube a
`fotos-moderacion/{user_id}/…` → insert en `fotos` (`pendiente`, `sin_rostros_verificado=false`).

**Moderación (admin):** ve pendientes con URL firmada → si no hay caras ni placas, **mueve** el
archivo a `fotos-publicas/{negocio_id}/…` y marca `aprobada` + `sin_rostros_verificado=true`.
Rechazo = borrar archivo + `rechazada`. Reseñas y sugerencias: cambio de estado.

**Alta de negocio:** solo admin (desde sugerencias o datos de campo de `investigador-campo`).
Queda `pendiente` hasta registrar `autorizado_por_dueno=true` + `fecha_autorizacion` (+ nota de
cómo se obtuvo); entonces puede pasar a `publicado`. **Baja:** sugerencia tipo `baja` → admin pone `oculto`.

## 5. Decisiones y su porqué

1. **Supabase directo desde el cliente, sin backend propio.** Menos piezas, $0, y RLS da
   seguridad declarativa auditable en un solo archivo SQL.
2. **`lat/lng` como fuente de verdad + `geography` generada.** Cargar CSV y leer desde JS es
   trivial con números; PostGIS sigue teniendo su índice GiST para `ST_DWithin`. Evita que el
   frontend tenga que decodificar WKB.
3. **Una RPC para mapa y lista** (no una por caso). Con < 500 negocios es más rápido traer todo
   una vez y filtrar en el celular que hacer viajes extra con mala señal. Revisar al pasar de ~500.
4. **`abierto_ahora` en SQL con `America/Tijuana`** y la misma lógica replicada en el cliente
   para páginas cacheadas. Mexicali usa la zona de Tijuana (incluye horario de verano).
5. **Horario = turno que abre en `dia`**; `cierra <= abre` significa que cruza medianoche.
   Cubre puestos nocturnos (20:00–02:00) sin columnas extra; `24:00` = hasta medianoche.
6. **Dos buckets** (privado para moderación, público para aprobadas). Garantiza que una foto
   con rostros nunca tenga URL pública; las aprobadas se sirven por CDN sin firmar (rápido).
7. **Compresión en el cliente.** Las transformaciones de imagen de Supabase no están en el plan
   gratis; WebP ≤ 1280 px ≈ 100–200 KB y quita metadatos de ubicación del celular.
8. **Trazados precalculados** (script offline con OpenRouteService → `rutas.trazado`). La key de
   ORS nunca va al navegador y no gastamos cuota por visita.
9. **Admin = booleano en `perfiles`.** Lo más simple; no hay roles intermedios en v0.1.
10. **Sugerencias anónimas** con honeypot en el formulario. Si llega spam, se agrega captcha
    (Turnstile gratis) o se exige sesión — cambio pequeño.
11. **"Quiero que me quiten" reutiliza `sugerencias`** (tipo `baja`) en vez de una tabla nueva.
12. **Ubicación aproximada** (`ubicacion_aproximada`): cuando el puesto está en la casa del
    dueño, el mapa dibuja un círculo, no un pin exacto (PLAN §5).
13. **ISR para fichas y rutas, cliente para el mapa.** HTML ligero cacheado en el CDN de Vercel
    (SEO local + carga < 2 s en 3G); Leaflet se carga con `dynamic(..., { ssr: false })`.

## 6. Reparto de trabajo (Fase 1, en paralelo)

- **backend-supabase:** convertir `docs/esquema.sql` en `supabase/migrations/0001_inicial.sql`;
  verificar cada llamada de `contratos.md` §3 con la anon key; script de importación de
  `data/negocios.csv`; script offline de trazados ORS. No cambia nombres sin pasar por el arquitecto.
- **frontend-mapa:** implementar contra `contratos.md` (tipos y llamadas exactas), con mocks
  mientras el backend no esté listo. Incluye `/admin` mínimo y `estaAbierto()`.
- **curador-rutas:** contenido de las 4 rutas (`nombre`, `descripcion`, `tema`, `color`,
  paradas con `orden` y `nota`).
- **qa-revisor:** pruebas de RLS (anon no ve pendientes/ocultos/fotos sin verificar; usuario no
  puede aprobar ni hacerse admin), casos de horario de `contratos.md` §4, peso de página.

## 7. Límites del plan gratis y riesgos

- Supabase free: 500 MB BD, 1 GB storage (≈ 6,000 fotos de 150 KB), 5 GB egress/mes.
  Fotos por CDN y páginas ISR mantienen el egress bajo.
- **El proyecto free se pausa tras ~1 semana sin actividad**: antes del lanzamiento, un cron
  gratis (p. ej. GitHub Actions) que haga una consulta diaria.
- Tiles de OSM: respetar su política de uso (atribución visible, sin descargas masivas). Si
  crece el tráfico, cambiar a un proveedor de tiles con plan gratis.
- Aviso de privacidad: se guardan correo (Auth) y, opcionalmente, `contacto` en sugerencias.
  El usuario puede borrar sus reseñas; borrar la cuenta borra reseñas (cascade).
