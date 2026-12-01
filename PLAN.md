# Antojitos MXL (nombre provisional) — Plan del proyecto

Plataforma social y gratuita para descubrir comida informal en Mexicali, B.C.:
food trucks, carretas, puestos de asada, tortas, mariscos, hot dogs, elotes, etc.
Se construye con un **enjambre de agentes de IA** (Claude Code) como caso de estudio
público para posicionar al autor como creador de plataformas con IA avanzada.

---

## 1. Por qué esta idea (y no otra, por ahora)

| Idea | Impacto social | Lo puedes hacer solo | Vitrina para ti | Sinergia Fiestalogía |
|---|---|---|---|---|
| **Mapa de comida informal** | Alto: da visibilidad gratis a negocios sin web | Sí | Muy alta (visual, local, compartible) | Alta: "contrata este food truck para tu fiesta" |
| Bazar / mercado local | Alto | No: requiere vendedores y moderación desde el día 1 | Media | Media |
| Directorio de oficios (plomeros, albañiles) | Alto | Parcial | Media | Baja |

**Recomendación:** empezar con el mapa de comida. Es la que mejor se resuelve con un
enjambre de agentes, se lanza en semanas y la comunidad la llena sola. El bazar puede
ser la **fase 2** reutilizando la misma base (perfiles de negocio, mapa, reseñas).

## 2. Funcionalidades

### MVP (v0.1) — 3 a 4 semanas
- Mapa de Mexicali con pines por categoría (asada, tortas, mariscos, hot dogs, birria…).
- Ficha del negocio: nombre, fotos, ubicación, horario, días, rango de precio, WhatsApp/Facebook, "acepta tarjeta".
- Búsqueda y filtros: categoría, "abierto ahora", cercanía.
- **Rutas temáticas**: "Ruta de la Asada", "Ruta de la Torta", "Ruta Nocturna", "Ruta del Marisco". Cada ruta = lista ordenada de paradas + trazado en el mapa.
- Recomendaciones de usuarios (reseña corta + foto + calificación) con moderación simple.
- "Sugerir un negocio" (cualquiera puede proponer; tú apruebas).
- Banner/sección discreta: "¿Organizas una fiesta? → Fiestalogía".

### v0.2
- El dueño **reclama** su ficha (verificación por WhatsApp) y la actualiza.
- PWA instalable en el celular, funciona con mala señal.
- Compartir ruta por WhatsApp con imagen generada.

### v0.3+
- "Contrata para tu evento": food trucks que hacen eventos, enlazado con Fiestalogía.
- Bazar / mercado sobre la misma base.
- Monetización opcional (nunca cobrar al puesto pequeño): patrocinio de rutas, destacados para food trucks grandes, eventos.

## 3. Stack (costo ≈ $0 al inicio)

| Pieza | Elección | Costo |
|---|---|---|
| Frontend | Next.js + Tailwind (PWA) | gratis |
| Hosting | Vercel (plan Hobby) | gratis |
| Base de datos + auth + fotos | Supabase (plan free: Postgres + PostGIS + Storage) | gratis |
| Mapas | Leaflet + OpenStreetMap (sin Google Maps) | gratis |
| Rutas a pie/auto | OSRM público u OpenRouteService (key gratis) | gratis |
| Dominio | p. ej. `.com.mx` o subdominio de Fiestalogía | ~$300–500 MXN/año |
| IA para construir | Claude Code con tu plan Pro (subagentes incluidos) | ya lo pagas |

**APIs que pedirás (todas gratuitas):** cuenta de Supabase, cuenta de Vercel, cuenta de GitHub,
key de OpenRouteService. **No necesitas API de Anthropic** para construir.
Solo la pedirías más adelante si quieres funciones de IA *dentro* de la app
(p. ej. moderar reseñas o resumir opiniones con Haiku, centavos al mes).

## 4. El enjambre de agentes

Los agentes viven en `.claude/agents/`. Tú (o la sesión principal de Claude) actúa como
**orquestador**: reparte tareas, los agentes trabajan en paralelo y devuelven resultados.
Los de tareas mecánicas usan `haiku` para gastar menos de tu cuota Pro.

| Agente | Modelo | Responsabilidad |
|---|---|---|
| `arquitecto` | opus | Diseño técnico, esquema de BD, decide contratos entre agentes |
| `backend-supabase` | sonnet | Tablas, PostGIS, políticas RLS, funciones, seed de datos |
| `frontend-mapa` | sonnet | Next.js, mapa Leaflet, fichas, filtros, PWA |
| `curador-rutas` | sonnet | Diseña rutas temáticas y contenido local (textos, categorías) |
| `investigador-campo` | haiku | Organiza datos que TÚ recolectas (fotos, notas) en formato de carga |
| `qa-revisor` | sonnet | Revisa código, accesibilidad, rendimiento móvil, seguridad |
| `seo-difusion` | haiku | SEO local, textos para redes, posts del "making of" con IA |

### Flujo de trabajo por fase
1. **Fase 0 – Diseño:** `arquitecto` produce `docs/arquitectura.md` y `docs/esquema.sql`.
2. **Fase 1 – Construcción en paralelo:** `backend-supabase` y `frontend-mapa` trabajan a la vez
   contra el esquema; `curador-rutas` prepara las 4 rutas iniciales.
3. **Fase 2 – Datos:** tú sales a recorrer (fotos con permiso del dueño); `investigador-campo`
   convierte tus notas a `data/negocios.csv`.
4. **Fase 3 – Revisión:** `qa-revisor` audita todo antes de publicar.
5. **Fase 4 – Lanzamiento:** `seo-difusion` prepara lanzamiento y la serie
   "Construí una plataforma con un enjambre de IA".

### Ejemplo de orden al orquestador
> "Usa al agente arquitecto para diseñar el esquema. Cuando termine, lanza en paralelo
> backend-supabase y frontend-mapa con ese esquema, y curador-rutas para la Ruta de la Asada."

## 5. Reglas éticas y legales (importante)
- **No copiar datos ni fotos de Google Maps/Facebook** (viola sus términos). Datos propios o aportados por la comunidad.
- Pedir permiso al dueño antes de publicar fotos donde aparezcan personas.
- Ubicación aproximada si el puesto es en la casa del dueño.
- Botón "soy el dueño / quiero que me quiten".
- Aviso de privacidad simple (requisito en México si guardas datos de usuarios).

## 6. Cómo te vuelves conocido con esto
- Repo público en GitHub con los agentes visibles (`.claude/agents/`) — eso es tu portafolio.
- Bitácora semanal en LinkedIn/TikTok: "Semana 1: mi enjambre de 7 agentes diseñó la base de datos".
- Métrica para decidir si escalar: si en 2 meses hay **>100 negocios y >1,000 visitas/mes**, vale la pena invertir más (dominio propio, API de IA, bazar).

## 7. Próximos pasos
1. Elegir nombre y dominio.
2. Crear cuentas: GitHub, Supabase, Vercel.
3. Abrir este proyecto en Claude Code y pedir: *"Fase 0: usa al agente arquitecto"*.
4. Mientras tanto: hacer una lista de 20–30 puestos que ya conoces para la Ruta de la Asada y la Ruta de la Torta.
