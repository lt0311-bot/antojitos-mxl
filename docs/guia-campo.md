# Guía de campo: cómo dar de alta un negocio

Esta guía explica cómo recorrer los puestos de Mexicali, pedir permiso y entregar los datos para que
los agentes los conviertan en fichas del mapa. No necesitas Excel: con notas en el celular basta.

## Resumen en 5 pasos

1. En el puesto: **pides permiso**, anotas la ficha y tomas fotos (sin caras ni placas).
2. En casa: pasas tus notas a un archivo de texto en `data/crudo/`.
3. Le pides a Claude: *"Usa investigador-campo para convertir data/crudo a data/negocios.csv"*.
4. Claude genera el SQL; tú lo pegas en Supabase → **SQL Editor** → **Run**.
5. Revisas en `/admin` → **Negocios** que todo esté bien.

---

## 1. Antes de salir

- Celular cargado y **con datos**: el panel no abre sin internet. Inicia sesión antes de salir en
  `https://antojitos-mxl.vercel.app/admin`. En la pestaña **Negocios** está el botón
  **📍 Mi ubicación**, que te da las coordenadas exactas del puesto.
- Si en algún lugar no hay señal, anota la referencia ("frente a…", "esquina de…") y saca las
  coordenadas después, ya con señal, parado en el mismo punto.
- Una app de notas: Notas, Google Keep, o un chat de WhatsApp contigo mismo.
- Ve a la hora en que el puesto está abierto pero **sin mucha clientela**, para no quitarle ventas.

## 2. Cómo pedir permiso (guion)

> "¡Buenas! Estoy armando un mapa gratuito de los puestos de comida de Mexicali, se llama
> Antojitos MXL. Es **gratis, no le cobro nada, ni ahora ni después**. ¿Me da permiso de poner
> su puesto en el mapa, con su horario y unas fotos de la comida y el puesto? No salen caras
> de nadie. Si un día ya no quiere aparecer, me avisa y lo quito."

- Si dice que **sí**: anota *quién* autorizó y *cómo* (de palabra, por WhatsApp…) y la fecha.
- Si dice que **no** o lo duda: **no se anota**. Sin permiso no se publica, nunca.
- Si pregunta "¿y cuánto cuesta?": nada, nunca se cobra a los puestos.
- Puedes pedirle su WhatsApp **solo si quiere** que los clientes le escriban. Es opcional.

## 3. Qué anotar (copia esta ficha en tu nota)

```
NOMBRE: Tacos El Güero
CATEGORIA: tacos
UBICACION: 32.62451, -115.45230
REFERENCIA: afuera del Oxxo de la Lázaro Cárdenas y Calle 3
COLONIA: Centro
HORARIO: 19:00-01:00
DIAS: mar-dom
PRECIO: 2
WHATSAPP: 6861234567
FACEBOOK:
TARJETA: no
PERMISO FOTOS: si
AUTORIZO: si, Don Chuy (dueño), de palabra, 5 dic 2026
NOTAS: la de asada es la especialidad; se pone solo en temporada de calor
```

Qué va en cada campo:

| Campo | Cómo llenarlo |
|---|---|
| NOMBRE | Como se llama el puesto (o como lo conoce la gente). |
| CATEGORIA | Una de: `asada`, `tacos`, `tortas`, `mariscos`, `hot-dogs`, `birria`, `elotes-y-snacks`, `comida-china-mexicana`, `postres`, `otros`. |
| UBICACION | Parado en el puesto, abre `/admin` → **Negocios** → **📍 Mi ubicación** → **Copiar**, y pégalo. **No** uses Google Maps. |
| REFERENCIA | Cómo encontrarlo: "frente a…", "esquina de…". |
| COLONIA | Si la sabes. |
| HORARIO | En 24 horas: `19:00-01:00`. Si cierra después de medianoche, así tal cual. Dos turnos: `08:00-13:00;18:00-23:00`. |
| DIAS | `lun-vie`, `vie,sab,dom`, o `todos`. |
| PRECIO | `1` barato, `2` normal, `3` caro. Si no sabes, déjalo vacío. |
| WHATSAPP | 10 dígitos, solo si el dueño quiere publicarlo. |
| FACEBOOK | Solo la dirección de su página, si el dueño quiere. No copies nada de ahí. |
| TARJETA | `si` / `no` / vacío si no sabes. |
| PERMISO FOTOS | `si` / `no`. |
| AUTORIZO | `si` + quién, cómo y cuándo. **Sin esto no se publica.** Se guarda como nota interna. |
| NOTAS | Lo que quieras recordar (especialidad, temporada…). Interno: solo lo ves tú en el panel. |

Si te falta un dato, déjalo vacío: **no inventes**. Es mejor una ficha incompleta que una equivocada.

## 4. Fotos

- Solo **comida, puesto, letrero o menú**. **Cero caras** (ni de lejos, ni reflejadas) y **cero placas** de autos.
- Pide permiso también para las fotos (campo PERMISO FOTOS).
- Unas 3 por puesto bastan: el platillo estrella, el puesto completo y el letrero o menú.
- Las fotos todavía no se suben al sitio (esa función viene después). Guárdalas en tu compu en
  `data/crudo/fotos/` con el nombre del puesto, por ejemplo `tacos-el-guero-1.jpg`.

## 5. Dónde dejar la información

Todo va en la carpeta **`data/crudo/`** del proyecto (`C:\Users\luis_\rutas\data\crudo\`).
Esa carpeta **no se sube a GitHub**, porque trae WhatsApp y nombres de los dueños.

1. Pasa tus notas del celular a la compu (WhatsApp Web, correo a ti mismo, o Keep en el navegador).
2. Crea un archivo de texto por día de recorrido, por ejemplo `data/crudo/2026-12-05.txt`, y pega
   las fichas una tras otra. Puedes usar el Bloc de notas (aquí la extensión `.txt` sí está bien).
3. Copia las fotos a `data/crudo/fotos/`.

**¿Y el Excel?** Es opcional. Si prefieres capturar directo en tabla, abre
`data/negocios.plantilla.csv` en Excel, borra la fila de ejemplo y guárdalo como
`data/negocios.csv` con el tipo **"CSV UTF-8 (delimitado por comas)"**. Antes de escribir los
WhatsApp, pon esa columna en formato **Texto**, porque Excel los convierte en `5.27E+11` y se pierden.
Si usas Excel, sáltate el paso 6 y pídele a Claude directamente el paso 7.

## 6. Pedirle a los agentes que lo conviertan

En Claude Code, escribe:

> Usa investigador-campo para convertir lo que hay en data/crudo a data/negocios.csv

El agente normaliza horarios y días, detecta duplicados y te dice qué fichas quedaron incompletas.
Revisa esa lista: si falta algo importante, complétalo en tu nota y repite.

## 7. Cargarlo a Supabase

Pídele a Claude: *"Genera el SQL de negocios"*. Corre `node scripts/csv-a-sql.mjs`, que crea
`data/negocios.sql` y muestra advertencias.

1. Abre `data/negocios.sql`, copia todo.
2. Supabase → **SQL Editor** → **New query** → pega → **Run**.
3. Es seguro repetirlo: un negocio que ya existe no se duplica (pero tampoco se modifica; para
   corregir uno ya cargado, pídeselo a Claude).

Los negocios con `autorizado: si` quedan **publicados**; los demás quedan **pendientes** y no se ven.

## 8. Revisar

- Entra a `/admin` → **Negocios**: ahí salen todos, con su estado.
- Abre el mapa y busca los nuevos.
- Cuando tengas suficientes reales, pídele a Claude que borre los 6 negocios de demostración.

## Si un dueño pide que lo quiten

En `/admin` → **Negocios** → **Ocultar**. Se quita del mapa al momento. Si te lo pide por el
formulario de sugerencias, aparece en la pestaña **Sugerencias** con el botón **Ocultar el negocio**.
