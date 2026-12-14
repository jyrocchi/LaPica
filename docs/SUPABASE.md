# Supabase local y LIVE

## Pruebas locales con el stack completo

Necesitas Docker y la [CLI de Supabase](https://supabase.com/docs/guides/local-development). Desde el repositorio:

```sh
npx supabase start
npx supabase db reset --local
npx supabase status
```

`db reset --local` reconstruye el entorno local y carga `supabase/seed.sql`. Úsalo únicamente en una instancia local descartable. Copia `.env.example` a `.env.local`, configura:

```dotenv
VITE_APP_MODE=live
VITE_SUPABASE_URL=http://127.0.0.1:54321
VITE_SUPABASE_PUBLISHABLE_KEY=<clave publishable o anon local mostrada por la CLI>
```

Reinicia Vite. Crea una cuenta confirmada desde **Authentication → Users** en Supabase Studio; el registro público está deshabilitado. Usa el SQL Editor local o un cliente PostgreSQL con privilegios para otorgar el **primer** acceso administrativo a esa cuenta:

```sql
update public.profiles
set role = 'administrador'
where id = (
  select id from auth.users
  where email = 'administrador@example.invalid' and email_confirmed_at is not null
);
```

Reemplaza el correo por el de tu cuenta de prueba. El usuario no puede cambiar su rol desde la aplicación. Desde Administración → Establecimientos puedes autorizar propietarios mediante el correo de una cuenta confirmada.

Para ejecutar las mismas comprobaciones SQL sobre la base local sembrada mediante un cliente propietario de la base:

```sh
psql 'postgresql://postgres:postgres@127.0.0.1:54322/postgres' -v ON_ERROR_STOP=1 -f supabase/tests/rls.sql
```

El script revierte los datos que crea. Usa una base recién sembrada para los conteos esperados. `npm run test:db` usa PostgreSQL embebido con PostGIS y define las interfaces mínimas de Auth y Storage. Valida las migraciones, restricciones y permisos SQL; no reemplaza la prueba de Supabase Auth, PostgREST o Storage vía HTTP.

## Instancia alojada

Solo con autorización: vincula el proyecto correcto con `npx supabase link --project-ref <id>`; revisa la lista de migraciones con `npx supabase db push --dry-run` y aplica con `npx supabase db push`. No cargues `seed.sql` en el entorno real. Conserva las redirecciones LIVE de Auth y deshabilita el registro público con `auth.enable_signup = false` en la configuración remota. No envíes la configuración local con URLs de localhost. Usa las variables LIVE de ese proyecto al compilar Vite; nunca expongas `service_role` en el código cliente.

El esquema queda con catálogos geográficos y gastronómicos. Administración puede crear establecimientos y moderar las sugerencias anteriores; las nuevas solicitudes no crean fichas automáticamente. Los horarios usan zona IANA, y las jornadas y promociones se guardan como `timestamptz`.

## Aportes públicos

**Aportar** permite enviar sin sesión únicamente RUT, nombre, empresa y motivo. El servidor valida el dígito verificador y acepta, como máximo, una solicitud pendiente por RUT. Solo los administradores pueden consultar y marcar solicitudes como revisadas. Las reseñas y reportes mantienen sus RPC autenticadas; las fotos usan un bucket privado con URLs firmadas temporales.
