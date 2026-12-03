# Base de datos de Antojitos MXL (Supabase)

Guía paso a paso, sin experiencia previa. Todo es gratis (plan Free).

## Archivos

| Archivo | Para qué |
|---|---|
| `migrations/20261109120000_inicial.sql` | Crea tablas, seguridad (RLS), funciones, buckets de fotos y las 10 categorías |
| `migrations/20261202120000_notas_privadas.sql` | Hace privada la nota de autorización del dueño (tabla `negocios_notas`, solo admin) |
| `seed.sql` | 6 negocios de DEMOSTRACIÓN (ficticios) y la ruta "ruta-de-la-asada" |
| `../data/negocios.plantilla.csv` | Plantilla para capturar negocios reales |
| `../scripts/csv-a-sql.mjs` | Convierte `data/negocios.csv` en SQL para pegar en Supabase |

## 1. Crear el proyecto

1. Entra a <https://supabase.com> y crea una cuenta (puedes usar GitHub).
2. Clic en **New project**. Elige tu organización, ponle nombre (por ejemplo `antojitos-mxl`).
3. Escribe una **Database Password** y guárdala en un lugar seguro (no la vas a usar en la app).
4. Región: elige la más cercana a Mexicali (por ejemplo **West US (North California)**).
5. Plan **Free**. Clic en **Create new project** y espera un par de minutos.

## 2. Habilitar PostGIS

1. Menú izquierdo: **Database** > **Extensions**.
2. Busca `postgis` y activa el interruptor. Si te pide esquema, elige `extensions`.

(La migración también lo intenta activar sola, pero así queda confirmado.)

## 3. Pegar la migración

1. Menú izquierdo: **SQL Editor** > **New query**.
2. Abre en tu computadora `supabase/migrations/20261109120000_inicial.sql`, copia **todo** el contenido y pégalo.
3. Clic en **Run**. Debe decir `Success. No rows returned`.
4. Córrela **una sola vez**. Si te equivocas y quieres empezar de cero, lo más fácil es crear un proyecto nuevo.

### Migraciones posteriores

Después de la inicial, pega cada una en orden, **una sola vez** cada una (SQL Editor > New query > pegar todo > **Run**):

1. `migrations/20261202120000_notas_privadas.sql` — mueve la nota interna de autorización a una tabla que solo ve el admin (antes se podía leer públicamente). Si la corres dos veces marca error pero no cambia nada.

## 4. Pegar el seed (datos demo)

1. **SQL Editor** > **New query**.
2. Copia todo `supabase/seed.sql`, pégalo y clic en **Run**.
3. Revisa en **Table Editor** > `negocios`: deben aparecer 6 negocios que empiezan con "Demo –".
4. Antes del lanzamiento puedes borrarlos con las dos líneas `delete` que están al inicio de `seed.sql`.

## 5. Marcarte como administrador

1. Abre la app (o usa **Authentication** > **Users** > **Add user** > **Create new user** con tu correo) e inicia sesión una vez con tu correo, para que exista tu usuario.
2. **SQL Editor** > **New query**, pega esto cambiando el correo por el tuyo, y **Run**:

```sql
update public.perfiles set es_admin = true
 where id = (select id from auth.users where email = 'TU_CORREO@ejemplo.com');
```

3. Supabase siempre responde `Success. No rows returned`, aunque sí haya cambiado. Para confirmarlo corre:

```sql
select u.email, p.es_admin from auth.users u left join public.perfiles p on p.id = u.id;
```

   Debe salir tu correo con `es_admin = true`. Si sale `false`, el correo no coincide; si no sale nada, aún no has iniciado sesión.

Nadie más puede darse permisos de admin: solo se hace así, por SQL.

## 6. Copiar la URL y la llave publishable a `.env.local`

1. **Project Settings** (engrane) > **API Keys**: copia la llave **publishable** (`sb_publishable_...`).
   No uses las "Legacy API keys" (anon / service_role): Supabase las retira en 2027.
2. La **Project URL** está en el botón **Connect** (arriba) o en **Project Settings** > **Data API**.
   También sale de la barra del navegador: `supabase.com/dashboard/project/ABCD` → `https://ABCD.supabase.co`.
3. En la raíz del proyecto de la app, crea el archivo `.env.local`:

```
NEXT_PUBLIC_SUPABASE_URL=https://xxxxxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

   > En Windows, el Bloc de notas lo guarda como `.env.local.txt` y entonces la app no lo lee.
   > Al guardar elige "Todos los archivos" o renómbralo quitando el `.txt`.
   > (La app también acepta el nombre viejo `NEXT_PUBLIC_SUPABASE_ANON_KEY`.)

4. **Nunca** pegues la llave **secret** (`sb_secret_...`, antes `service_role`) en la app, en Vercel
   ni en ningún archivo del repositorio: se salta toda la seguridad.
5. En Vercel: **Settings** > **Environment Variables**, agrega las mismas dos variables.

Para que el enlace mágico de inicio de sesión funcione: **Authentication** > **URL Configuration**, pon tu dirección (`http://localhost:3000` en desarrollo y la de Vercel en producción) en **Site URL** y en **Redirect URLs** agrega `http://localhost:3000/auth/listo` y la equivalente de producción.

## 7. Cargar negocios reales (opcional)

1. Copia `data/negocios.plantilla.csv` como `data/negocios.csv` y llénalo (una fila por negocio; la fila de ejemplo es ficticia, bórrala).
   - `horario`: `20:00-02:00` (24 h; si cierra después de medianoche, así). Varios turnos: `09:00-14:00;18:00-24:00`.
   - `dias`: `lun,mar,vie` o rangos `lun-vie` o `todos`.
   - `autorizado`: `si` solo si el dueño dio permiso. Con `no` el negocio queda pendiente y NO se publica.
2. En la terminal (Node 22): `node scripts/csv-a-sql.mjs`
3. Se crea `data/negocios.sql` y se muestran advertencias (datos inválidos). Pégalo en el SQL Editor y **Run**. Es seguro repetirlo.

## Cómo probar que quedó bien

En **SQL Editor**:

```sql
select nombre, categoria_slug, distancia_m, abierto_ahora
from public.negocios_cercanos(32.6245, -115.4523, 20000, null);
```

Deben salir los 6 negocios demo ordenados por distancia.

## Notas importantes

- El proyecto Free **se pausa tras ~1 semana sin actividad**; entra al panel y pulsa **Restore** si pasa.
- Fotos: se suben a `fotos-moderacion` (privado) y el admin las aprueba moviéndolas a `fotos-publicas`. Tamaño máximo 2 MB, WebP o JPEG.
- Sin autorización del dueño (`autorizado_por_dueno`) la base de datos **no deja** publicar un negocio.
