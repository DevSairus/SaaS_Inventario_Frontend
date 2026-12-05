/**
 * Páginas del sitio público (landing). FUENTE ÚNICA de:
 *   - qué se renderiza en cada ruta (LandingPage.jsx, por `id`),
 *   - el <head> de cada HTML pre-renderizado (title, description, canonical,
 *     Open Graph, datos estructurados) — scripts/prerender-landing.js,
 *   - el sitemap.xml generado en el build,
 *   - las rutas que el servidor de dev/preview entrega como landing (vite.config.js),
 *   - las rewrites de vercel.json (el build falla si falta alguna).
 *
 * Datos puros: sin JSX ni imports, porque también lo leen scripts de Node.
 *
 * Para agregar una página: un objeto aquí, su composición en LandingPage.jsx
 * (PAGE_SECTIONS) y la rewrite en vercel.json. Los slugs no pueden chocar con
 * rutas de la app (App.jsx): /nexa, /solar, /taller… ya son de la SPA.
 */

export const SITE_URL = 'https://pitbox.esc-datacore.com';
export const OG_IMAGE = `${SITE_URL}/brand/pitbox-og.png`;

export const LANDING_PAGES = [
  {
    id: 'home',
    path: '/',
    nav: null,
    title: 'Pitbox: ERP para talleres y negocios en Colombia',
    description: 'ERP en la nube para talleres automotrices, de motos y comercio en Colombia: órdenes de trabajo, facturación electrónica DIAN, inventario, nómina, contabilidad y NEXA con IA.',
    priority: '1.0',
  },
  {
    id: 'taller',
    path: '/software-para-talleres',
    nav: 'Taller',
    title: 'Software para talleres automotrices y de motos | Pitbox',
    description: 'Órdenes de trabajo del ingreso a la entrega, comisiones por técnico, consulta RUNT, seguimiento para el cliente sin login, acta de ingreso y recordatorios de SOAT y técnico-mecánica.',
    eyebrow: 'Software para talleres',
    h1: 'Software para talleres automotrices y de motos',
    lead: 'Vehículos, técnicos y órdenes de trabajo bajo control, del ingreso a la entrega — con visibilidad total para tu equipo y para tu cliente.',
    priority: '0.9',
  },
  {
    id: 'funcionalidades',
    path: '/funcionalidades',
    nav: 'Funcionalidades',
    title: 'ERP con facturación DIAN, inventario y contabilidad | Pitbox',
    description: 'Ventas con facturación electrónica DIAN, contabilidad automática bajo PUC, inventario multi-bodega, tesorería, nómina electrónica, CRM y WhatsApp en una sola plataforma.',
    eyebrow: 'Funcionalidades',
    h1: 'Un ERP completo: del taller a los estados financieros',
    lead: 'Ventas, facturación electrónica DIAN, inventario, tesorería, nómina, CRM y contabilidad conectados entre sí: lo que pasa en la operación queda contabilizado sin doble digitación.',
    priority: '0.9',
  },
  {
    id: 'nexa',
    path: '/nexa-ia',
    nav: 'NEXA · IA',
    title: 'NEXA: asistente de IA contable para tu negocio | Pitbox',
    description: 'NEXA revisa tu operación y propone gastos, pagos y asientos contables listos para aprobar. Nada se contabiliza sin tu visto bueno.',
    eyebrow: 'NEXA · Inteligencia artificial',
    h1: 'NEXA, el asistente de IA que hace el trabajo contable pesado',
    lead: 'Revisa ventas, compras, tesorería e inventario, propone gastos, pagos y asientos, y solo ejecuta lo que tú apruebas.',
    priority: '0.8',
  },
  {
    id: 'demo',
    path: '/demo',
    nav: 'Demo',
    title: 'Demo interactiva del software para talleres | Pitbox',
    description: 'Recorre Pitbox sin registrarte: agenda de citas, cotización aprobada, seguimiento de la orden, consulta RUNT, factura electrónica DIAN e importación de facturas de proveedor.',
    eyebrow: 'Demo interactiva',
    h1: 'Mira Pitbox funcionando, sin registrarte',
    lead: 'Elige un recorrido y míralo paso a paso: lo que vive tu cliente, de la cita a la entrega, y cómo manejas tu negocio, de la orden de trabajo a la factura electrónica.',
    priority: '0.8',
  },
  {
    id: 'sectores',
    path: '/sectores',
    nav: 'Sectores',
    title: 'Sectores: talleres, repuestos, distribuidoras y comercio | Pitbox',
    description: 'Pitbox se adapta a talleres mecánicos, almacenes de repuestos, distribuidoras, ferreterías, concesionarios y ensambladoras, desde un punto de venta hasta varias sedes.',
    eyebrow: 'Sectores',
    h1: 'Software para talleres, almacenes de repuestos, distribuidoras y comercio',
    lead: 'También para ferreterías, concesionarios y ensambladoras: Pitbox se adapta desde un solo punto de venta hasta una red de bodegas y sedes.',
    priority: '0.7',
  },
  {
    id: 'contacto',
    path: '/contacto',
    nav: 'Contacto',
    title: 'Contacto y demo personalizada | Pitbox',
    description: 'Cuéntanos cómo trabaja tu taller o negocio y te mostramos Pitbox funcionando con tus propios datos, sin compromiso.',
    eyebrow: 'Contacto',
    h1: 'Hablemos de tu operación',
    lead: 'Te mostramos Pitbox con tus propios datos, sin compromiso.',
    priority: '0.6',
  },
  {
    id: 'registro',
    path: '/registro',
    nav: null,
    crumb: 'Solicitar demo',
    title: 'Solicita una demo de Pitbox, el ERP para talleres',
    description: 'Déjanos tus datos y te mostramos Pitbox con tu propia operación: taller, facturación electrónica DIAN, inventario, nómina y contabilidad. Sin compromiso.',
    eyebrow: 'Demo personalizada',
    h1: 'Solicita tu demo de Pitbox',
    lead: 'Cuéntanos sobre tu negocio y te contactamos para mostrarte el ERP funcionando con tus datos, sin compromiso.',
    priority: '0.6',
  },
];

/** Rutas viejas que siguen mostrando una página (con canonical a la original). */
export const LANDING_ALIASES = { '/bienvenida': 'home' };

/** Todas las rutas que se sirven como landing (páginas + alias). */
export const LANDING_PATHS = [...LANDING_PAGES.map((p) => p.path), ...Object.keys(LANDING_ALIASES)];

export const pageById = (id) => LANDING_PAGES.find((p) => p.id === id) || LANDING_PAGES[0];

/** Página para una ruta (sin barra final); la de inicio si no corresponde a ninguna. */
export function pageForPath(pathname = '/') {
  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  const alias = LANDING_ALIASES[clean];
  if (alias) return pageById(alias);
  return LANDING_PAGES.find((p) => p.path === clean) || LANDING_PAGES[0];
}

/** Archivo del build para cada página: /x -> x/index.html. */
export const htmlFileFor = (page) => (page.path === '/' ? 'index.html' : `${page.path.slice(1)}/index.html`);
