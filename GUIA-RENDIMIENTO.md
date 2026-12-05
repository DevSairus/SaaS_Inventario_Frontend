# Guía de rendimiento — frontend Pitbox

## Toda página nueva en `App.jsx` se importa con `lazy()`, no con `import` directo

Hasta el 23 ago 2026, 80 de las ~106 páginas del sitio se importaban de
forma directa (eager) al tope de `App.jsx` — se descargaban TODAS en la
carga inicial, aunque el usuario solo usara un módulo (ej. alguien que solo
usa Taller igual bajaba el código completo de Contabilidad, CRM y
Ensambladora). Ya se convirtieron todas a `lazy()` — ver el resto de este
archivo para el patrón a seguir de acá en adelante.

### El patrón (copiar tal cual)

**1. Import:**

```js
// ❌ No hacer esto para una página nueva:
import MiPaginaNueva from './pages/modulo/MiPaginaNueva';

// ✅ Hacer esto:
const MiPaginaNueva = lazy(() => import('./pages/modulo/MiPaginaNueva'));
```

**2. Uso en la ruta — envolver en `<Suspense>`:**

```jsx
// ❌ No hacer esto:
<Route path="modulo/nueva" element={<TenantRoute module="modulo"><MiPaginaNueva /></TenantRoute>} />

// ✅ Hacer esto:
<Route path="modulo/nueva" element={<TenantRoute module="modulo"><Suspense fallback={<Loading fullScreen />}><MiPaginaNueva /></Suspense></TenantRoute>} />
```

`Suspense` va SIEMPRE pegado al componente lazy, no envolviendo `TenantRoute`
entero — así el gate de módulo/rol de `TenantRoute` se resuelve sin esperar
a que baje el JS de la página.

### Excepción — cuándo SÍ dejar el import directo (eager)

Solo para páginas que tienen que estar disponibles antes/sin depender del
resto del bundle: login, reset de contraseña, y páginas públicas
sin autenticación (seguimiento de OT, cotización pública, agenda pública).
Hoy son estas 7 — si tu página nueva no es una de estas, va lazy:

- `LoginPage`, `ResetPasswordPage`
- `WorkOrderPublicPage`, `SeguimientoPublicoPage`, `QuotePublicPage`,
  `PublicAppointmentPage` (rutas `/public/...`, `/ot/:token`, `/agendar/:slug`)
- `NoBranchAssignedPage` (página chica que se muestra apenas autenticado)

Componentes que NO son páginas de ruta (layouts, providers, el propio
`Loading`, `SessionMonitor`, `PwaBootstrap`, etc.) tampoco aplican esta
regla — siguen eager porque son parte del shell de la app, no de una ruta
específica.

### El landing NO es parte de la SPA — y es un sitio de varias páginas

`LandingPage` no se importa en `App.jsx`. El landing es un sitio estático
propio: `index.html` → `src/landing/main.jsx`, pre-renderizado en el build
(`scripts/prerender-landing.js`). La SPA vive en `app.html`.

Cada página tiene URL y HTML propios (SEO, Search Console): `/`,
`/software-para-talleres`, `/funcionalidades`, `/nexa-ia`, `/demo`,
`/sectores`, `/contacto` (y `/bienvenida`, alias del inicio). La lista y su
título/descripción/H1 están en **`src/landing/pages.js`**, fuente única para el
render, el `<head>`, el `sitemap.xml` (se genera en el build) y el servidor de
dev/preview.

Para agregar una página:
1. Un objeto en `LANDING_PAGES` (`src/landing/pages.js`) con `title` (≤ 60
   caracteres), `description` (≤ 160), `h1`, `lead`. El slug no puede chocar
   con una ruta de la app (`/nexa`, `/solar`… son de la SPA).
2. Su composición en `PAGE_SECTIONS` de `LandingPage.jsx`.
3. La rewrite en `vercel.json`, antes de `"/(.*)"`. Si falta, el build falla.

Reglas:

- `LandingPage.jsx` no puede importar `react-router`, stores ni nada de la app:
  si lo hace, el bundle del landing vuelve a arrastrar la SPA. Los enlaces son
  `<a href>` (cada página es una carga completa).
- Todo lo que renderice el landing debe verse bien en el HTML estático: nada de
  `opacity: 0` por estado de React (usar animaciones CSS o `useInView`, que ya
  parte de visible) ni valores que arranquen en 0 y dependan de un efecto.
- Una sola `<h1>` por página (el build lo verifica).
- Tras tocar `vite.config.js` (`manualChunks`), revisar que `dist/index.html`
  siga cargando solo `landing-*`, `vendor-react-*` y `vendor-toast-*`.

### Analítica y Search Console (sin tocar código)

Variables de entorno en Vercel (luego volver a desplegar):

- `VITE_GA_MEASUREMENT_ID=G-XXXXXXX` → inserta Google Analytics 4 en todas las
  páginas del landing y abre su CSP para Google. Sin la variable no se carga
  nada. Eventos de conversión: `cta_solicitar_demo` y `generate_lead`
  (`src/landing/analytics.js`, `track()`).
- `VITE_GOOGLE_SITE_VERIFICATION=<token>` → meta de verificación de Search
  Console (opcional si el dominio ya se verificó por DNS).

En Search Console, enviar `https://pitbox.esc-datacore.com/sitemap.xml`.

### Por qué importa

El bundle principal hoy ronda los ~2.3MB sin comprimir (ver comentario en
`vite.config.js`, sección `VitePWA`/`maximumFileSizeToCacheInBytes`). Cada
página nueva que se agregue como eager vuelve a inflar ese número para
TODOS los usuarios en la carga inicial, incluso tenants que no tienen ese
módulo habilitado. Con `lazy()`, esa página solo se descarga cuando alguien
realmente navega a esa ruta.
