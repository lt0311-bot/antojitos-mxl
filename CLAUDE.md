# CLAUDE.md — Antojitos MXL

Plataforma gratuita y social para descubrir comida informal en Mexicali, B.C.
Ver `PLAN.md` para visión, fases y enjambre de agentes.

## Idioma
- Toda la UI, textos y comentarios de producto en **español de México** (tono cercano, norteño).
- Código y nombres de variables en inglés.

## Stack
- Next.js (App Router) + TypeScript + Tailwind, PWA.
- Supabase: Postgres + PostGIS, Auth, Storage (fotos).
- Leaflet + OpenStreetMap. Rutas con OpenRouteService.
- Deploy en Vercel.

## Reglas para el orquestador
- Delegar a los agentes de `.claude/agents/` según su especialidad; lanzar en paralelo
  las tareas que no dependan entre sí.
- Todo cambio de esquema pasa primero por `arquitecto` y se documenta en `docs/esquema.sql`.
- Antes de dar algo por terminado, pasar por `qa-revisor`.
- Prioridad absoluta: carga rápida en celular con señal débil.

## Restricciones
- Costo de infraestructura $0 mientras no se alcancen las métricas de PLAN.md §6.
- Nunca copiar datos/fotos de Google Maps, Facebook u otras plataformas.
- **Cero rostros**: no se publican fotos con caras visibles (ni placas de autos). Solo comida,
  puesto, letrero y menú. Toda ficha y foto requiere autorización del dueño/vendedor
  (campo `autorizado_por_dueno` obligatorio; sin él no se publica). Las fotos de usuarios
  quedan en moderación hasta aprobarse.
- Nunca cobrar a puestos pequeños.
- Enlace a Fiestalogía: discreto, en el footer y en la sección "Para tu evento".
