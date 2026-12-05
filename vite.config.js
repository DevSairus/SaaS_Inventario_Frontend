import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import path from 'path'
import { LANDING_PATHS as LANDING_ROUTES, pageForPath, htmlFileFor } from './src/landing/pages.js'

// El sitio tiene dos entradas HTML:
//   index.html -> landing estático (pre-renderizado en build, sin la SPA)
//   app.html   -> la SPA (login, dashboard, módulos, páginas públicas, blog)
// En producción lo resuelve vercel.json. En dev/preview, este plugin hace lo
// mismo: las rutas del landing (src/landing/pages.js) sirven index.html — la
// página se elige por la URL — y cualquier otra navegación cae en app.html
// (por defecto Vite serviría index.html para todo). En `vite preview` cada
// página ya existe pre-renderizada en dist/<ruta>/index.html.
const LANDING_PATHS = new Set(LANDING_ROUTES)
function landingAndApp() {
  const makeRoute = (isPreview) => (req, _res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next()
    const [pathname, search] = (req.url || '/').split('?')
    const qs = search ? `?${search}` : ''
    const clean = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname
    if (LANDING_PATHS.has(clean)) {
      req.url = `/${isPreview ? htmlFileFor(pageForPath(clean)) : 'index.html'}${qs}`
    } else if (
      (req.headers.accept || '').includes('text/html') &&
      !pathname.includes('.') &&
      !pathname.startsWith('/@') &&
      !pathname.startsWith('/api')
    ) {
      req.url = `/app.html${qs}`
    }
    next()
  }
  // El landing tiene una CSP estricta (connect-src 'self'): se le suma el
  // dominio del API (VITE_API_URL) para que "Solicitar demo" pueda enviar.
  let apiOrigin = ''
  return {
    name: 'landing-and-app',
    configResolved(config) {
      try { apiOrigin = new URL(config.env.VITE_API_URL).origin } catch { apiOrigin = '' }
    },
    transformIndexHtml: {
      order: 'pre',
      handler(html, ctx) {
        if (!apiOrigin || !/[\\/]index\.html$/.test(ctx.filename || '')) return html
        return html.replace("connect-src 'self';", `connect-src 'self' ${apiOrigin};`)
      },
    },
    configureServer(server) { server.middlewares.use(makeRoute(false)) },
    configurePreviewServer(server) { server.middlewares.use(makeRoute(true)) },
  }
}

export default defineConfig({
  plugins: [
    landingAndApp(),
    react(),
    // Service Worker de la PWA "Taller" (scope /workshop/). El manifest y el
    // registro del SW los maneja frontend/src/pwa/PwaBootstrap.jsx a mano
    // (solo mobile + módulo "workshop" habilitado), por eso manifest:false e
    // injectRegister:null — este plugin solo compila src/pwa/sw.js con Workbox.
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src/pwa',
      filename: 'workshop-sw.js',
      manifest: false,
      injectRegister: null,
      injectManifest: {
        globPatterns: ['**/*.{js,css,html,svg,png,webmanifest}'],
        // El bundle principal es una sola SPA (~2.3MB sin comprimir) — ver
        // limitación documentada en el plan PWA: precachear todo el shell
        // requiere subir el límite por defecto de Workbox (2MiB).
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
      },
    }),
  ],
  server: {
    port: 5172,
    host: true,
    // Para compartir en LAN: el celular llama a :5172/api y Vite lo pasa al backend.
    proxy: {
      '/api': { target: 'http://127.0.0.1:5001', changeOrigin: true },
    },
  },
  resolve: {
    // Activa la versión inlined de @undecaf/zbar-wasm (WASM embebido como base64)
    // Esto evita que Vite intente servir el archivo .wasm por separado
    conditions: ['zbar-inlined'],
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@api': path.resolve(__dirname, './src/api'),
      '@components': path.resolve(__dirname, './src/components'),
      '@store': path.resolve(__dirname, './src/store'),
      '@utils': path.resolve(__dirname, './src/utils'),
      '@pages': path.resolve(__dirname, './src/pages'),
      '@hooks': path.resolve(__dirname, './src/hooks'),
      '@assets': path.resolve(__dirname, './src/assets'),
      '@services': path.resolve(__dirname, './src/services'),
    }
  },
  build: {
    sourcemap: false,
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      input: {
        landing: path.resolve(__dirname, 'index.html'),
        app: path.resolve(__dirname, 'app.html'),
      },
      output: {
        manualChunks: (id) => {
          // Helper interno de Vite para los import() dinámicos (__vitePreload). No
          // tiene dependencias; si no se fija, Rollup lo deja dentro de un chunk
          // pesado cualquiera (hoy vendor-barcode) y toda entrada con un lazy()
          // —el landing incluido— termina descargándolo.
          if (id.includes('vite/preload-helper')) return 'vendor-react';

          if (!id.includes('node_modules')) return undefined;

          // React en su propio chunk: sin esto, el core de react-dom queda dentro de
          // algún chunk manual (charts/barcode) y TODA entrada que use React —
          // incluido el landing estático — descarga cientos de KB que no usa.
          // react/react-dom/scheduler no dependen de ningún otro chunk, así que
          // no se forman ciclos.
          if (/\/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'vendor-react';

          // Librerías pesadas o muy independientes primero
          if (id.includes('/xlsx/')) return 'vendor-xlsx';
          if (id.includes('/recharts/') || id.includes('/d3-')) return 'vendor-charts';
          if (id.includes('jsbarcode') || id.includes('@zxing') || id.includes('quagga') || id.includes('zbar-wasm')) return 'vendor-barcode';
          if (id.includes('@heroicons') || id.includes('lucide-react')) return 'vendor-icons';
          if (id.includes('/date-fns/')) return 'vendor-date';
          if (id.includes('/axios/')) return 'vendor-http';
          if (id.includes('react-hot-toast')) return 'vendor-toast';
          // Dejamos que el resto (incluyendo react, react-dom, router, state, forms, headlessui, etc.)
          // se resuelvan automáticamente para evitar dependencias circulares entre chunks manuales.
          return undefined;
        }
      }
    }
  }
})
