# Estado de implementación

| Fase | Implementación |
| --- | --- |
| 1 · Base | Proyecto React/Vite, TypeScript estricto, Tailwind, tipografías locales, identidad de LaPicá y repositorio DEMO persistente. |
| 2 · Exploración | Portada, 60 locales ficticios, catálogo de 16 regiones y 346 comunas, filtros compartibles, mapa MapLibre con agrupación, listado móvil y escritorio, fichas y favoritos. |
| 3 · Comunidad | Roles DEMO, ingreso a cuentas existentes, solicitudes públicas con revisión privada, reseñas, reportes, propietarios, horarios, precios, fotos, promociones y jornadas temporales. |
| 4 · LIVE | Repositorio Supabase, ocho migraciones en el repositorio, PostGIS, permisos RLS, bucket privado y procedimientos de configuración. |
| 5 · PWA e infraestructura | Manifest, iconos instalables, Workbox, modo offline, avisos de conexión y actualización, Cloudflare Static Assets y pruebas locales. |

## Verificación local

| Prueba | Resultado |
| --- | --- |
| `npm run lint` y `npm run typecheck` | Correctos. |
| `npm run test` | 19 pruebas aprobadas (Vitest y Testing Library). |
| `npm run test:db` | Se ejecutaron las ocho migraciones y la semilla en PostgreSQL embebido. Se comprobó el envío anónimo, la deduplicación por RUT y la revisión exclusivamente administrativa, además de PostGIS, RLS, Storage y planes. |
| `npm run test:e2e` | 25 pruebas aprobadas en Chromium. Incluyen Aportar sin sesión y con solo cuatro campos, validación de RUT, revisión administrativa y retiro del registro público. Resoluciones: 360×800, 390×844, 430×932, 768×1024, 1366×768 y 1920×1080. |
| `npm run build` | Correcto; genera `dist/`, manifest y service worker. Vite advierte del tamaño de MapLibre, que se carga al abrir un mapa, y de anotaciones de optimización de Zod. |
| `npm run preview:cloudflare` | Wrangler local sirvió una ficha por URL directa, el manifest y el service worker. Se verificaron el HTML con revalidación, `sw.js` con `no-store` y los assets con hash como `immutable`. |
| `npm audit` | 0 vulnerabilidades reportadas en el lockfile de esta revisión. |

En Chromium se probaron los estilos reales Positron y Dark de OpenFreeMap, el cambio de tema sin recrear el mapa, la conservación de la selección y el respaldo esquemático al bloquear el proveedor.

En [Cloudflare LIVE](https://lapica-app.riceware-ai.workers.dev/explorar?comuna=molina) se verificaron ambos estilos, la carga de teselas vectoriales, la atribución de OpenStreetMap y la respuesta del catálogo de Supabase.

Se publicó el nuevo formulario de [Aportar](https://lapica-app.riceware-ai.workers.dev/aportar) con `20261205000200_contribution_requests.sql` aplicada sin semilla y `auth.enable_signup = false`. En LIVE se verificaron los cuatro campos públicos, el rechazo de un RUT inválido, el bloqueo anónimo de la lista administrativa y la redirección de `/registro` a `/login`. El envío válido y su revisión se probaron localmente.

En Cloudflare LIVE se verificó la cabecera móvil con LaPicá a la izquierda y la ubicación y el avatar a la derecha. La tarjeta de perfil abre debajo del avatar, alineada al borde derecho. Se probaron también la barra inferior de cuatro accesos y la visibilidad de «Instalar LaPicá» según el modo de apertura. Los roles y el aviso nativo de instalación simulado se verificaron en Chromium local.

La migración `20261205000100_business_plan.sql` se aplicó a Supabase LIVE sin semilla. En Cloudflare se verificaron la portada sin footer, la página de planes y el acceso del plan gratuito a Aportar vía inicio de sesión. La API pública y la ficha se verificaron con el local gratuito existente.

Lighthouse 12.8.2, perfil móvil simulado sobre Wrangler local:

| Página | Performance | Accesibilidad | Buenas prácticas | SEO |
| --- | ---: | ---: | ---: | ---: |
| Inicio | 84 | 100 | 100 | 100 |
| Ficha de El Italiano del Maule | 88 | 100 | 100 | 100 |

La portada quedó por debajo del objetivo de rendimiento de 85. En la medición, la imagen principal marcó un LCP de 4,0 s; es el mayor margen de mejora detectado en la portada.

## Límites

- El Plan Negocio se activa por establecimiento mediante `business_until` desde administración de base de datos; una cuenta con un local activo asignado figura como Premium. El precio anunciado es $2.999 CLP/mes. No hay cobros, destino de contacto, estadísticas de visitas ni QR habilitados.

- Los datos ficticios se concentran en el Maule. La cobertura restante aporta el catálogo geográfico y el soporte de publicación, no un censo de negocios reales.
- LIVE usa cartografía de OpenFreeMap; DEMO usa el mapa esquemático por defecto. No se guardan teselas ni fotos de Storage para uso offline.
- El entorno LIVE está conectado a Supabase y desplegado en Cloudflare. La prueba integral HTTP de Auth, PostgREST y Storage con Supabase local requiere Docker.
- Se probó la carga offline en Chromium. La instalación nativa en iOS queda para una prueba en dispositivo.
