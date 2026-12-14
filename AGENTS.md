# LaPicá

- React + Vite en TypeScript estricto. Interfaz en español de Chile, precios CLP sin decimales.
- `src/repositories/` es el límite de acceso a datos. DEMO es local y predeterminado; LIVE usa Supabase con RLS. El frontend nunca usa service_role ni decide permisos LIVE por sí solo.
- Compartir utilidades de búsqueda, estado y validación. Las coordenadas GeoJSON y PostGIS se expresan como longitud, latitud; fechas en UTC y horarios en la zona IANA del local.
- Pedir GPS únicamente por acción del usuario. No guardar su posición GPS ni almacenar teselas offline.
- Usar datos ficticios, recursos locales y mapas deterministas en pruebas. No ejecutar despliegues, migraciones remotas ni operaciones que generen gastos sin autorización.
- Verificar lint, typecheck, unitarias, build y E2E; actualizar `docs/IMPLEMENTATION_STATUS.md` con resultados reales.
