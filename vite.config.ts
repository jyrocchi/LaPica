import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => ({
  define: mode === 'e2e' ? {
    'import.meta.env.VITE_APP_MODE': '"demo"',
    'import.meta.env.VITE_MAP_STYLE_URL': '""',
    'import.meta.env.VITE_MAP_DARK_STYLE_URL': '""',
    'import.meta.env.VITE_DEFAULT_LAT': '"-35.115"',
    'import.meta.env.VITE_DEFAULT_LNG': '"-71.282"',
    'import.meta.env.VITE_DEFAULT_ZOOM': '"13"',
  } : undefined,
  plugins: [
    react(),
    tailwind(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      manifest: {
        id: '/', name: 'LaPicá', short_name: 'LaPicá', lang: 'es-CL',
        description: 'El hambre tiene mapa. Descubre picadas a lo largo de Chile.',
        start_url: '/', scope: '/', display: 'standalone',
        theme_color: '#FF5722', background_color: '#FFF8F0',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        clientsClaim: true,
        globPatterns: ['**/*.{js,css,html,svg,webp,png,woff2,geojson}'],
        globIgnores: ['**/MapView-*.*'],
        navigateFallbackDenylist: [/^\/api(?:\/|$)/],
        cleanupOutdatedCaches: true,
        runtimeCaching: [{
          urlPattern: ({ sameOrigin, url }) => sameOrigin && /^\/assets\/MapView-[\w-]+\.(js|css)$/.test(url.pathname),
          handler: 'CacheFirst',
          options: { cacheName: 'lapica-map-code', expiration: { maxEntries: 6, maxAgeSeconds: 30 * 86400 } },
        }],
      },
    }),
  ],
  test: { include: ['tests/{unit,integration}/**/*.{test,spec}.{ts,tsx}'], environment: 'jsdom' },
}));
