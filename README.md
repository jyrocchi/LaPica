# LaPicá · El hambre tiene mapa

> **⚠️ Prototipo web** — Datos ficticios (concentrados en el Maule). No hay cobros, estadísticas ni QR habilitados.

🔗 **Acceso LIVE:** https://lapica-app.riceware-ai.workers.dev

## Capturas del diseño

| Vista | Descripción |
|-------|-------------|
| **Portada** | Búsqueda principal, categorías y CTA a Aportar/Planes |
| **Mapa interactivo** | MapLibre GL + OpenFreeMap (Positron/Dark), agrupación, filtros combinables, geolocalización opcional |
| **Aportar** | Formulario público con RUT, nombre, empresa y motivo; validación de RUT chileno |
| **Planes** | Gratis ($0) vs Negocio ($2.999 CLP/mes) con beneficios diferenciados |
| **Perfil móvil** | Avatar con inicial, tarjeta con rol y opciones según permisos |
| **Administración** | Moderación de sugerencias, revisión de solicitudes, gestión de locales y categorías |

> Las capturas se pueden generar con `npm run build && npm run preview` o visitando la URL LIVE.

PWA gastronómica en español de Chile. Explora en el mapa o por listado, guarda locales y aporta datos del barrio. El piloto trae 60 locales ficticios repartidos entre Molina, Curicó y Talca, con un catálogo de 16 regiones y 346 comunas.

## Iniciar en DEMO

Usa Node.js 22.13 o superior y npm. Desde la raíz:

```sh
npm ci
npm run dev
```

Abre la URL que indica Vite (habitualmente `http://localhost:5173`). El modo DEMO es predeterminado y no requiere `.env`, cuenta ni claves. En **Perfil** puedes entrar como usuario, propietario o administrador y reiniciar los datos del navegador. Para probar **Aportar**, envía una solicitud ficticia sin iniciar sesión y revisa el resultado en **Administración → Revisar solicitudes de aporte** sin recargar la página. Las solicitudes DEMO solo duran mientras la app está abierta. Para probar jornadas, usa el negocio móvil **El Italiano del Maule** como propietario.

Molina aparece como ubicación seleccionada. El navegador pide GPS solo al tocar un control de ubicación. Las ubicaciones de los locales son ficticias y las distancias indicadas son aproximadas en línea recta.

En **Perfil → Apariencia** puedes elegir **Sistema**, **Claro** o **Noche**. La elección se guarda en el navegador y se aplica al mapa.

## Mapa y cartografía

En LIVE, MapLibre usa [OpenFreeMap](https://openfreemap.org/) por defecto: Positron en modo claro y Dark en modo noche, con datos de OpenStreetMap y atribución en el mapa. DEMO usa un esquema local de referencia para probar sin proveedor externo. Si el proveedor falla se muestra ese esquema; si WebGL no está disponible, queda el listado.

Para usar OpenFreeMap también en DEMO o configurar otro proveedor, indica las URLs de estilo en `.env.local`:

```dotenv
VITE_MAP_STYLE_URL=https://tiles.openfreemap.org/styles/positron
VITE_MAP_DARK_STYLE_URL=https://tiles.openfreemap.org/styles/dark
```

Si configuras un estilo claro propio y omites el nocturno, se usa ese estilo en ambos temas. La aplicación no precarga ni guarda teselas en Workbox.

## PWA

`npm run build` y luego `npm run preview` permiten probar manifest, service worker, actualización e interfaz offline en localhost. En **Perfil → LaPicá en tu pantalla** se muestra el botón de instalación cuando el navegador expone esa capacidad. En iOS, usa Safari → Compartir → Agregar a inicio. El service worker precarga el código y los recursos locales de la app. En LIVE, los favoritos y las fichas públicas consultadas se conservan localmente con la última sincronización; los estados de atención y las promociones no se presentan como actuales offline. Las consultas privadas y administrativas no pasan por la caché del service worker.

## Configurar Supabase

Consulta [Supabase local y LIVE](docs/SUPABASE.md) para levantar el entorno local, aplicar las migraciones, asignar el primer administrador y configurar el proveedor. DEMO y LIVE usan la misma interfaz de repositorio. No se aplican migraciones ni se conectan servicios al ejecutar DEMO.

## Cloudflare Workers con Static Assets

```sh
npm run preview:cloudflare  # validación local; normalmente http://localhost:8787
```

1. Selecciona el modo en `.env.local` antes de compilar. En LIVE indica solo la URL y la clave **publishable**.
2. Verifica las rutas directas con la previsualización de Wrangler.
3. Con autorización de despliegue, autentica Wrangler con `npx wrangler login` y ejecuta `npm run deploy`.
4. Wrangler publica `dist/` en el Worker `lapica-app` y entrega la URL de `workers.dev`. En LIVE, agrega esa URL a la configuración de redirecciones de Supabase Auth.

`wrangler.jsonc` configura el fallback SPA. `public/_headers` configura la caché y los encabezados. En una etapa posterior se pueden añadir endpoints `/api` con un Worker y dirigirlos primero al código mediante `assets.run_worker_first`; la navegación PWA ya excluye ese prefijo del fallback offline.

## Verificaciones

| Comando | Alcance |
| --- | --- |
| `npm run lint` / `npm run typecheck` | ESLint y TypeScript estricto |
| `npm test` / `npm run test:watch` | Vitest y React Testing Library |
| `npm run test:db` | Migraciones, PostGIS y RLS con PostgreSQL embebido |
| `npx playwright install chromium` | Instala el navegador de pruebas |
| `npm run test:e2e` | Compila y prueba la SPA y la PWA en Chromium |
| `npm run build` | Artefactos en `dist/` |

La suite E2E compila en DEMO con cartografía esquemática y coordenadas de prueba fijas, aunque exista un `.env.local` para LIVE.

## Estructura

- `src/pages/`, `src/components/`: rutas, exploración, fichas, mapa y paneles.
- `src/repositories/`: contrato de datos e implementaciones DEMO y Supabase.
- `src/utils/`, `src/features/`: filtros, reglas de atención, formularios y consultas.
- `supabase/migrations/`, `supabase/seed.sql`, `supabase/tests/`: esquema, datos locales de prueba y políticas.
- [Estado de implementación y validación](docs/IMPLEMENTATION_STATUS.md).
- [Créditos de imágenes y geografía](docs/ASSETS.md).