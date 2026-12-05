// scripts/prerender-landing.js
//
// Corre DESPUÉS de `vite build` y de `vite build --config vite.landing-ssr.config.js`
// (ver "build" en package.json). Por cada página de src/landing/pages.js:
//   - renderiza su HTML (React en servidor) dentro de #root, con data-page para
//     que src/landing/main.jsx hidrate esa misma página;
//   - escribe su <head>: title, description, canonical, Open Graph, Twitter y
//     datos estructurados (bloques <!--landing:…--> de index.html);
//   - la guarda como dist/<ruta>/index.html (el inicio en dist/index.html).
// Además genera dist/sitemap.xml y, si hay VITE_GA_MEASUREMENT_ID, inserta
// Google Analytics (GA4) en todas las páginas y abre la CSP para Google.
//
// A diferencia del blog, aquí un fallo SÍ rompe el build: el landing es la
// puerta de entrada y no queremos publicar páginas sin pre-render o sin su
// rewrite en vercel.json.
import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import { loadEnv } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');
const DIST_DIR = path.join(ROOT, 'dist');
const SSR_DIR = path.join(ROOT, 'dist-ssr');
const ROOT_TAG = '<div id="root"></div>';

// Variables del build: las de Vercel (process.env) y las de .env* locales.
const env = { ...loadEnv('production', ROOT, ''), ...process.env };
const GA_ID = (env.VITE_GA_MEASUREMENT_ID || '').trim();
const GSC_TOKEN = (env.VITE_GOOGLE_SITE_VERIFICATION || '').trim();

const esc = (s) => String(s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function replaceBlock(html, name, content) {
  const re = new RegExp(`<!--landing:${name}-->[\\s\\S]*?<!--/landing:${name}-->`);
  if (!re.test(html)) throw new Error(`index.html no tiene el bloque <!--landing:${name}-->.`);
  return html.replace(re, `<!--landing:${name}-->${content}<!--/landing:${name}-->`);
}

function seoBlock(page, SITE_URL, OG_IMAGE) {
  const url = page.path === '/' ? `${SITE_URL}/` : `${SITE_URL}${page.path}`;
  const t = esc(page.title);
  const d = esc(page.description);
  return `
    <title>${t}</title>
    <meta name="description" content="${d}" />
    <meta name="robots" content="index, follow" />
    <meta name="author" content="ESC DataCore" />
    <link rel="canonical" href="${url}" />${GSC_TOKEN ? `
    <meta name="google-site-verification" content="${esc(GSC_TOKEN)}" />` : ''}
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Pitbox" />
    <meta property="og:locale" content="es_CO" />
    <meta property="og:url" content="${url}" />
    <meta property="og:title" content="${t}" />
    <meta property="og:description" content="${d}" />
    <meta property="og:image" content="${OG_IMAGE}" />
    <meta name="twitter:card" content="summary" />
    <meta name="twitter:title" content="${t}" />
    <meta name="twitter:description" content="${d}" />
    <meta name="twitter:image" content="${OG_IMAGE}" />
    `;
}

function jsonLd(page, SITE_URL, OG_IMAGE) {
  const org = { '@type': 'Organization', name: 'ESC DataCore', url: `${SITE_URL}/` };
  const data = page.id === 'home'
    ? {
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      name: 'Pitbox',
      applicationCategory: 'BusinessApplication',
      applicationSubCategory: 'ERP',
      operatingSystem: 'Web',
      url: `${SITE_URL}/`,
      image: OG_IMAGE,
      description: page.description,
      inLanguage: 'es-CO',
      offers: { '@type': 'Offer', priceCurrency: 'COP', availability: 'https://schema.org/InStock' },
      featureList: [
        'Gestión de taller y órdenes de trabajo',
        'Ventas y facturación electrónica DIAN',
        'Nómina electrónica DIAN',
        'CRM y seguimiento de clientes',
        'Inventario multi-bodega',
        'Contabilidad automatizada',
        'NEXA — asistente de inteligencia artificial',
      ],
      publisher: org,
    }
    : {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: page.title,
      description: page.description,
      url: `${SITE_URL}${page.path}`,
      inLanguage: 'es-CO',
      isPartOf: { '@type': 'WebSite', name: 'Pitbox', url: `${SITE_URL}/` },
      publisher: org,
      breadcrumb: {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Inicio', item: `${SITE_URL}/` },
          { '@type': 'ListItem', position: 2, name: page.nav, item: `${SITE_URL}${page.path}` },
        ],
      },
    };
  // "<" escapado para que ningún texto pueda cerrar el <script>.
  return `\n    <script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>\n    `;
}

function analyticsBlock() {
  if (!GA_ID) return '';
  if (!/^G-[A-Z0-9]+$/.test(GA_ID)) throw new Error(`VITE_GA_MEASUREMENT_ID no parece un ID de GA4 (G-XXXXXXX): "${GA_ID}".`);
  return `
    <script async src="https://www.googletagmanager.com/gtag/js?id=${GA_ID}"></script>
    <script>
      window.dataLayer = window.dataLayer || [];
      function gtag(){dataLayer.push(arguments);}
      gtag('js', new Date());
      gtag('config', '${GA_ID}');
    </script>
    `;
}

/** Con GA activo, la CSP del landing debe dejar cargar gtag.js y enviar datos. */
function openCspForGa(html) {
  if (!GA_ID) return html;
  return html.replace(/(<meta\s+http-equiv="Content-Security-Policy"\s+content=")([^"]*)(")/, (m, a, csp, z) => {
    const add = (dir, srcs) => {
      const re = new RegExp(`(${dir}\\s[^;]*)`);
      csp = re.test(csp) ? csp.replace(re, `$1 ${srcs}`) : `${csp} ${dir} ${srcs};`;
    };
    add('script-src', 'https://www.googletagmanager.com');
    add('connect-src', 'https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com');
    return a + csp + z;
  });
}

/** Cada página interior necesita su rewrite antes del comodín de la SPA. */
function checkVercelRewrites(pages, htmlFileFor) {
  const vercel = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf-8'));
  const rewrites = vercel.rewrites || [];
  const catchAll = rewrites.findIndex((r) => r.source === '/(.*)');
  const missing = pages.filter((p) => p.path !== '/').filter((p) => {
    const i = rewrites.findIndex((r) => r.source === p.path && r.destination === `/${htmlFileFor(p)}`);
    return i < 0 || (catchAll >= 0 && i > catchAll);
  });
  if (missing.length) {
    throw new Error(`Faltan en vercel.json (antes de "/(.*)") las rewrites: ${missing.map((p) => `${p.path} -> /${htmlFileFor(p)}`).join(', ')}`);
  }
}

function sitemap(pages, SITE_URL) {
  const today = new Date().toISOString().slice(0, 10);
  const urls = pages.map((p) => `  <url>
    <loc>${p.path === '/' ? `${SITE_URL}/` : `${SITE_URL}${p.path}`}</loc>
    <lastmod>${today}</lastmod>
    <priority>${p.priority || '0.5'}</priority>
  </url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;
}

async function main() {
  const htmlPath = path.join(DIST_DIR, 'index.html');
  const entryPath = path.join(SSR_DIR, 'entry-server.js');

  if (!fs.existsSync(htmlPath)) throw new Error('dist/index.html no existe — corre "vite build" primero.');
  if (!fs.existsSync(entryPath)) throw new Error('dist-ssr/entry-server.js no existe — falta el build SSR del landing.');

  const template = fs.readFileSync(htmlPath, 'utf-8');
  if (!template.includes(ROOT_TAG)) throw new Error(`dist/index.html no contiene ${ROOT_TAG}.`);

  const { render, LANDING_PAGES, SITE_URL, OG_IMAGE, htmlFileFor } = await import(pathToFileURL(entryPath).href);
  checkVercelRewrites(LANDING_PAGES, htmlFileFor);

  const base = openCspForGa(replaceBlock(template, 'analytics', analyticsBlock()));
  for (const page of LANDING_PAGES) {
    const appHtml = render(page.id);
    if (!appHtml || appHtml.length < 1000) throw new Error(`El render de "${page.path}" salió vacío.`);
    if (!/<h1[\s>]/.test(appHtml)) throw new Error(`La página "${page.path}" no tiene <h1>.`);

    let html = replaceBlock(base, 'seo', seoBlock(page, SITE_URL, OG_IMAGE));
    html = replaceBlock(html, 'jsonld', jsonLd(page, SITE_URL, OG_IMAGE));
    html = html.replace(ROOT_TAG, `<div id="root" data-page="${page.id}">${appHtml}</div>`);

    const out = path.join(DIST_DIR, htmlFileFor(page));
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, html);
    console.log(`[prerender-landing] ${page.path.padEnd(24)} -> dist/${htmlFileFor(page)} (${(html.length / 1024).toFixed(1)} KB)`);
  }

  fs.writeFileSync(path.join(DIST_DIR, 'sitemap.xml'), sitemap(LANDING_PAGES, SITE_URL));
  fs.rmSync(SSR_DIR, { recursive: true, force: true });
  console.log(`[prerender-landing] sitemap.xml con ${LANDING_PAGES.length} páginas · Google Analytics: ${GA_ID ? GA_ID : 'desactivado (sin VITE_GA_MEASUREMENT_ID)'}`);
}

main().catch((err) => {
  console.error('[prerender-landing]', err.message);
  process.exit(1);
});
