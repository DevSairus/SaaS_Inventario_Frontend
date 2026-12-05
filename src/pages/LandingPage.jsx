/**
 * PITBOX — Landing (sitio estático de varias páginas)
 * Rutas: las de src/landing/pages.js (/, /software-para-talleres,
 * /funcionalidades, /nexa-ia, /demo, /sectores, /contacto) y /bienvenida.
 * Cada ruta es un HTML propio con su <head> (SEO); <LandingPage page="…" />
 * arma la página con las secciones de PAGE_SECTIONS.
 *
 * NO es parte de la SPA: se compila como entry propio (index.html →
 * src/landing/main.jsx), se pre-renderiza a HTML en el build
 * (scripts/prerender-landing.js) y solo se hidrata en el cliente. No debe
 * importar el router, stores ni nada de la app: los enlaces a la app
 * (/login, /blog, /registro) son <a href> normales.
 *
 * Rediseño 2026 — dirección visual premium:
 *   - Paleta neutra grafito con acento rojo (mismo rojo del theme global,
 *     tailwind.config.js `accent`) + violeta NEXA
 *   - Tipografía: Space Grotesk (títulos) + Inter (cuerpo) — reemplaza el
 *     estilo "tablero de carreras" anterior por un lenguaje SaaS premium
 *   - Taller sigue siendo el corazón del producto (sección propia, primero
 *     después del hero), pero se elevan Ventas/Facturación, Contabilidad
 *     y NEXA como motor de valor y de expansión de ingresos
 *   - Se incorporan funciones que no estaban en el landing anterior:
 *     seguimiento público de OT sin login, consulta RUNT, liquidación de
 *     comisiones e importación de facturas XML de proveedores
 *   - Navegación scroll-spy, demo interactivo por módulos, tabs de módulos,
 *     contadores animados y modal de registro con validación de NIT
 *     (misma lógica de negocio y rutas que la versión anterior)
 */

import { useState, useEffect, useLayoutEffect, useRef, lazy, Suspense } from 'react';
import toast from 'react-hot-toast';
import { LANDING_PAGES, pageById } from '../landing/pages';
import { track } from '../landing/analytics';
import NexaIcon from '../components/common/NexaIcon';

/* Demo interactivo ("Mira cómo funciona"): carga diferida, fuera del bundle inicial. */
const DemoSection = lazy(() => import('./landing/demo/DemoSection'));

const CONTACT_EMAIL = 'info@esc-datacore.com';

/* "Solicitar demo" va al backend (POST /public/demo-request): queda como
   oportunidad en el CRM de ESC DataCore y llega un correo. */
const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

/* Copia el correo al portapapeles en vez de usar mailto: — un mailto: hace
   que el navegador pregunte "¿Abrir Outlook?" cada vez (o falle en silencio
   si no hay cliente de correo configurado), lo cual es una experiencia mala
   en un landing público. Copiar + toast de confirmación es más confiable. */
function copyEmail() {
  navigator.clipboard?.writeText(CONTACT_EMAIL)
    .then(() => toast.success(`Correo copiado: ${CONTACT_EMAIL}`))
    .catch(() => toast(`Escríbenos a ${CONTACT_EMAIL}`));
}

/* ─────────────────────────────────────────
   PALETA — dirección premium (grafito + rojo + violeta NEXA)
───────────────────────────────────────── */
const C = {
  ink:      '#0B0C10',
  inkD:     '#000000',
  graphite: '#15171D',
  graphite2:'#1B1D24',
  accent:   '#CF3A0B',
  accentL:  '#F0572B',
  signal:   '#22C55E',
  signalL:  '#4ADE80',
  caution:  '#E2A83B',
  ai:       '#8B5CF6',
  aiL:      '#A78BFA',
  white:    '#FFFFFF',
  gray50:   '#FAFAF9',
  gray100:  '#F1F0ED',
  gray200:  '#E3E1DB',
  gray400:  '#9C978E',
  gray500:  '#6E6A62',
  gray700:  '#3D3A34',
  gray900:  '#151310',
};

/* ─────────────────────────────────────────
   ÍCONOS
───────────────────────────────────────── */
const Ico = ({ d, size = 20, color = 'currentColor', strokeWidth = 1.6, style }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}
    stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
    {d}
  </svg>
);

const icons = {
  stopwatch:   <><circle cx="12" cy="13" r="8"/><path d="M12 9v4M9 3h6M12 3v2"/></>,
  wrench:      <><path d="M14.7 6.3a4 4 0 10-5.4 5.4L3 18v3h3l6.3-6.3a4 4 0 005.4-5.4z"/></>,
  invoice:     <><path d="M6 2h9l5 5v15H6z"/><path d="M15 2v5h5"/><path d="M9 13h6M9 17h6M9 9h2"/></>,
  warehouse:   <><path d="M3 21V9l9-5 9 5v12"/><path d="M9 21v-8h6v8"/></>,
  transfer:    <><path d="M7 3l4 4-4 4M11 7H3"/><path d="M17 21l-4-4 4-4M13 17h8"/></>,
  bell:        <><path d="M18 8a6 6 0 00-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M10.3 21a1.94 1.94 0 003.4 0"/></>,
  chart:       <><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></>,
  whatsapp:    <><path d="M21 11.5a8.38 8.38 0 01-.9 3.8 8.5 8.5 0 01-7.6 4.7 8.38 8.38 0 01-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 01-.9-3.8 8.5 8.5 0 014.7-7.6 8.38 8.38 0 013.8-.9h.5a8.48 8.48 0 018 8v.5z"/></>,
  scan:        <><path d="M3 7V5a2 2 0 012-2h2M17 3h2a2 2 0 012 2v2M21 17v2a2 2 0 01-2 2h-2M7 21H5a2 2 0 01-2-2v-2"/><line x1="7" y1="12" x2="17" y2="12"/></>,
  check:       <><polyline points="20 6 9 17 4 12"/></>,
  arrow:       <><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></>,
  arrowRight:  <><polyline points="9 18 15 12 9 6"/></>,
  arrowLeft:   <><polyline points="15 18 9 12 15 6"/></>,
  users:       <><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/></>,
  building:    <><rect x="2" y="2" width="20" height="20" rx="1"/><path d="M8 6h2M14 6h2M8 10h2M14 10h2M8 14h2M14 14h2M10 18v4M14 18v4"/></>,
  car:         <><path d="M5 17h14M5 17a2 2 0 002 2h0a2 2 0 002-2M5 17V11l2-5h10l2 5v6M17 17a2 2 0 002 2h0a2 2 0 002-2M5 11h14"/></>,
  motorcycle:  <><circle cx="5.5" cy="17.5" r="2.5"/><circle cx="18.5" cy="17.5" r="2.5"/><path d="M8 17.5h7M12 17.5V13h4l2.5 2M9 13l1.5-4h3M4 13h3l2-4"/></>,
  package:     <><path d="M21 8l-9-5-9 5 9 5 9-5z"/><path d="M3 8v8l9 5 9-5V8M12 13v8"/></>,
  menu:        <><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/></>,
  close:       <><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></>,
  mail:        <><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></>,
  search:      <><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></>,
  sparkle:     <><path d="M12 3l1.8 5.4L19 10l-5.2 1.6L12 17l-1.8-5.4L5 10l5.2-1.6L12 3z"/><path d="M19 3.2l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z"/><path d="M5 15.5l.5 1.5 1.5.5-1.5.5-.5 1.5-.5-1.5L3 17.5l1.5-.5z"/></>,
  bank:        <><path d="M3 21h18"/><path d="M5 21V10M9 21V10M15 21V10M19 21V10"/><path d="M2 10l10-6 10 6z"/></>,
  book:        <><path d="M4 19.5A2.5 2.5 0 016.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z"/><path d="M9 8h8M9 12h6"/></>,
  bot:         <><rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 8V4M9 4h6"/><circle cx="9" cy="14" r="1.4"/><circle cx="15" cy="14" r="1.4"/><path d="M8 18h8"/></>,
  percent:     <><circle cx="7" cy="7" r="2.4"/><circle cx="17" cy="17" r="2.4"/><line x1="5" y1="19" x2="19" y2="5"/></>,
  globe:       <><circle cx="12" cy="12" r="9"/><line x1="3" y1="12" x2="21" y2="12"/><path d="M12 3c2.6 2.6 4 5.7 4 9s-1.4 6.4-4 9c-2.6-2.6-4-5.7-4-9s1.4-6.4 4-9z"/></>,
  fileDown:    <><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><path d="M14 2v6h6"/><path d="M9 14l3 3 3-3"/><path d="M12 11v6"/></>,
  clipboard:   <><rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4V3a1 1 0 011-1h4a1 1 0 011 1v1"/><path d="M9 11h6M9 15h6"/></>,
  smartphone:  <><rect x="6" y="2" width="12" height="20" rx="2"/><line x1="11" y1="18" x2="13" y2="18"/></>,
  target:      <><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.8"/><circle cx="12" cy="12" r="1.1"/></>,
};

/* ─────────────────────────────────────────
   HOOKS
───────────────────────────────────────── */
// useLayoutEffect avisa en el render de servidor; en servidor no corre nunca.
const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

/* Revela cada sección al entrar en pantalla.
   El HTML pre-renderizado (y el primer render del cliente, para que la
   hidratación coincida) sale con visible=true: el contenido se ve sin JS y
   los crawlers lo leen tal cual. Ya en el navegador, antes de pintar, lo
   que quedó por debajo del pliegue se oculta y se anima al llegar. */
function useInView(threshold = 0.12) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(true);
  useIsoLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (r.top < window.innerHeight && r.bottom > 0) return; // ya a la vista: se queda visible
    if (!('IntersectionObserver' in window)) return;
    setVisible(false);
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setVisible(true); obs.disconnect(); } }, { threshold });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return [ref, visible];
}

/* Cuenta de 0 al valor. Arranca en `target` para que el HTML estático muestre
   el número real (no 0); la animación vuelve a 0 y sube al activarse. */
function useCounter(target, duration = 1600, active = true) {
  const [val, setVal] = useState(target);
  useEffect(() => {
    if (!active) return;
    let start = null;
    let raf;
    const step = (ts) => {
      if (!start) start = ts;
      const p = Math.min((ts - start) / duration, 1);
      setVal(Math.floor(p * target));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, duration, active]);
  return val;
}

/* true cuando el elemento está a `margin` de entrar en pantalla (una sola vez). */
function useNearViewport(margin = '600px') {
  const ref = useRef(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || near) return;
    if (!('IntersectionObserver' in window)) { setNear(true); return; }
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); obs.disconnect(); } }, { rootMargin: margin });
    obs.observe(el);
    return () => obs.disconnect();
  }, [near, margin]);
  return [ref, near];
}

/* ─────────────────────────────────────────
   CAPTURAS DEL APLICATIVO (SVG mock screens)
   En producción: reemplazar con <img src="..."> reales
───────────────────────────────────────── */
function ScreenDashboard() {
  return (
    <svg viewBox="0 0 560 340" style={{ width: '100%', height: 'auto', borderRadius: 12 }}>
      <rect width="560" height="340" fill="#101114" />
      <rect width="160" height="340" fill="#0A0A0C" />
      <rect x="16" y="20" width="128" height="32" rx="6" fill="#241C10" />
      <text x="80" y="41" fill={C.accentL} fontSize="12" fontWeight="700" textAnchor="middle" fontFamily="system-ui">PITBOX</text>
      {[['Dashboard',52,true],['Taller',84,false],['Ventas',116,false],['Contabilidad',148,false],['Inventario',180,false],['Alertas',212,false],['Reportes',244,false]].map(([lbl,y,act]) => (
        <g key={lbl}>
          <rect x="12" y={y} width="136" height="26" rx="6" fill={act ? C.accent : 'transparent'} />
          <text x="28" y={y+17} fill={act ? '#fff' : '#7A7C82'} fontSize="11" fontFamily="system-ui">{lbl}</text>
        </g>
      ))}
      <rect x="168" y="0" width="392" height="48" fill="#101114" />
      <text x="180" y="28" fill="#8B8D94" fontSize="11" fontFamily="system-ui">Inicio / Dashboard</text>
      <text x="180" y="44" fill="#F3F1EA" fontSize="16" fontWeight="700" fontFamily="system-ui">Panel de control</text>
      {[[180,56,'Stock crítico','07',C.caution],[290,56,'Ventas hoy','142',C.signalL],[400,56,'OT abiertas','19',C.accentL],[510,56,'Facturas DIAN','128',C.signalL]].map(([x,y,lbl,val,col],i)=>(
        <g key={i}>
          <rect x={x-2} y={y} width="98" height="62" rx="8" fill="#1B1C20" stroke="#2A2B30" strokeWidth="1"/>
          <text x={x+8} y={y+16} fill="#7A7C82" fontSize="8" fontFamily="system-ui">{lbl}</text>
          <text x={x+8} y={y+36} fill={col} fontSize="18" fontWeight="700" fontFamily="system-ui">{val}</text>
        </g>
      ))}
      <rect x="180" y="130" width="240" height="120" rx="8" fill="#1B1C20" stroke="#2A2B30" strokeWidth="1"/>
      <text x="194" y="148" fill="#8B8D94" fontSize="10" fontWeight="600" fontFamily="system-ui">Ventas — últimos 30 días</text>
      {[0,1,2,3,4,5,6,7,8,9,10,11].map(i => {
        const h = [40,55,35,70,60,80,50,90,65,75,85,72][i];
        return <rect key={i} x={194+i*18} y={230-h} width="12" height={h} rx="2" fill={i===11?C.accentL:`${C.accentL}55`} />;
      })}
      <rect x="180" y="264" width="360" height="64" rx="8" fill="#1B1C20" stroke="#2A2B30" strokeWidth="1"/>
      <text x="194" y="280" fill="#8B8D94" fontSize="9" fontWeight="600" fontFamily="system-ui">PRODUCTO</text>
      <text x="334" y="280" fill="#8B8D94" fontSize="9" fontWeight="600" fontFamily="system-ui">BODEGA</text>
      <text x="444" y="280" fill="#8B8D94" fontSize="9" fontWeight="600" fontFamily="system-ui">ESTADO</text>
      {[['Filtro de aceite FA-220','Principal','Disponible',C.signal],['Pastillas de freno PF-88','Sucursal Sur','Stock bajo',C.caution]].map(([n,s,e,c],i)=>(
        <g key={i}>
          <text x="194" y={296+i*16} fill="#CBD5E1" fontSize="9" fontFamily="system-ui">{n}</text>
          <text x="334" y={296+i*16} fill="#8B8D94" fontSize="9" fontFamily="system-ui">{s}</text>
          <rect x="440" y={287+i*16} width="60" height="14" rx="7" fill={c+'22'}/>
          <text x="470" y={297+i*16} fill={c} fontSize="8" fontWeight="600" textAnchor="middle" fontFamily="system-ui">{e}</text>
        </g>
      ))}
      <rect x="432" y="130" width="108" height="120" rx="8" fill="#1B1C20" stroke="#2A2B30" strokeWidth="1"/>
      <text x="444" y="148" fill="#8B8D94" fontSize="9" fontWeight="600" fontFamily="system-ui">ACTIVIDAD RECIENTE</text>
      {[['OT-0452 en proceso','2m'],['Factura DIAN emitida','8m'],['Transferencia recibida','1h'],['Asiento propuesto por NEXA','2h']].map(([msg,t],i)=>(
        <g key={i}>
          <circle cx="448" cy={163+i*24} r="3" fill={C.accentL}/>
          <text x="458" y={166+i*24} fill="#8B8D94" fontSize="8" fontFamily="system-ui">{msg}</text>
          <text x="534" y={166+i*24} fill="#5C5E64" fontSize="7" textAnchor="end" fontFamily="system-ui">{t}</text>
        </g>
      ))}
    </svg>
  );
}

function ScreenTaller() {
  const rows = [
    ['OT-0448','Mazda 3 · ABC123','Juan Pérez','Entregado',C.signal],
    ['OT-0449','NKS 125 · XYZ88','Carlos Ruiz','Listo',C.signalL],
    ['OT-0450','Renault Logan · JKL45','Ana Torres','En proceso',C.accentL],
    ['OT-0451','Chevrolet Spark · MN098','Luis Gómez','En proceso',C.accentL],
    ['OT-0452','Kia Picanto · QWE21','María Díaz','En espera',C.caution],
  ];
  return (
    <svg viewBox="0 0 560 340" style={{ width: '100%', height: 'auto', borderRadius: 12 }}>
      <rect width="560" height="340" fill="#101114"/>
      <rect width="160" height="340" fill="#0A0A0C"/>
      {[['Dashboard',52,false],['Taller',84,true],['Vehículos',116,false]].map(([lbl,y,act]) => (
        <g key={lbl}>
          <rect x="12" y={y} width="136" height="26" rx="6" fill={act?C.accent:'transparent'}/>
          <text x="28" y={y+17} fill={act?'#fff':'#7A7C82'} fontSize="11" fontFamily="system-ui">{lbl}</text>
        </g>
      ))}
      <text x="180" y="28" fill="#F3F1EA" fontSize="16" fontWeight="700" fontFamily="system-ui">Órdenes de trabajo</text>
      {[[180,40,'Abiertas','12',C.accentL],[272,40,'En espera','3',C.caution],[364,40,'Listas hoy','5',C.signalL],[456,40,'Entregadas hoy','8',C.signal]].map(([x,y,l,v,c])=>(
        <g key={l}>
          <rect x={x} y={y} width="84" height="50" rx="8" fill="#1B1C20" stroke="#2A2B30" strokeWidth="1"/>
          <text x={x+10} y={y+16} fill="#7A7C82" fontSize="8" fontFamily="system-ui">{l}</text>
          <text x={x+10} y={y+38} fill={c} fontSize="22" fontWeight="700" fontFamily="system-ui">{v}</text>
        </g>
      ))}
      <rect x="180" y="100" width="360" height="22" fill="#0A0A0C"/>
      {['OT','VEHÍCULO','CLIENTE','ESTADO'].map((h,i)=>(
        <text key={h} x={[188,238,368,470][i]} y="115" fill="#5C5E64" fontSize="8" fontWeight="700" fontFamily="system-ui">{h}</text>
      ))}
      {rows.map(([r,veh,cli,e,c],i)=>(
        <g key={i}>
          <rect x="180" y={122+i*27} width="360" height="26" rx="3" fill={i%2?'#161719':'#101114'}/>
          <text x="188" y={139+i*27} fill={C.accentL} fontSize="9" fontFamily="system-ui">{r}</text>
          <text x="238" y={139+i*27} fill="#8B8D94" fontSize="9" fontFamily="system-ui">{veh}</text>
          <text x="368" y={139+i*27} fill="#5C5E64" fontSize="9" fontFamily="system-ui">{cli}</text>
          <rect x="460" y={130+i*27} width="66" height="13" rx="6" fill={c+'22'}/>
          <text x="493" y={140+i*27} fill={c} fontSize="8" fontWeight="600" textAnchor="middle" fontFamily="system-ui">{e}</text>
        </g>
      ))}
      <rect x="180" y="280" width="360" height="46" rx="8" fill="#1B1C20" stroke="#2A2B30" strokeWidth="1"/>
      <Ico d={icons.globe} size={14} color={C.signalL} />
      <text x="204" y="298" fill="#CBD5E1" fontSize="9" fontWeight="600" fontFamily="system-ui">Seguimiento público OT-0452</text>
      <text x="204" y="312" fill="#5C5E64" fontSize="8" fontFamily="system-ui">El cliente ve el estado sin iniciar sesión · pitbox.app/ot/0452</text>
    </svg>
  );
}

/* ─────────────────────────────────────────
   NAVBAR
───────────────────────────────────────── */
function Logomark({ size = 34 }) {
  return (
    <div style={{
      width: size, height: size, borderRadius: 9,
      background: `linear-gradient(155deg, ${C.graphite2}, ${C.ink})`,
      border: `1px solid rgba(207,58,11,0.4)`,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
    }}>
      <Ico d={icons.stopwatch} size={size * 0.48} color={C.accentL} strokeWidth={1.8} />
    </div>
  );
}

// Menú = páginas del sitio (src/landing/pages.js), con URL propia cada una.
const NAV_LINKS = LANDING_PAGES.filter((p) => p.nav).map((p) => ({ id: p.id, label: p.nav, href: p.path }));

function Navbar({ onCta, pageId }) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const active = pageId;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const navLinks = NAV_LINKS;

  return (
    <nav style={{
      position: 'fixed', top: 0, left: 0, right: 0, zIndex: 100,
      background: scrolled ? 'rgba(11,12,16,0.94)' : 'transparent',
      backdropFilter: scrolled ? 'blur(14px)' : 'none',
      borderBottom: scrolled ? '1px solid rgba(255,255,255,0.07)' : 'none',
      transition: 'background 0.3s, border 0.3s',
      padding: '0 clamp(1.5rem, 5vw, 4rem)',
    }}>
      <div style={{ maxWidth: 1240, margin: '0 auto', height: 68, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <a href="/" aria-label="Pitbox — inicio" style={{ display: 'flex', alignItems: 'center', gap: 10, textDecoration: 'none' }}>
          <Logomark />
          <span style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: 19, fontWeight: 700, color: C.white, letterSpacing: '-0.01em' }}>
            Pitbox
          </span>
        </a>

        <div style={{ display: 'flex', gap: 30, alignItems: 'center' }} className="pb-nav-links">
          {navLinks.map(({ id, label, href }) => {
            return (
              <a key={label} href={href} aria-current={active === id ? 'page' : undefined} style={{
                color: active === id ? C.accentL : 'rgba(255,255,255,0.68)',
                fontSize: 14, fontWeight: 500, textDecoration: 'none',
                transition: 'color 0.2s', letterSpacing: '0.01em',
                borderBottom: active === id ? `2px solid ${C.accentL}` : '2px solid transparent',
                paddingBottom: 2,
              }}>{label}</a>
            );
          })}
          <a href="/blog" style={{
            color: 'rgba(255,255,255,0.68)', fontSize: 14, fontWeight: 500, textDecoration: 'none',
            transition: 'color 0.2s', letterSpacing: '0.01em',
            borderBottom: '2px solid transparent', paddingBottom: 2,
          }}>Blog</a>
        </div>

        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }} className="pb-nav-ctas">
          <a href="/login" style={{ color: 'rgba(255,255,255,0.6)', fontSize: 14, fontWeight: 500, textDecoration: 'none' }}>
            Iniciar sesión
          </a>
          <button onClick={onCta} style={{
            background: C.accent, color: C.white, border: 'none', borderRadius: 9,
            padding: '9px 22px', fontSize: 14, fontWeight: 600, cursor: 'pointer',
            transition: 'background 0.2s, transform 0.15s',
            boxShadow: '0 4px 16px rgba(207,58,11,0.3)',
          }}
            onMouseEnter={e => { e.currentTarget.style.background = C.accentL; e.currentTarget.style.transform = 'translateY(-1px)'; }}
            onMouseLeave={e => { e.currentTarget.style.background = C.accent; e.currentTarget.style.transform = 'translateY(0)'; }}
          >
            Solicitar demo →
          </button>
        </div>

        <button onClick={() => setOpen(!open)} className="pb-hamburger" style={{
          background: 'none', border: 'none', color: C.white, cursor: 'pointer', display: 'none',
        }}>
          <Ico d={open ? icons.close : icons.menu} size={24} color={C.white} />
        </button>
      </div>

      {open && (
        <div style={{ background: C.inkD, padding: '1rem 1.5rem 1.5rem', borderTop: '1px solid rgba(255,255,255,0.08)' }}>
          {navLinks.map(({ id, label, href }) => (
            <a key={label} href={href} aria-current={active === id ? 'page' : undefined} onClick={() => setOpen(false)} style={{
              display: 'block', color: active === id ? C.accentL : 'rgba(255,255,255,0.8)', fontSize: 15, padding: '10px 0',
              textDecoration: 'none', borderBottom: '1px solid rgba(255,255,255,0.07)',
            }}>{label}</a>
          ))}
          <a href="/blog" onClick={() => setOpen(false)} style={{
            display: 'block', color: 'rgba(255,255,255,0.8)', fontSize: 15, padding: '10px 0',
            textDecoration: 'none', borderBottom: '1px solid rgba(255,255,255,0.07)',
          }}>Blog</a>
          <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <button onClick={() => { setOpen(false); onCta(); }} style={{
              textAlign: 'center', padding: 12, borderRadius: 9,
              background: C.accent, color: C.white, border: 'none', fontSize: 15, fontWeight: 700, cursor: 'pointer',
            }}>Solicitar demo →</button>
            <a href="/login" onClick={() => setOpen(false)} style={{
              textAlign: 'center', padding: 10, borderRadius: 9,
              border: '1px solid rgba(255,255,255,0.15)', color: 'rgba(255,255,255,0.6)', textDecoration: 'none', fontSize: 14,
            }}>Iniciar sesión</a>
          </div>
        </div>
      )}

      <style>{`
        @media (max-width: 760px) {
          .pb-nav-links, .pb-nav-ctas { display: none !important; }
          .pb-hamburger { display: flex !important; }
        }
      `}</style>
    </nav>
  );
}

/* ─────────────────────────────────────────
   HERO — split layout
───────────────────────────────────────── */
function Hero({ onCta }) {
  return (
    <section id="inicio" style={{
      minHeight: '100vh',
      background: `radial-gradient(ellipse 70% 60% at 65% 40%, rgba(207,58,11,0.12) 0%, transparent 70%), radial-gradient(ellipse 50% 50% at 15% 85%, rgba(139,92,246,0.10) 0%, transparent 60%), linear-gradient(165deg, ${C.inkD} 0%, #121317 55%, #15171D 100%)`,
      display: 'flex', alignItems: 'center',
      padding: '0 clamp(1.5rem, 5vw, 4rem)',
      paddingTop: 68,
      overflow: 'hidden', position: 'relative',
    }}>
      <div style={{
        position: 'absolute', inset: 0, opacity: 0.025,
        backgroundImage: `linear-gradient(${C.white} 1px, transparent 1px), linear-gradient(90deg, ${C.white} 1px, transparent 1px)`,
        backgroundSize: '52px 52px', pointerEvents: 'none',
      }} />

      <div style={{ maxWidth: 1240, margin: '0 auto', width: '100%', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px,1fr))', alignItems: 'center', gap: 'clamp(2rem,6vw,6rem)', paddingTop: 'clamp(2rem,5vh,4rem)', paddingBottom: 'clamp(2rem,5vh,4rem)' }}>

        <div>
          <div style={{
            display: 'inline-flex', alignItems: 'center', gap: 8,
            background: 'rgba(207,58,11,0.12)', border: '1px solid rgba(207,58,11,0.3)',
            borderRadius: 100, padding: '6px 14px', marginBottom: 28,
            '--pb-dy': '8px',
            animation: 'pbRise 0.5s both',
          }}>
            <div style={{ width: 6, height: 6, borderRadius: '50%', background: C.accentL, animation: 'pbPulse 2s infinite' }} />
            <span style={{ fontSize: 12, color: C.accentL, fontWeight: 600, letterSpacing: '0.04em' }}>
              ERP en la nube · Facturación DIAN · NEXA IA
            </span>
          </div>

          <h1 style={{
            fontFamily: "'Space Grotesk', sans-serif",
            fontSize: 'clamp(2.5rem, 4.8vw, 3.6rem)',
            fontWeight: 700, color: C.white, lineHeight: 1.08,
            letterSpacing: '-0.02em', marginBottom: 24,
            '--pb-dy': '16px',
            animation: 'pbRise 0.55s 0.1s both',
          }}>
            El ERP para talleres<br />
            <span style={{ color: C.accentL }}>y negocios en Colombia.</span>
          </h1>

          <p style={{
            fontSize: 13, color: 'rgba(255,255,255,0.5)', fontWeight: 600,
            letterSpacing: '0.02em', marginBottom: 18, marginTop: -8,
            fontFamily: "'Inter', sans-serif", textTransform: 'uppercase',
            '--pb-dy': '10px',
            animation: 'pbRise 0.55s 0.15s both',
          }}>
            Software ERP para talleres automotrices, de motos y comercio
          </p>

          <p style={{
            fontSize: 'clamp(1rem, 2vw, 1.12rem)', color: 'rgba(255,255,255,0.62)',
            lineHeight: 1.7, maxWidth: 480, marginBottom: 36,
            fontFamily: "'Inter', sans-serif",
            '--pb-dy': '12px',
            animation: 'pbRise 0.55s 0.2s both',
          }}>
            Pitbox es el ERP en la nube que controla el taller de principio a fin y conecta
            ventas, facturación electrónica DIAN, inventario, nómina y contabilidad en un mismo lugar — con <b style={{ color: 'rgba(255,255,255,0.85)' }}>NEXA</b>, tu
            asistente de IA, proponiendo cada registro contable listo para aprobar.
          </p>

          <div style={{
            display: 'flex', gap: 12, flexWrap: 'wrap',
            '--pb-dy': '12px',
            animation: 'pbRise 0.55s 0.3s both',
          }}>
            <button onClick={onCta} style={{
              background: C.accent, color: C.white, border: 'none', borderRadius: 11,
              padding: '14px 30px', fontSize: 15, fontWeight: 600, cursor: 'pointer',
              fontFamily: "'Space Grotesk', sans-serif", letterSpacing: '0.01em',
              display: 'flex', alignItems: 'center', gap: 8,
              boxShadow: '0 8px 30px rgba(207,58,11,0.32)',
              transition: 'transform 0.2s, box-shadow 0.2s',
            }}
              onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = '0 12px 38px rgba(207,58,11,0.42)'; }}
              onMouseLeave={e => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = '0 8px 30px rgba(207,58,11,0.32)'; }}
            >
              Solicitar demo <Ico d={icons.arrow} size={16} color="#fff" />
            </button>
            <a href="/funcionalidades" style={{
              display: 'flex', alignItems: 'center', gap: 8,
              color: 'rgba(255,255,255,0.72)', textDecoration: 'none',
              fontSize: 15, fontWeight: 500, padding: '14px 8px',
            }}>
              Ver el producto <Ico d={icons.arrowRight} size={15} color="rgba(255,255,255,0.55)" />
            </a>
          </div>

          <div style={{
            marginTop: 44, display: 'flex', gap: 28, flexWrap: 'wrap',
            '--pb-dy': '0px', animation: 'pbRise 0.55s 0.45s both',
          }}>
            {[
              { label: 'Del ingreso del vehículo a la entrega', sub: 'Taller' },
              { label: 'Ventas, tesorería y contabilidad integradas', sub: 'Finanzas' },
              { label: 'Propone asientos y gastos por ti', sub: 'NEXA · IA' },
            ].map(({ label, sub }) => (
              <div key={sub} style={{ maxWidth: 160 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: C.accentL, letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 4 }}>{sub}</div>
                <div style={{ fontSize: 12.5, color: 'rgba(255,255,255,0.55)', lineHeight: 1.5 }}>{label}</div>
              </div>
            ))}
          </div>
        </div>

        <div style={{
          '--pb-dy': '20px', '--pb-s': '0.98',
          animation: 'pbRise 0.7s 0.2s both',
        }}>
          <div style={{
            border: '1px solid rgba(255,255,255,0.1)', borderRadius: 18,
            boxShadow: '0 40px 90px rgba(0,0,0,0.55), 0 0 0 1px rgba(207,58,11,0.08)',
            overflow: 'hidden', background: '#101114',
          }}>
            <div style={{ display: 'flex', gap: 6, padding: '12px 14px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
              <div style={{ width: 9, height: 9, borderRadius: '50%', background: '#3A3B42' }} />
              <div style={{ width: 9, height: 9, borderRadius: '50%', background: '#3A3B42' }} />
              <div style={{ width: 9, height: 9, borderRadius: '50%', background: '#3A3B42' }} />
            </div>
            <ScreenDashboard />
            <div style={{ padding: '8px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(255,255,255,0.02)' }}>
              <span style={{ fontSize: 10, color: 'rgba(255,255,255,0.3)' }}>3 bodegas activas · 19 OT abiertas</span>
              <div style={{ background: C.accent, borderRadius: 5, padding: '3px 8px', fontSize: 9, color: '#fff', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 3 }}>
                <div style={{ width: 5, height: 5, borderRadius: '50%', background: '#fff', animation: 'pbPulse 2s infinite' }} />
                operando
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ─────────────────────────────────────────
   STATS BAR con contadores
───────────────────────────────────────── */
function StatsBar() {
  const [ref, visible] = useInView();
  const d1 = useCounter(14, 1200, visible);
  const d2 = useCounter(100, 1500, visible);
  const d3 = useCounter(24, 1000, visible);

  return (
    <div ref={ref} style={{
      background: C.graphite,
      borderTop: '1px solid rgba(255,255,255,0.06)', borderBottom: '1px solid rgba(255,255,255,0.06)',
      padding: 'clamp(1.5rem,3vw,2.5rem) clamp(1.5rem,5vw,4rem)',
    }}>
      <div style={{ maxWidth: 1240, margin: '0 auto', display: 'flex', flexWrap: 'wrap', gap: '2rem', justifyContent: 'space-around', alignItems: 'center' }}>
        {[
          { val: `${d1}+`, label: 'Módulos integrados' },
          { val: `${d2}%`, label: 'Facturación electrónica DIAN' },
          { val: `< ${d3}h`, label: 'Tiempo de activación' },
          { val: 'NEXA', label: 'Más módulos activos, más automatiza' },
        ].map(({ val, label }, i) => (
          <div key={i} style={{
            textAlign: 'center',
            opacity: visible ? 1 : 0,
            transform: visible ? 'translateY(0)' : 'translateY(12px)',
            transition: `opacity 0.5s ${i*0.1}s, transform 0.5s ${i*0.1}s`,
          }}>
            <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: 'clamp(1.5rem,3.2vw,2.2rem)', fontWeight: 700, color: C.accentL, letterSpacing: '-0.01em' }}>{val}</div>
            <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.5)', marginTop: 4, fontFamily: "'Inter', sans-serif" }}>{label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────
   SECCIÓN: TALLER (núcleo del producto)
───────────────────────────────────────── */
function TallerSpotlight({ onCta }) {
  const [ref, visible] = useInView();
  const items = [
    { icon: icons.wrench, title: 'Órdenes de trabajo completas', desc: 'Vehículo, técnico asignado, repuestos usados y estado en tiempo real, del ingreso a la entrega.' },
    { icon: icons.percent, title: 'Comisiones por técnico', desc: 'Liquidación de comisiones calculada automáticamente sobre cada orden de trabajo cerrada.' },
    { icon: icons.globe, title: 'Seguimiento público sin login', desc: 'Tu cliente ve el estado de su vehículo con un enlace, sin crear cuenta ni contraseña.' },
    { icon: icons.car, title: 'Consulta RUNT integrada', desc: 'Verifica los datos del vehículo directamente desde la orden de trabajo, sin salir de Pitbox.' },
    { icon: icons.smartphone, title: 'App instalable en el taller', desc: 'Tu equipo instala Taller como app desde el celular, sin tienda de aplicaciones, y sigue trabajando aunque se caiga el internet.' },
    { icon: icons.bell, title: 'Recordatorios de SOAT y técnico-mecánica', isNew: true, desc: 'Pitbox le avisa a tu cliente por correo o WhatsApp días antes de que se le venza el SOAT o la revisión, y lo trae de vuelta a tu taller.' },
    { icon: icons.clipboard, title: 'Acta de ingreso con aceptación del cliente', isNew: true, desc: 'Inventario del vehículo, fotos y condiciones del servicio que el cliente acepta con un código que le llega al celular o al correo.' },
    { icon: icons.scan, title: 'Hoja de vida del vehículo con QR', desc: 'Historial de servicios y próximos mantenimientos por kilometraje o fecha, en un sticker QR que el cliente escanea.' },
  ];

  return (
    <section id="taller" style={{
      position: 'relative', overflow: 'hidden',
      background: `linear-gradient(175deg, ${C.ink} 0%, #101116 100%)`,
      padding: 'clamp(4rem,8vw,7rem) clamp(1.5rem,5vw,4rem)',
      borderBottom: '1px solid rgba(255,255,255,0.06)',
    }}>
      {/* Fondo — foto real de carro + moto en taller, con degradado propio
          oscuro a claro (izq. a der.) que ya deja el lado del texto legible */}
      <div aria-hidden="true" style={{
        position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none', zIndex: 0,
      }}>
        <img src="/assets/landing/taller-bg.webp" alt="" style={{
          position: 'absolute', inset: 0, width: '100%', height: '100%',
          objectFit: 'cover', objectPosition: 'center', opacity: 0.5,
        }} />
        {/* Refuerzo de contraste: en escritorio (columnas lado a lado) oscurece
            la izquierda; en móvil (columnas apiladas) oscurece abajo, dejando
            la foto visible arriba para que no "desaparezca" */}
        <div className="pb-taller-scrim" style={{
          position: 'absolute', inset: 0,
          background: `linear-gradient(90deg, ${C.ink} 0%, rgba(11,12,16,0.75) 32%, rgba(11,12,16,0.15) 62%, transparent 78%)`,
        }} />
      </div>
      <style>{`
        @media (max-width: 800px) {
          #taller .pb-taller-scrim {
            background: linear-gradient(180deg, rgba(11,12,16,0.2) 0%, rgba(11,12,16,0.75) 55%, ${C.ink} 85%) !important;
          }
        }
      `}</style>

      <div ref={ref} style={{ maxWidth: 1240, margin: '0 auto', position: 'relative', zIndex: 1 }}>
        <div style={{
          display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(320px,1fr))',
          gap: 'clamp(2.5rem,6vw,5rem)', alignItems: 'center', marginBottom: 56,
        }}>
          <div style={{ opacity: visible ? 1 : 0, transform: visible ? 'translateY(0)' : 'translateY(16px)', transition: 'opacity 0.6s, transform 0.6s' }}>
            <div style={{ display: 'inline-block', background: 'rgba(207,58,11,0.12)', border: '1px solid rgba(207,58,11,0.28)', borderRadius: 100, padding: '6px 16px', marginBottom: 18 }}>
              <span style={{ fontSize: 12, color: C.accentL, fontWeight: 700, letterSpacing: '0.05em' }}>El núcleo de Pitbox</span>
            </div>
            <h2 style={{
              fontFamily: "'Space Grotesk', sans-serif",
              fontSize: 'clamp(1.8rem,4vw,2.6rem)', fontWeight: 700, color: C.white,
              letterSpacing: '-0.02em', lineHeight: 1.15, marginBottom: 18,
            }}>
              Taller que no pierde el hilo de nada
            </h2>
            <p style={{ color: 'rgba(255,255,255,0.6)', fontSize: 15.5, lineHeight: 1.75, maxWidth: 480 }}>
              Antes de ser una plataforma de finanzas, Pitbox nació para ordenar el taller.
              Sigue siendo lo que mejor hace: vehículos, técnicos y órdenes de trabajo bajo
              control, con visibilidad total para tu equipo y para el cliente.
            </p>
            <button onClick={onCta} style={{
              marginTop: 28, background: 'transparent', color: C.white,
              border: '1.5px solid rgba(255,255,255,0.22)', borderRadius: 10,
              padding: '12px 26px', fontSize: 14, fontWeight: 600, cursor: 'pointer',
              fontFamily: "'Space Grotesk', sans-serif",
              display: 'inline-flex', alignItems: 'center', gap: 8,
              transition: 'border-color 0.2s, background 0.2s',
            }}
              onMouseEnter={e => { e.currentTarget.style.borderColor = C.accentL; e.currentTarget.style.background = 'rgba(207,58,11,0.08)'; }}
              onMouseLeave={e => { e.currentTarget.style.borderColor = 'rgba(255,255,255,0.22)'; e.currentTarget.style.background = 'transparent'; }}
            >
              Solicitar demo <Ico d={icons.arrow} size={15} color={C.white} />
            </button>
          </div>

          <div style={{
            border: '1px solid rgba(255,255,255,0.1)', borderRadius: 16,
            boxShadow: '0 30px 70px rgba(0,0,0,0.5)', overflow: 'hidden',
            opacity: visible ? 1 : 0, transform: visible ? 'translateY(0)' : 'translateY(20px)',
            transition: 'opacity 0.7s 0.15s, transform 0.7s 0.15s',
          }}>
            <ScreenTaller />
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))', gap: 20 }}>
          {items.map(({ icon, title, desc, isNew }, i) => (
            <div key={i} style={{
              position: 'relative',
              background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)',
              borderRadius: 16, padding: '22px 20px',
              opacity: visible ? 1 : 0, transform: visible ? 'translateY(0)' : 'translateY(16px)',
              transition: `opacity 0.5s ${0.1 + i * 0.08}s, transform 0.5s ${0.1 + i * 0.08}s`,
            }}>
              <div style={{
                width: 40, height: 40, borderRadius: 11, background: 'rgba(207,58,11,0.14)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 14,
              }}>
                <Ico d={icon} size={18} color={C.accentL} strokeWidth={1.7} />
              </div>
              {isNew && (
                <span style={{ position: 'absolute', top: 16, right: 16, fontSize: 10, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: C.accentL, background: 'rgba(207,58,11,0.14)', border: '1px solid rgba(207,58,11,0.3)', borderRadius: 100, padding: '3px 8px' }}>Nuevo</span>
              )}
              <h4 style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: 15, fontWeight: 700, color: C.white, marginBottom: 8 }}>{title}</h4>
              <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.55)', lineHeight: 1.6 }}>{desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* Mini visualizations */
function MiniFacturacion({ accent }) {
  return (
    <div style={{ textAlign: 'center' }}>
      <div style={{
        width: 100, height: 100, borderRadius: '50%', margin: '0 auto 16px',
        background: `${accent}12`, border: `2px solid ${accent}30`,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        <Ico d={icons.invoice} size={44} color={accent} strokeWidth={1.4} />
      </div>
      <div style={{ fontSize: 13, fontWeight: 600, color: C.gray900, marginBottom: 8 }}>FES-1128 emitida</div>
      {[
        ['Validación DIAN aceptada', accent],
        ['CUFE generado automáticamente', accent],
        ['Enviada al correo del cliente', '#64748B'],
      ].map(([txt, col], i) => (
        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'center', marginBottom: 6 }}>
          <div style={{ width: 6, height: 6, borderRadius: '50%', background: col, flexShrink: 0 }} />
          <span style={{ fontSize: 12, color: col }}>{txt}</span>
        </div>
      ))}
    </div>
  );
}

function MiniContabilidad({ accent }) {
  const items = [
    { label: 'Activos', val: 72, col: C.signal },
    { label: 'Pasivos', val: 38, col: C.caution },
    { label: 'Patrimonio', val: 58, col: accent },
  ];
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {items.map(({ label, val, col }, i) => (
        <div key={i}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
            <span style={{ fontSize: 12, color: C.gray700 }}>{label}</span>
            <span style={{ fontSize: 12, fontWeight: 700, color: col }}>{val}%</span>
          </div>
          <div style={{ height: 6, background: '#E3E1DB', borderRadius: 3 }}>
            <div style={{ height: '100%', width: `${val}%`, background: col, borderRadius: 3, transition: 'width 1.2s ease' }} />
          </div>
        </div>
      ))}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
        <Ico d={icons.sparkle} size={13} color={C.ai} />
        <span style={{ fontSize: 11.5, color: C.gray500 }}>2 asientos propuestos por NEXA, listos para aprobar</span>
      </div>
    </div>
  );
}

function MiniInventario({ accent }) {
  const items = [
    { label: 'Bodega Principal', val: 88, col: C.signal },
    { label: 'Sucursal Sur', val: 61, col: accent },
    { label: 'Sucursal Norte', val: 74, col: C.signal },
    { label: 'Referencias en alerta', val: 7, col: C.caution, isCount: true },
  ];
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {items.map(({ label, val, col, isCount }, i) => (
        <div key={i}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
            <span style={{ fontSize: 12, color: C.gray700 }}>{label}</span>
            <span style={{ fontSize: 12, fontWeight: 700, color: col }}>{isCount ? val : `${val}%`}</span>
          </div>
          {!isCount && (
            <div style={{ height: 6, background: '#E3E1DB', borderRadius: 3 }}>
              <div style={{ height: '100%', width: `${val}%`, background: col, borderRadius: 3, transition: 'width 1.2s ease' }} />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

/* ─────────────────────────────────────────
   SECCIÓN: PRODUCTO (ventas, contabilidad, inventario)
───────────────────────────────────────── */
function ProductSection() {
  const features = [
    {
      icon: icons.invoice, accent: C.signal,
      title: 'Ventas y facturación electrónica sin fricción',
      desc: 'Cada venta se factura con validación DIAN integrada en el mismo flujo. El CUFE, la aceptación y la importación de facturas XML de proveedores quedan registrados sin doble digitación.',
      bullets: ['Validación DIAN en el mismo flujo de venta', 'Cotizaciones que el cliente aprueba desde un enlace', 'Varias remisiones en una sola factura electrónica', 'Impresión en tirilla POS', 'Importación de facturas XML de proveedores', 'Cartera por cobrar con recordatorios por WhatsApp'],
      side: 'right',
    },
    {
      icon: icons.book, accent: C.accentL,
      title: 'Contabilidad que se arma sola',
      desc: 'Plan de cuentas, asientos y estados financieros generados a partir de tu operación diaria — ventas, compras y gastos se contabilizan sin que tengas que digitar cada movimiento.',
      bullets: ['Plan de cuentas configurable (PUC)', 'Asientos automáticos por operación', 'Balance y estado de resultados', 'Libros: diario, mayor, auxiliar e IVA'],
      side: 'left',
    },
    {
      icon: icons.warehouse, accent: C.caution,
      title: 'Inventario que se sincroniza solo',
      desc: 'Cada bodega o sede controla su propio stock, con transferencias trazables, alertas antes de que un producto se agote y precios que se ajustan solos con tu margen de ganancia.',
      bullets: ['Multi-bodega y multi-sede', 'Pedidos a proveedores en PDF por correo o WhatsApp', 'Margen de ganancia por categoría y recálculo de precios en bloque', 'Alertas cuando sube el costo de compra', 'Conteo físico con Excel', 'Escaneo de código de barras'],
      side: 'right',
    },
  ];

  return (
    <section id="producto" style={{ background: C.gray50, padding: 'clamp(4rem,8vw,7rem) clamp(1.5rem,5vw,4rem)' }}>
      <div style={{ maxWidth: 1240, margin: '0 auto' }}>
        <div style={{ textAlign: 'center', marginBottom: 72 }}>
          <div style={{ display: 'inline-block', background: '#F4E9D8', borderRadius: 100, padding: '6px 16px', marginBottom: 16 }}>
            <span style={{ fontSize: 12, color: C.accent, fontWeight: 700, letterSpacing: '0.05em' }}>Por qué Pitbox</span>
          </div>
          <h2 style={{
            fontFamily: "'Space Grotesk', sans-serif",
            fontSize: 'clamp(1.8rem,4vw,2.6rem)', fontWeight: 700, color: C.gray900,
            letterSpacing: '-0.02em', lineHeight: 1.15, marginBottom: 16,
          }}>
            Del taller a los estados financieros,<br />sin salir de una sola plataforma
          </h2>
          <p style={{ color: C.gray500, fontSize: 'clamp(1rem,2vw,1.1rem)', maxWidth: 560, margin: '0 auto' }}>
            Sin instalaciones complejas, sin sistemas sueltos entre sí. Actívala en menos de 24 horas.
          </p>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 'clamp(4rem,8vw,6rem)' }}>
          {features.map(({ icon, accent, title, desc, bullets, side }, i) => {
            const [ref, visible] = useInView();
            const isRight = side === 'right';
            return (
              <div ref={ref} key={i} style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(280px,1fr))',
                gap: 'clamp(2rem,5vw,5rem)',
                alignItems: 'center',
                opacity: visible ? 1 : 0,
                transform: visible ? 'translateY(0)' : 'translateY(24px)',
                transition: 'opacity 0.6s, transform 0.6s',
              }}>
                <div style={{ order: isRight ? 1 : 2 }}>
                  <div style={{
                    width: 50, height: 50, borderRadius: 13,
                    background: `${accent}15`,
                    display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 20,
                  }}>
                    <Ico d={icon} size={23} color={accent} strokeWidth={1.7} />
                  </div>
                  <h3 style={{
                    fontFamily: "'Space Grotesk', sans-serif",
                    fontSize: 'clamp(1.3rem,2.4vw,1.7rem)', fontWeight: 700, color: C.gray900,
                    letterSpacing: '-0.01em', marginBottom: 16,
                  }}>{title}</h3>
                  <p style={{ fontSize: 15, color: C.gray500, lineHeight: 1.7, marginBottom: 24 }}>{desc}</p>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {bullets.map((b, j) => (
                      <div key={j} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div style={{
                          width: 20, height: 20, borderRadius: '50%', background: `${accent}18`,
                          display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                        }}>
                          <Ico d={icons.check} size={11} color={accent} strokeWidth={2.5} />
                        </div>
                        <span style={{ fontSize: 14, color: C.gray700 }}>{b}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div style={{
                  order: isRight ? 2 : 1,
                  background: `linear-gradient(135deg, ${accent}0A, ${accent}04)`,
                  border: `1px solid ${accent}22`,
                  borderRadius: 20, padding: 'clamp(1.5rem,3vw,3rem)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  minHeight: 220,
                }}>
                  <div style={{ width: '100%' }}>
                    {i === 0 && <MiniFacturacion accent={accent} />}
                    {i === 1 && <MiniContabilidad accent={accent} />}
                    {i === 2 && <MiniInventario accent={accent} />}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ─────────────────────────────────────────
   SECCIÓN: NEXA (motor de valor — destacado)
───────────────────────────────────────── */
function NexaBanner({ onCta }) {
  const [ref, visible] = useInView();
  const cards = [
    { icon: icons.bot, title: 'Ve toda tu operación', desc: 'Cuantos más módulos actives, más contexto tiene NEXA: ventas, compras, tesorería e inventario.' },
    { icon: icons.check, title: 'Tú apruebas', desc: 'Cada propuesta de gasto, pago o asiento espera tu visto bueno antes de contabilizarse.' },
    { icon: icons.chart, title: 'Multiplica el valor de Pitbox', desc: 'Con todo activo, NEXA hace el trabajo contable pesado — es donde más tiempo y dinero ahorras.' },
  ];

  return (
    <section id="nexa" style={{
      position: 'relative', overflow: 'hidden',
      background: `radial-gradient(circle at 15% 20%, rgba(139,92,246,0.22), transparent 55%), radial-gradient(circle at 85% 80%, rgba(207,58,11,0.14), transparent 50%), ${C.inkD}`,
      padding: 'clamp(4rem,8vw,7rem) clamp(1.5rem,5vw,4rem)',
      borderTop: '1px solid rgba(255,255,255,0.06)', borderBottom: '1px solid rgba(255,255,255,0.06)',
    }}>
      <div ref={ref} style={{
        maxWidth: 1100, margin: '0 auto', textAlign: 'center',
        opacity: visible ? 1 : 0, transform: visible ? 'translateY(0)' : 'translateY(20px)',
        transition: 'opacity 0.6s, transform 0.6s',
      }}>
        <div style={{
          display: 'inline-flex', alignItems: 'center', gap: 8,
          background: 'rgba(139,92,246,0.15)', border: '1px solid rgba(139,92,246,0.35)',
          borderRadius: 100, padding: '6px 16px', marginBottom: 24,
        }}>
          <Ico d={icons.sparkle} size={13} color={C.aiL} />
          <span style={{ fontSize: 12, color: C.aiL, fontWeight: 700, letterSpacing: '0.05em' }}>El motor de valor de Pitbox</span>
        </div>

        <h2 style={{
          fontFamily: "'Space Grotesk', sans-serif",
          fontSize: 'clamp(2rem,4.6vw,3rem)', fontWeight: 700, color: C.white,
          letterSpacing: '-0.02em', lineHeight: 1.15, marginBottom: 18,
        }}>
          Conoce a <span style={{ color: C.aiL }}>NEXA</span>, tu copiloto contable
        </h2>
        <p style={{
          color: 'rgba(255,255,255,0.6)', fontSize: 'clamp(1rem,2vw,1.15rem)',
          lineHeight: 1.7, maxWidth: 640, margin: '0 auto 20px',
        }}>
          NEXA revisa tu operación, propone gastos, pagos y asientos contables, y solo
          ejecuta lo que tú apruebas.
        </p>
        <p style={{
          color: C.aiL, fontSize: 14.5, fontWeight: 600,
          maxWidth: 560, margin: '0 auto 48px', lineHeight: 1.6,
        }}>
          Entre más módulos de Pitbox tengas activos — inventario, ventas, tesorería,
          contabilidad —, más contexto tiene NEXA y más trabajo contable te ahorra.
        </p>

        <div style={{
          display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px,1fr))',
          gap: 20, marginBottom: 48, textAlign: 'left',
        }}>
          {cards.map(({ icon, title, desc }, i) => (
            <div key={i} style={{
              background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)',
              borderRadius: 16, padding: '24px 22px',
              opacity: visible ? 1 : 0, transform: visible ? 'translateY(0)' : 'translateY(16px)',
              transition: `opacity 0.5s ${0.1 + i * 0.1}s, transform 0.5s ${0.1 + i * 0.1}s`,
            }}>
              <div style={{
                width: 44, height: 44, borderRadius: 12, background: 'rgba(139,92,246,0.15)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 16,
              }}>
                <Ico d={icon} size={20} color={C.aiL} strokeWidth={1.7} />
              </div>
              <h3 style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: 16, fontWeight: 700, color: C.white, marginBottom: 8 }}>{title}</h3>
              <p style={{ fontSize: 13.5, color: 'rgba(255,255,255,0.55)', lineHeight: 1.6 }}>{desc}</p>
            </div>
          ))}
        </div>

        <button onClick={onCta} style={{
          background: C.ai, color: C.white, border: 'none', borderRadius: 11,
          padding: '14px 32px', fontSize: 15, fontWeight: 600, cursor: 'pointer',
          fontFamily: "'Space Grotesk', sans-serif",
          display: 'inline-flex', alignItems: 'center', gap: 8,
          boxShadow: '0 8px 32px rgba(139,92,246,0.4)',
          transition: 'transform 0.2s, box-shadow 0.2s',
        }}
          onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = '0 12px 40px rgba(139,92,246,0.5)'; }}
          onMouseLeave={e => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = '0 8px 32px rgba(139,92,246,0.4)'; }}
        >
          Ver NEXA en acción <Ico d={icons.arrow} size={16} color="#fff" />
        </button>
      </div>
    </section>
  );
}

/* ─────────────────────────────────────────
   SECCIÓN: MÓDULOS (tabs)
───────────────────────────────────────── */
function ModulesSection() {
  const [ref, visible] = useInView();
  const [active, setActive] = useState(0);

  const modules = [
    {
      name: 'Taller',
      icon: icons.wrench, accent: C.accentL,
      desc: 'Órdenes de trabajo con vehículos, técnicos y estado en tiempo real, desde el ingreso hasta la entrega al cliente.',
      bullets: ['Vehículos y ficha del cliente', 'Consulta RUNT integrada', 'Comisiones por técnico', 'Seguimiento público de OT sin login', 'Recordatorios de SOAT y técnico-mecánica', 'Acta de ingreso aceptada con código', 'Agenda de citas en línea'],
    },
    {
      name: 'Ventas y facturación',
      icon: icons.invoice, accent: C.signal,
      desc: 'Ventas con facturación electrónica y validación DIAN integradas en el mismo flujo, sin doble digitación.',
      bullets: ['CUFE y eventos DIAN en la venta', 'Cotizaciones con aprobación en línea', 'Remisiones agrupadas en una factura', 'Retenciones, IVA e impoconsumo', 'Impresión en tirilla POS', 'Cuentas por cobrar'],
    },
    {
      name: 'Contabilidad',
      icon: icons.book, accent: C.accentL,
      desc: 'Plan de cuentas, asientos y reportes financieros generados a partir de tu operación diaria, sin doble digitación.',
      bullets: ['Plan de cuentas configurable', 'Asientos contables automáticos', 'Mapeo de cuentas por tipo de operación', 'Balance y estado de resultados'],
    },
    {
      name: 'Tesorería',
      icon: icons.bank, accent: C.signal,
      desc: 'Cuentas por pagar, gastos operativos y flujo de caja al día, con apertura y cierre de cajas por sede.',
      bullets: ['Cuentas por pagar a proveedores', 'Gastos operativos por categoría', 'Flujo de caja en tiempo real', 'Cajas por sede con arqueo'],
    },
    {
      name: 'Nómina electrónica', isNew: true,
      icon: icons.users, accent: C.signal,
      desc: 'Liquidación automática de tu equipo y comprobantes electrónicos de nómina ante la DIAN, sin hojas de cálculo ni doble digitación.',
      bullets: ['Liquidación automática por periodo', 'Comprobantes electrónicos DIAN', 'Planilla PILA', 'Alertas de vencimiento de contrato', 'Certificados laborales y de ingresos'],
    },
    {
      name: 'CRM', isNew: true,
      icon: icons.target, accent: C.accent,
      desc: 'Pipeline de oportunidades y vista 360° del cliente, para que ningún seguimiento comercial se pierda entre WhatsApp, llamadas y correos.',
      bullets: ['Pipeline de oportunidades por etapa', 'Vista 360° del cliente', 'Tareas de seguimiento con alertas', 'Etiquetas y automatizaciones'],
    },
    {
      name: 'NEXA · IA',
      icon: icons.sparkle, accent: C.ai,
      desc: 'Tu asistente de inteligencia artificial: analiza tu operación y propone gastos, pagos y asientos contables listos para aprobar.',
      bullets: ['Propone gastos y pagos automáticamente', 'Genera asientos contables por ti', 'Tú apruebas o rechazas cada acción', 'Nada se contabiliza sin tu visto bueno'],
    },
    {
      name: 'Inventario', isNew: true,
      icon: icons.package, accent: C.caution,
      desc: 'Productos, categorías y existencias sincronizadas en tiempo real, con pedidos a proveedores y precios que siguen tu margen de ganancia.',
      bullets: ['Pedidos a proveedores en PDF', 'Margen de ganancia por categoría', 'Alertas de costo de compra', 'Productos equivalentes', 'Escaneo de código de barras', 'Devoluciones a proveedor y de cliente'],
    },
    {
      name: 'Alertas y reportes',
      icon: icons.bell, accent: C.caution,
      desc: 'Notificaciones automáticas de stock bajo y reportes de ventas, compras y productividad al día.',
      bullets: ['Alertas de stock configurables', 'Reportes de ventas y compras', 'Indicadores de comisiones', 'Exportación de datos'],
    },
    {
      name: 'WhatsApp',
      icon: icons.whatsapp, accent: C.signal,
      desc: 'Envía órdenes de trabajo, cotizaciones, facturas y recordatorios a tus clientes por WhatsApp, desde tu número o conectando el WhatsApp de la empresa.',
      bullets: ['OT, cotizaciones y facturas por WhatsApp', 'Aviso de recepción del vehículo', 'Recordatorios de citas, SOAT y cobros', 'Bandeja de conversaciones con WhatsApp conectado'],
    },
  ];

  const mod = modules[active];

  return (
    <section id="modulos" style={{ background: C.gray50, padding: 'clamp(4rem,8vw,7rem) clamp(1.5rem,5vw,4rem)' }}>
      <div ref={ref} style={{ maxWidth: 1240, margin: '0 auto' }}>
        <div style={{ textAlign: 'center', marginBottom: 48 }}>
          <div style={{ display: 'inline-block', background: '#F4E9D8', borderRadius: 100, padding: '6px 16px', marginBottom: 16 }}>
            <span style={{ fontSize: 12, color: C.accent, fontWeight: 700, letterSpacing: '0.05em' }}>Módulos</span>
          </div>
          <h2 style={{
            fontFamily: "'Space Grotesk', sans-serif",
            fontSize: 'clamp(1.8rem,4vw,2.4rem)', fontWeight: 700, color: C.gray900,
            letterSpacing: '-0.02em', lineHeight: 1.15,
          }}>
            Un módulo para cada parte de tu operación
          </h2>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center', marginBottom: 32 }}>
          {modules.map(({ name, icon, isNew }, i) => (
            <button key={name} onClick={() => setActive(i)} style={{
              position: 'relative',
              display: 'flex', alignItems: 'center', gap: 8,
              padding: '10px 20px', borderRadius: 10, fontSize: 14, fontWeight: 600, cursor: 'pointer',
              border: `1.5px solid ${active === i ? C.accent : C.gray200}`,
              background: active === i ? C.accent : C.white,
              color: active === i ? 'white' : C.gray500,
              transition: 'all 0.2s',
            }}>
              <Ico d={icon} size={15} color={active === i ? 'white' : C.gray500} />
              {name}
              {isNew && (
                <span style={{
                  position: 'absolute', top: -9, right: -8,
                  background: C.signal, color: 'white', fontSize: 9, fontWeight: 700,
                  letterSpacing: '0.03em', borderRadius: 100, padding: '2px 7px',
                  boxShadow: '0 2px 6px rgba(0,0,0,0.18)', pointerEvents: 'none',
                }}>NUEVO</span>
              )}
            </button>
          ))}
        </div>

        <div style={{
          background: C.white, border: `1px solid ${C.gray200}`, borderRadius: 20,
          padding: 'clamp(2rem,4vw,3rem)',
          display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))',
          gap: 'clamp(2rem,4vw,3rem)', alignItems: 'center',
        }}>
          <div>
            <div style={{
              width: 56, height: 56, borderRadius: 16, background: `${mod.accent}15`,
              display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 20,
            }}>
              <Ico d={mod.icon} size={26} color={mod.accent} strokeWidth={1.6} />
            </div>
            <h3 style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: 21, fontWeight: 700, color: C.gray900, marginBottom: 12 }}>
              {mod.name}
            </h3>
            <p style={{ fontSize: 15, color: C.gray500, lineHeight: 1.7, marginBottom: 24 }}>{mod.desc}</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {mod.bullets.map((b, j) => (
                <div key={j} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{
                    width: 20, height: 20, borderRadius: '50%', background: `${mod.accent}18`,
                    display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                  }}>
                    <Ico d={icons.check} size={11} color={mod.accent} strokeWidth={2.5} />
                  </div>
                  <span style={{ fontSize: 14, color: C.gray700 }}>{b}</span>
                </div>
              ))}
            </div>
          </div>
          <div style={{ background: C.gray50, borderRadius: 12, padding: 24, border: `1px solid ${C.gray100}` }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: C.gray400, letterSpacing: '0.05em', textTransform: 'uppercase', marginBottom: 16 }}>Además incluye</div>
            {['Roles y permisos por sede', 'Transferencias entre bodegas', 'Compras y cuentas por pagar', 'Panel de superadministrador', 'Consumos internos', 'Historial de auditoría'].map((t, i) => (
              <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', marginBottom: 10 }}>
                <div style={{ width: 5, height: 5, borderRadius: '50%', background: C.gray400, marginTop: 6, flexShrink: 0 }} />
                <span style={{ fontSize: 13, color: C.gray500, lineHeight: 1.5 }}>{t}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ─────────────────────────────────────────
   SECCIÓN: SECTORES
───────────────────────────────────────── */
/* ─────────────────────────────────────────
   SECCIÓN: CUMPLIMIENTO (normativa colombiana)
───────────────────────────────────────── */
function ComplianceStrip() {
  const [ref, visible] = useInView();
  const items = [
    { icon: icons.invoice, title: 'Facturación electrónica DIAN', desc: 'Factura, notas, documento soporte y eventos RADIAN.' },
    { icon: icons.users, title: 'Nómina electrónica y PILA', desc: 'Comprobantes de nómina ante la DIAN y planilla de seguridad social.' },
    { icon: icons.book, title: 'Contabilidad bajo PUC', desc: 'Retenciones, IVA e impoconsumo contabilizados en cada operación.' },
    { icon: icons.check, title: 'Habeas data (Ley 1581)', desc: 'Autorización de tratamiento de datos que el cliente acepta con un código de verificación.' },
  ];
  return (
    <section style={{ background: C.white, padding: 'clamp(3rem,6vw,5rem) clamp(1.5rem,5vw,4rem)', borderTop: `1px solid ${C.gray200}` }}>
      <div ref={ref} style={{ maxWidth: 1240, margin: '0 auto' }}>
        <h2 style={{
          fontFamily: "'Space Grotesk', sans-serif", fontSize: 'clamp(1.5rem,3vw,2rem)', fontWeight: 700,
          color: C.gray900, letterSpacing: '-0.02em', textAlign: 'center', marginBottom: 8,
        }}>
          Al día con la normativa colombiana
        </h2>
        <p style={{ fontSize: 15, color: C.gray500, textAlign: 'center', maxWidth: 560, margin: '0 auto 36px' }}>
          Lo que te exige la DIAN y la ley queda resuelto dentro de tu operación diaria.
        </p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: 16 }}>
          {items.map(({ icon, title, desc }, i) => (
            <div key={title} style={{
              display: 'flex', gap: 14, alignItems: 'flex-start',
              border: `1px solid ${C.gray200}`, borderRadius: 14, padding: '18px 16px',
              opacity: visible ? 1 : 0, transform: visible ? 'translateY(0)' : 'translateY(12px)',
              transition: `opacity 0.5s ${0.05 + i * 0.08}s, transform 0.5s ${0.05 + i * 0.08}s`,
            }}>
              <div style={{ flexShrink: 0, width: 38, height: 38, borderRadius: 10, background: 'rgba(207,58,11,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Ico d={icon} size={18} color={C.accent} strokeWidth={1.7} />
              </div>
              <div>
                <h4 style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: 15, fontWeight: 700, color: C.gray900, marginBottom: 4 }}>{title}</h4>
                <p style={{ fontSize: 13, color: C.gray500, lineHeight: 1.55 }}>{desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Sectors() {
  const [ref, visible] = useInView();
  const segs = [
    { icon: icons.car, title: 'Talleres mecánicos', desc: 'Vehículos, órdenes de trabajo, técnicos y comisiones en un solo panel.' },
    { icon: icons.package, title: 'Almacenes de repuestos', desc: 'Inventario por referencia con alertas de stock y escaneo de código de barras.' },
    { icon: icons.warehouse, title: 'Distribuidoras', desc: 'Multi-bodega con transferencias trazables entre sedes y control de compras.' },
    { icon: icons.building, title: 'Ferreterías y comercio', desc: 'Ventas, facturación electrónica y reportes al día para negocios de uno o varios puntos.' },
    { icon: icons.motorcycle, title: 'Concesionarios y ensambladoras', desc: 'Alistamiento, entrega, garantías y liquidaciones sincronizadas con el Core Ensambladora, con consulta RUNT integrada.' },
  ];

  return (
    <section id="sectores" style={{ background: C.white, padding: 'clamp(4rem,8vw,7rem) clamp(1.5rem,5vw,4rem)' }}>
      <div style={{ maxWidth: 1240, margin: '0 auto' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))', gap: 'clamp(2rem,6vw,6rem)', alignItems: 'center' }}>
          <div ref={ref}>
            <div style={{ display: 'inline-block', background: '#F4E9D8', borderRadius: 100, padding: '6px 16px', marginBottom: 16 }}>
              <span style={{ fontSize: 12, color: C.accent, fontWeight: 700, letterSpacing: '0.05em' }}>Sectores</span>
            </div>
            <h2 style={{
              fontFamily: "'Space Grotesk', sans-serif",
              fontSize: 'clamp(1.8rem,3.5vw,2.3rem)', fontWeight: 700, color: C.gray900,
              letterSpacing: '-0.02em', lineHeight: 1.15, marginBottom: 16,
              opacity: visible ? 1 : 0, transition: 'opacity 0.5s',
            }}>
              Pensado para la operación colombiana
            </h2>
            <p style={{ color: C.gray500, fontSize: 15, lineHeight: 1.7, marginBottom: 28, opacity: visible ? 1 : 0, transition: 'opacity 0.5s 0.1s' }}>
              Cada negocio tiene su propio ritmo. Pitbox se adapta desde un solo punto de venta hasta una red de bodegas y sedes.
            </p>
            <a href="/funcionalidades#modulos" style={{
              display: 'inline-block', textDecoration: 'none',
              background: C.ink, color: 'white', border: 'none', borderRadius: 10,
              padding: '12px 24px', fontSize: 14, fontWeight: 600, cursor: 'pointer',
              fontFamily: "'Space Grotesk', sans-serif",
              opacity: visible ? 1 : 0, transition: 'opacity 0.5s 0.2s',
            }}>
              Ver todos los módulos →
            </a>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px,1fr))', gap: 16 }}>
            {segs.map(({ icon, title, desc }, i) => (
              <div key={i} style={{
                background: C.gray50, border: `1px solid ${C.gray100}`,
                borderRadius: 14, padding: '24px 20px',
                opacity: visible ? 1 : 0,
                transform: visible ? 'translateY(0)' : 'translateY(16px)',
                transition: `opacity 0.5s ${i*0.1}s, transform 0.5s ${i*0.1}s`,
              }}>
                <div style={{ marginBottom: 14 }}>
                  <Ico d={icon} size={22} color={C.accent} strokeWidth={1.6} />
                </div>
                <h4 style={{ fontSize: 14, fontWeight: 700, color: C.gray900, marginBottom: 8 }}>{title}</h4>
                <p style={{ fontSize: 13, color: C.gray500, lineHeight: 1.6 }}>{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ─────────────────────────────────────────
   CTA FINAL
───────────────────────────────────────── */
function FinalCta({ onCta }) {
  const [ref, visible] = useInView();
  return (
    <section style={{
      background: `linear-gradient(150deg, ${C.inkD} 0%, #121317 60%, #15171D 100%)`,
      padding: 'clamp(4rem,8vw,7rem) clamp(1.5rem,5vw,4rem)',
      textAlign: 'center',
    }}>
      <div ref={ref} style={{ maxWidth: 680, margin: '0 auto' }}>
        <h2 style={{
          fontFamily: "'Space Grotesk', sans-serif",
          fontSize: 'clamp(2rem,4.6vw,2.8rem)', fontWeight: 700, color: C.white,
          letterSpacing: '-0.02em', lineHeight: 1.15, marginBottom: 20,
          opacity: visible ? 1 : 0, transform: visible ? 'translateY(0)' : 'translateY(16px)',
          transition: 'opacity 0.5s, transform 0.5s',
        }}>
          Pon tu operación en la línea de salida
        </h2>
        <p style={{
          color: 'rgba(255,255,255,0.6)', fontSize: 'clamp(1rem,2vw,1.1rem)',
          lineHeight: 1.7, marginBottom: 36,
          opacity: visible ? 1 : 0, transition: 'opacity 0.5s 0.15s',
        }}>
          Agenda una demo y te mostramos cómo Pitbox controla tu taller, ventas, nómina, tesorería y contabilidad — con NEXA proponiendo cada registro por ti.
        </p>
        <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap', opacity: visible ? 1 : 0, transition: 'opacity 0.5s 0.25s' }}>
          <button onClick={onCta} style={{
            background: C.accent, color: C.white, border: 'none', borderRadius: 12,
            padding: '16px 40px', fontSize: 16, fontWeight: 600, cursor: 'pointer',
            fontFamily: "'Space Grotesk', sans-serif",
            boxShadow: '0 8px 32px rgba(207,58,11,0.35)',
            transition: 'transform 0.2s',
          }}
            onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-2px)'}
            onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}
          >
            Solicitar demo →
          </button>
        </div>
        <div style={{ marginTop: 36, display: 'flex', justifyContent: 'center', gap: 'clamp(1rem,4vw,3rem)', flexWrap: 'wrap' }}>
          {['Sin instalaciones complejas', 'Activación multi-sede', 'Soporte en español'].map(t => (
            <div key={t} style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <Ico d={icons.check} size={14} color={C.signalL} strokeWidth={2.5} />
              <span style={{ fontSize: 13, color: 'rgba(255,255,255,0.6)' }}>{t}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ─────────────────────────────────────────
   FOOTER
───────────────────────────────────────── */
function ContactBanner({ onCta }) {
  const [ref, visible] = useInView();
  return (
    <div ref={ref} style={{
      maxWidth: 1240, margin: '0 auto 48px',
      display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))',
      gap: '2rem', alignItems: 'center',
      background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)',
      borderRadius: 20, padding: 'clamp(1.75rem,4vw,3rem)',
      opacity: visible ? 1 : 0, transform: visible ? 'translateY(0)' : 'translateY(16px)',
      transition: 'opacity 0.6s, transform 0.6s',
    }}>
      <div>
        <div style={{ display: 'inline-block', background: 'rgba(207,58,11,0.12)', border: '1px solid rgba(207,58,11,0.3)', borderRadius: 100, padding: '6px 16px', marginBottom: 16 }}>
          <span style={{ fontSize: 12, color: C.accentL, fontWeight: 700, letterSpacing: '0.05em' }}>Contacto</span>
        </div>
        <h2 style={{
          fontFamily: "'Space Grotesk', sans-serif",
          fontSize: 'clamp(1.5rem,3vw,2rem)', fontWeight: 700, color: C.white,
          letterSpacing: '-0.02em', lineHeight: 1.2, marginBottom: 12,
        }}>
          ¿Hablamos de tu operación?
        </h2>
        <p style={{ color: 'rgba(255,255,255,0.6)', fontSize: 14.5, lineHeight: 1.7, maxWidth: 440 }}>
          Cuéntanos cómo trabaja tu taller o negocio y te mostramos Pitbox funcionando con tus propios datos, sin compromiso.
        </p>
        <button onClick={copyEmail} style={{
          display: 'inline-flex', alignItems: 'center', gap: 8, marginTop: 20,
          color: C.accentL, background: 'none', border: 'none', cursor: 'pointer', padding: 0,
          fontSize: 15, fontWeight: 600, fontFamily: "'Inter', sans-serif",
        }} title="Copiar correo">
          <Ico d={icons.mail} size={16} color={C.accentL} /> {CONTACT_EMAIL}
          <Ico d={icons.clipboard} size={13} color="rgba(255,255,255,0.35)" strokeWidth={1.8} />
        </button>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'flex-start' }}>
        <button onClick={onCta} style={{
          background: C.accent, color: C.white, border: 'none', borderRadius: 11,
          padding: '14px 30px', fontSize: 15, fontWeight: 600, cursor: 'pointer',
          fontFamily: "'Space Grotesk', sans-serif",
          display: 'flex', alignItems: 'center', gap: 8,
          boxShadow: '0 8px 30px rgba(207,58,11,0.32)',
          transition: 'transform 0.2s',
        }}
          onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-2px)'}
          onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}
        >
          Solicitar demo <Ico d={icons.arrow} size={16} color="#fff" />
        </button>
      </div>
    </div>
  );
}

function Footer({ onCta, pageId }) {
  return (
    <footer style={{
      background: C.inkD, borderTop: '1px solid rgba(255,255,255,0.06)',
      padding: 'clamp(2.5rem,5vw,4rem) clamp(1.5rem,5vw,4rem) 2rem',
    }}>
      {/* En /contacto el bloque de contacto ya es el contenido de la página. */}
      {!['contacto', 'registro'].includes(pageId) && <ContactBanner onCta={onCta} />}
      <div style={{ maxWidth: 1240, margin: '0 auto' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '3rem 6rem', marginBottom: 40 }}>
          <div style={{ flex: '1 1 260px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
              <Logomark size={32} />
              <span style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: 18, fontWeight: 700, color: C.white }}>Pitbox</span>
            </div>
            <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.45)', lineHeight: 1.7, maxWidth: 280 }}>
              ERP en la nube para talleres y negocios colombianos: taller, ventas, facturación electrónica, inventario, nómina electrónica, CRM, tesorería y contabilidad, con NEXA como asistente de IA. Desarrollado por ESC DataCore.
            </p>
            <button onClick={copyEmail} title="Copiar correo" style={{
              display: 'inline-flex', alignItems: 'center', gap: 6,
              color: 'rgba(255,255,255,0.45)', background: 'none', border: 'none', cursor: 'pointer', padding: 0,
              fontSize: 13, marginTop: 16, transition: 'color 0.2s', fontFamily: "'Inter', sans-serif",
            }}
              onMouseEnter={e => e.currentTarget.style.color = C.accentL}
              onMouseLeave={e => e.currentTarget.style.color = 'rgba(255,255,255,0.45)'}>
              <Ico d={icons.mail} size={14} color="currentColor" /> {CONTACT_EMAIL}
            </button>
            {/* Sello de ComparaSoftware: el enlace y el texto van tal cual los
                entrega el directorio (sin nofollow) para que valide el perfil. */}
            <div style={{ marginTop: 20 }}>
              <a href="https://www.comparasoftware.co/pitbox" target="_blank" rel="noopener" style={{ display: 'inline-block' }}>
                <img src="https://www.comparasoftware.co/badges/pitbox.svg?v=compacta" alt="Pitbox — opiniones en ComparaSoftware" width="200" height="60" loading="lazy" style={{ display: 'block' }} />
              </a>
              <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.45)', marginTop: 8 }}>
                Lee opiniones de Pitbox en{' '}
                <a href="https://www.comparasoftware.co/pitbox" target="_blank" rel="noopener" style={{ color: 'rgba(255,255,255,0.7)', textDecoration: 'underline' }}>ComparaSoftware</a>.
              </p>
            </div>
          </div>
          {[
            { title: 'Producto', links: [
              { label: 'Software para talleres', href: '/software-para-talleres' },
              { label: 'Funcionalidades', href: '/funcionalidades' },
              { label: 'Módulos', href: '/funcionalidades#modulos' },
              { label: 'NEXA · IA', href: '/nexa-ia' },
              { label: 'Demo', href: '/demo' },
            ] },
            { title: 'Empresa', links: [
              { label: 'Sectores', href: '/sectores' },
              { label: 'Blog', to: '/blog' },
              { label: 'Contacto', href: '/contacto' },
              { label: 'Iniciar sesión', to: '/login' },
            ] },
          ].map(({ title, links }) => (
            <div key={title} style={{ flex: '0 0 auto' }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'rgba(255,255,255,0.3)', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 14 }}>{title}</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {links.map(({ label, href, to }) => {
                  const linkStyle = { fontSize: 13, color: 'rgba(255,255,255,0.5)', textDecoration: 'none', transition: 'color 0.2s' };
                  const hoverIn  = e => e.currentTarget.style.color = C.white;
                  const hoverOut = e => e.currentTarget.style.color = 'rgba(255,255,255,0.5)';
                  return to ? (
                    <a key={label} href={to} style={linkStyle} onMouseEnter={hoverIn} onMouseLeave={hoverOut}>{label}</a>
                  ) : (
                    <a key={label} href={href} style={linkStyle} onMouseEnter={hoverIn} onMouseLeave={hoverOut}>{label}</a>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
        <div style={{ borderTop: '1px solid rgba(255,255,255,0.07)', paddingTop: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '8px 16px' }}>
            <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.3)' }}>© {new Date().getFullYear()} ESC DataCore. Todos los derechos reservados.</span>
          </div>
          <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.2)' }}>Hecho en Colombia 🇨🇴</span>
        </div>
      </div>
    </footer>
  );
}

/* ─────────────────────────────────────────
   MODAL DE CONTACTO
   Flujo: llena datos → POST /public/demo-request (CRM + correo)
───────────────────────────────────────── */
const MODAL_INPUT_BASE = {
  width: '100%', padding: '11px 14px', borderRadius: 8,
  border: `1.5px solid ${C.gray200}`, fontSize: 14, outline: 'none',
  boxSizing: 'border-box', fontFamily: "'Inter', system-ui, sans-serif",
  color: C.gray900, background: C.white,
  transition: 'border-color 0.2s',
};

function ModalField({ label, required, error, children }) {
  return (
    <div>
      <label style={{ fontSize: 12, fontWeight: 600, color: C.gray700, display: 'block', marginBottom: 5, letterSpacing: '0.01em' }}>
        {label}{required && <span style={{ color: C.accent, marginLeft: 2 }}>*</span>}
      </label>
      {children}
      {error && <p style={{ margin: '4px 0 0', fontSize: 11, color: C.caution }}>{error}</p>}
    </div>
  );
}

function validateNIT(nit) {
  const clean = String(nit).replace(/[^0-9]/g, '');
  if (clean.length < 9) return false;
  const base = clean.slice(0, -1);
  const dv   = parseInt(clean.slice(-1), 10);
  const primes = [3, 7, 13, 17, 19, 23, 29, 37, 41, 43, 47, 53, 59, 67, 71];
  let sum = 0;
  for (let i = 0; i < base.length; i++)
    sum += parseInt(base[base.length - 1 - i], 10) * primes[i];
  const rem = sum % 11;
  return (rem > 1 ? 11 - rem : rem) === dv;
}

/* Formulario de solicitud de demo: lo usan el modal y la página /registro. */
function DemoRequestForm({ interest, pageId }) {
  const [form, setForm] = useState({
    nombre: '', cargo: '', negocio: '', nit: '', email: '', telefono: '', website: '',
  });
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState({});
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [serverError, setServerError] = useState('');
  const startedAt = useRef(0);
  useEffect(() => { startedAt.current = Date.now(); }, []);

  function setField(key) {
    return e => {
      setForm(f => ({ ...f, [key]: e.target.value }));
      setErrors(er => ({ ...er, [key]: '' }));
    };
  }

  function validate() {
    const errs = {};
    if (!form.nombre.trim())  errs.nombre  = 'Requerido';
    if (!form.negocio.trim()) errs.negocio = 'Requerido';
    if (!form.email.trim())   errs.email   = 'Requerido';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email))
                               errs.email   = 'Correo inválido';
    if (form.nit && !validateNIT(form.nit))
                               errs.nit     = 'NIT inválido — verifique el dígito de verificación';
    if (!consent)              errs.consent = 'Necesitamos tu autorización para contactarte';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  }

  const focusAccent = e => { e.target.style.borderColor = C.accent; };
  const blurBase    = e => { e.target.style.borderColor = C.gray200; };

  async function handleSubmit(e) {
    e.preventDefault();
    setServerError('');
    if (!validate() || sending) return;
    setSending(true);
    try {
      const res = await fetch(`${API_URL}/public/demo-request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          consent: true,
          elapsed_ms: Date.now() - startedAt.current,
          // Qué recorrido del demo vio el visitante (vacío si abrió el formulario desde otro botón)
          modulo_interes: interest?.module || '',
          recorrido_visto: interest?.title || '',
          pagina: typeof window !== 'undefined' ? window.location.pathname : '',
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || body.success === false) throw new Error(body.message || 'No pudimos enviar tu solicitud');
      track('generate_lead', { form: 'solicitar_demo', page: pageId, tour: interest?.tourId || undefined });
      setSent(true);
    } catch (err) {
      setServerError(err.message === 'Failed to fetch'
        ? `No pudimos conectarnos. Intenta de nuevo o escríbenos a ${CONTACT_EMAIL}`
        : err.message);
    } finally {
      setSending(false);
    }
  }

  if (sent) {
    return (
      <div role="status" style={{ textAlign: 'center', padding: '12px 0 4px' }}>
        <div style={{ width: 56, height: 56, borderRadius: '50%', margin: '0 auto 16px', background: 'rgba(16,185,129,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Ico d={icons.check} size={26} color={C.signal} strokeWidth={2.4} />
        </div>
        <h3 style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: 20, fontWeight: 700, color: C.gray900, marginBottom: 8 }}>
          ¡Recibimos tu solicitud!
        </h3>
        <p style={{ fontSize: 14, color: C.gray500, lineHeight: 1.65, maxWidth: 380, margin: '0 auto' }}>
          Te escribiremos a <b style={{ color: C.gray700 }}>{form.email}</b> para agendar la demo de Pitbox con los datos de <b style={{ color: C.gray700 }}>{form.negocio}</b>.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Campo trampa para bots: invisible para personas. */}
      <input name="website" value={form.website} onChange={setField('website')} tabIndex={-1} autoComplete="off" aria-hidden="true"
        style={{ position: 'absolute', left: -9999, width: 1, height: 1, opacity: 0 }} />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))', gap: 14 }}>
        <ModalField label="Nombre completo" required error={errors.nombre}>
          <input name="nombre" autoComplete="name" value={form.nombre} onChange={setField('nombre')} placeholder="Carlos Ramírez"
            style={{ ...MODAL_INPUT_BASE, borderColor: errors.nombre ? C.caution : C.gray200 }} onFocus={focusAccent} onBlur={blurBase} />
        </ModalField>
        <ModalField label="Cargo">
          <input name="cargo" autoComplete="organization-title" value={form.cargo} onChange={setField('cargo')} placeholder="Administrador"
            style={MODAL_INPUT_BASE} onFocus={focusAccent} onBlur={blurBase} />
        </ModalField>
      </div>

      <ModalField label="Nombre del negocio" required error={errors.negocio}>
        <input name="negocio" autoComplete="organization" value={form.negocio} onChange={setField('negocio')} placeholder="Taller El Motor S.A.S."
          style={{ ...MODAL_INPUT_BASE, borderColor: errors.negocio ? C.caution : C.gray200 }} onFocus={focusAccent} onBlur={blurBase} />
      </ModalField>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))', gap: 14 }}>
        <ModalField label="NIT" error={errors.nit}>
          <input name="nit" value={form.nit} onChange={setField('nit')} placeholder="900123456-7" maxLength={15}
            style={{ ...MODAL_INPUT_BASE, borderColor: errors.nit ? C.caution : C.gray200 }} onFocus={focusAccent} onBlur={blurBase} />
        </ModalField>
        <ModalField label="Teléfono / WhatsApp">
          <input name="telefono" type="tel" autoComplete="tel" value={form.telefono} onChange={setField('telefono')} placeholder="3001234567"
            style={MODAL_INPUT_BASE} onFocus={focusAccent} onBlur={blurBase} />
        </ModalField>
      </div>

      <ModalField label="Correo" required error={errors.email}>
        <input name="email" type="email" autoComplete="email" value={form.email} onChange={setField('email')} placeholder="correo@tunegocio.com"
          style={{ ...MODAL_INPUT_BASE, borderColor: errors.email ? C.caution : C.gray200 }} onFocus={focusAccent} onBlur={blurBase} />
      </ModalField>

      <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: 12.5, color: C.gray500, lineHeight: 1.5, cursor: 'pointer' }}>
        <input type="checkbox" checked={consent} onChange={(e) => { setConsent(e.target.checked); setErrors(er => ({ ...er, consent: '' })); }}
          style={{ marginTop: 2, width: 16, height: 16, accentColor: C.accent, flexShrink: 0 }} />
        <span>
          Autorizo a ESC DataCore a tratar mis datos para contactarme y mostrarme Pitbox, conforme a la Ley 1581 de 2012.
          {errors.consent && <span style={{ display: 'block', color: C.caution, marginTop: 2 }}>{errors.consent}</span>}
        </span>
      </label>

      {serverError && (
        <p role="alert" style={{ margin: 0, fontSize: 13, color: C.caution, background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.3)', borderRadius: 8, padding: '9px 12px' }}>
          {serverError}
        </p>
      )}

      <button type="submit" disabled={sending}
        style={{
          background: C.accent, color: C.white,
          border: 'none', borderRadius: 10,
          padding: '13px 0', fontSize: 15, fontWeight: 600,
          cursor: sending ? 'wait' : 'pointer', opacity: sending ? 0.75 : 1, width: '100%', marginTop: 4,
          fontFamily: "'Space Grotesk', sans-serif",
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
          boxShadow: '0 4px 16px rgba(207,58,11,0.3)',
          transition: 'transform 0.15s, box-shadow 0.15s',
        }}
        onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-1px)'; e.currentTarget.style.boxShadow = '0 6px 20px rgba(207,58,11,0.4)'; }}
        onMouseLeave={e => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = '0 4px 16px rgba(207,58,11,0.3)'; }}
      >
        {sending ? 'Enviando…' : <>Solicitar demo <Ico d={icons.arrow} size={16} color="#fff" /></>}
      </button>

      <p style={{ textAlign: 'center', fontSize: 12, color: C.gray400, marginTop: 2 }}>
        ¿Ya tienes cuenta?{' '}
        <a href="/login" style={{ color: C.accent, fontWeight: 600, textDecoration: 'none' }}>Iniciar sesión</a>
      </p>
    </form>
  );
}

function OnboardingModal({ onClose, interest, pageId }) {
  return (
    <div
      role="dialog" aria-modal="true" aria-labelledby="pb-modal-title"
      style={{
        position: 'fixed', inset: 0, zIndex: 200,
        background: 'rgba(11,12,16,0.88)', backdropFilter: 'blur(6px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem',
      }}
      onClick={e => e.target === e.currentTarget && onClose()}
    >
      <div style={{
        position: 'relative',
        background: C.white, borderRadius: 20,
        padding: 'clamp(1.5rem,4vw,2.5rem)',
        width: '100%', maxWidth: 500, maxHeight: '92vh', overflowY: 'auto',
        boxShadow: '0 32px 80px rgba(0,0,0,0.4)', animation: 'pbModalIn 0.28s ease',
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Logomark size={30} />
            <span style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: 17, fontWeight: 700, color: C.gray900 }}>
              Pitbox
            </span>
          </div>
          <button onClick={onClose} aria-label="Cerrar" style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4 }}>
            <Ico d={icons.close} size={20} color={C.gray400} />
          </button>
        </div>

        <h3 id="pb-modal-title" style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: 19, fontWeight: 700, color: C.gray900, marginBottom: 4 }}>
          Solicita tu demo
        </h3>
        <p style={{ fontSize: 13, color: C.gray500, marginBottom: 24, lineHeight: 1.6 }}>
          Cuéntanos sobre tu negocio y te contactamos para mostrarte Pitbox en acción.
        </p>
        {interest && (
          <div style={{
            display: 'flex', alignItems: 'center', gap: 8, marginBottom: 20, padding: '9px 12px', borderRadius: 10,
            background: 'rgba(207,58,11,0.07)', border: '1px solid rgba(207,58,11,0.22)',
            fontSize: 12.5, color: C.gray700, lineHeight: 1.45,
          }}>
            <Ico d={icons.check} size={14} color={C.accent} strokeWidth={2.4} />
            <span>Viste el recorrido <b>{interest.title}</b> ({interest.module}). Te lo mostramos con tus datos.</span>
          </div>
        )}

        <DemoRequestForm interest={interest} pageId={pageId} />
      </div>
    </div>
  );
}

/* Página /registro: el mismo formulario, sin modal (enlaces del blog, anuncios). */
function RegistroBody() {
  return (
    <section style={{ background: C.gray50, padding: 'clamp(3rem,6vw,5rem) clamp(1.5rem,5vw,4rem)' }}>
      <div style={{ maxWidth: 1100, margin: '0 auto', display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(300px,1fr))', gap: 'clamp(2rem,5vw,4rem)', alignItems: 'start' }}>
        <div style={{ position: 'relative', background: C.white, border: `1px solid ${C.gray200}`, borderRadius: 20, padding: 'clamp(1.5rem,4vw,2.5rem)', boxShadow: '0 20px 50px rgba(0,0,0,0.06)' }}>
          <h2 style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: 20, fontWeight: 700, color: C.gray900, marginBottom: 6 }}>Tus datos</h2>
          <p style={{ fontSize: 13.5, color: C.gray500, marginBottom: 22, lineHeight: 1.6 }}>Te contactamos para agendar la demo en el horario que te sirva.</p>
          <DemoRequestForm pageId="registro" />
        </div>
        <div>
          <h2 style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: 'clamp(1.3rem,2.6vw,1.6rem)', fontWeight: 700, color: C.gray900, marginBottom: 18 }}>
            Qué vas a ver en la demo
          </h2>
          {[
            ['Tu operación de punta a punta', 'De la orden de trabajo o la venta a la factura electrónica DIAN, el inventario y el asiento contable.'],
            ['Con tus propios datos', 'Te mostramos cómo quedarían tus productos, clientes y sedes en Pitbox.'],
            ['NEXA trabajando', 'Cómo el asistente de IA propone gastos, pagos y asientos para que tú solo apruebes.'],
            ['Activación en menos de 24 horas', 'Sin instalaciones: funciona en la nube, desde el computador o el celular.'],
          ].map(([title, desc]) => (
            <div key={title} style={{ display: 'flex', gap: 12, marginBottom: 18 }}>
              <div style={{ flexShrink: 0, width: 24, height: 24, borderRadius: '50%', background: 'rgba(207,58,11,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginTop: 1 }}>
                <Ico d={icons.check} size={12} color={C.accent} strokeWidth={2.6} />
              </div>
              <div>
                <h3 style={{ fontSize: 15, fontWeight: 700, color: C.gray900, marginBottom: 3 }}>{title}</h3>
                <p style={{ fontSize: 13.5, color: C.gray500, lineHeight: 1.6 }}>{desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ─────────────────────────────────────────
   ESTILOS GLOBALES
───────────────────────────────────────── */
const GLOBAL_CSS = `
  @keyframes pbPulse {
    0%, 100% { opacity: 1; }
    50%       { opacity: 0.4; }
  }
  .pb-explore-card { transition: border-color 0.2s, transform 0.2s, box-shadow 0.2s; }
  .pb-explore-card:hover { border-color: rgba(207,58,11,0.45) !important; transform: translateY(-2px); box-shadow: 0 10px 30px rgba(0,0,0,0.06); }
  @keyframes pbRise {
    from { opacity: 0; transform: translateY(var(--pb-dy, 12px)) scale(var(--pb-s, 1)); }
    to   { opacity: 1; transform: none; }
  }
  @media (prefers-reduced-motion: reduce) {
    [style*="pbRise"] { animation: none !important; }
  }
  @keyframes pbModalIn {
    from { opacity: 0; transform: scale(0.97) translateY(8px); }
    to   { opacity: 1; transform: scale(1) translateY(0); }
  }

  html { scroll-behavior: smooth; }
  * { box-sizing: border-box; }

  ::-webkit-scrollbar { width: 5px; }
  ::-webkit-scrollbar-track { background: transparent; }
  ::-webkit-scrollbar-thumb { background: rgba(207,58,11,0.3); border-radius: 10px; }
`;

/* ─────────────────────────────────────────
   DEMO — su código (~5k líneas de mocks) se descarga solo al acercarse
───────────────────────────────────────── */
function DemoSlot({ onCta }) {
  const [ref, near] = useNearViewport('600px');
  const placeholder = <section id="demo" style={{ minHeight: 560, background: C.inkD }} />;
  return (
    <div ref={ref}>
      {near ? <Suspense fallback={placeholder}><DemoSection onCta={onCta} /></Suspense> : placeholder}
    </div>
  );
}

/* ─────────────────────────────────────────
   PÁGINA PRINCIPAL
───────────────────────────────────────── */
/* ─────────────────────────────────────────
   ENCABEZADO DE PÁGINA INTERIOR — el <h1> de cada página (SEO)
───────────────────────────────────────── */
function PageHeader({ page, onCta }) {
  return (
    <header style={{
      background: `radial-gradient(ellipse 70% 80% at 70% 30%, rgba(207,58,11,0.12) 0%, transparent 70%), linear-gradient(165deg, ${C.inkD} 0%, #121317 60%, #15171D 100%)`,
      padding: 'calc(68px + clamp(2.5rem,6vw,4.5rem)) clamp(1.5rem,5vw,4rem) clamp(2.5rem,6vw,4.5rem)',
      borderBottom: '1px solid rgba(255,255,255,0.06)',
    }}>
      <div style={{ maxWidth: 1240, margin: '0 auto' }}>
        <nav aria-label="Ruta de navegación" style={{ fontSize: 13, color: 'rgba(255,255,255,0.45)', marginBottom: 18, '--pb-dy': '6px', animation: 'pbRise 0.45s both' }}>
          <a href="/" style={{ color: 'rgba(255,255,255,0.6)', textDecoration: 'none' }}>Inicio</a>
          <span aria-hidden="true" style={{ margin: '0 8px' }}>›</span>
          <span aria-current="page">{page.crumb || page.nav}</span>
        </nav>
        <div style={{ display: 'inline-block', background: 'rgba(207,58,11,0.12)', border: '1px solid rgba(207,58,11,0.3)', borderRadius: 100, padding: '6px 14px', marginBottom: 18, '--pb-dy': '8px', animation: 'pbRise 0.5s 0.05s both' }}>
          <span style={{ fontSize: 12, color: C.accentL, fontWeight: 700, letterSpacing: '0.05em' }}>{page.eyebrow}</span>
        </div>
        <h1 style={{
          fontFamily: "'Space Grotesk', sans-serif", fontSize: 'clamp(2rem,4.4vw,3.1rem)', fontWeight: 700,
          color: C.white, letterSpacing: '-0.02em', lineHeight: 1.12, maxWidth: 860, marginBottom: 18,
          '--pb-dy': '14px', animation: 'pbRise 0.55s 0.1s both',
        }}>
          {page.h1}
        </h1>
        <p style={{ color: 'rgba(255,255,255,0.62)', fontSize: 'clamp(1rem,2vw,1.12rem)', lineHeight: 1.7, maxWidth: 680, marginBottom: 28, '--pb-dy': '12px', animation: 'pbRise 0.55s 0.18s both' }}>
          {page.lead}
        </p>
        {page.id !== 'registro' && (
          <button onClick={onCta} style={{
            background: C.accent, color: C.white, border: 'none', borderRadius: 11,
            padding: '13px 28px', fontSize: 15, fontWeight: 600, cursor: 'pointer',
            fontFamily: "'Space Grotesk', sans-serif", display: 'inline-flex', alignItems: 'center', gap: 8,
            boxShadow: '0 8px 30px rgba(207,58,11,0.32)',
          }}>
            Solicitar demo <Ico d={icons.arrow} size={16} color="#fff" />
          </button>
        )}
      </div>
    </header>
  );
}

/* ─────────────────────────────────────────
   INICIO — accesos a cada página (enlazado interno)
───────────────────────────────────────── */
const EXPLORE = [
  { id: 'taller', icon: icons.wrench, text: 'Órdenes de trabajo, técnicos, comisiones, consulta RUNT y seguimiento para tu cliente.' },
  { id: 'funcionalidades', icon: icons.invoice, text: 'Facturación electrónica DIAN, inventario, tesorería, nómina, CRM y contabilidad conectados.' },
  { id: 'nexa', icon: icons.sparkle, text: 'Tu asistente de IA propone gastos, pagos y asientos; tú apruebas cada uno.' },
  { id: 'demo', icon: icons.chart, text: 'Recorridos guiados por módulo para ver Pitbox funcionando sin registrarte.' },
  { id: 'sectores', icon: icons.building, text: 'Talleres, repuestos, distribuidoras, comercio, concesionarios y ensambladoras.' },
];

function ExploreGrid() {
  return (
    <section aria-labelledby="pb-explora" style={{ background: C.gray50, padding: 'clamp(4rem,8vw,6rem) clamp(1.5rem,5vw,4rem)' }}>
      <div style={{ maxWidth: 1240, margin: '0 auto' }}>
        <h2 id="pb-explora" style={{
          fontFamily: "'Space Grotesk', sans-serif", fontSize: 'clamp(1.8rem,4vw,2.4rem)', fontWeight: 700,
          color: C.gray900, letterSpacing: '-0.02em', textAlign: 'center', marginBottom: 12,
        }}>
          Del taller a los estados financieros
        </h2>
        <p style={{ color: C.gray500, fontSize: 'clamp(1rem,2vw,1.1rem)', textAlign: 'center', maxWidth: 600, margin: '0 auto 44px' }}>
          Sin instalaciones complejas ni sistemas sueltos entre sí. Actívalo en menos de 24 horas.
        </p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: 18 }}>
          {EXPLORE.map(({ id, icon, text }) => {
            const p = pageById(id);
            return (
              <a key={id} href={p.path} className="pb-explore-card" style={{
                display: 'flex', flexDirection: 'column', gap: 10, textDecoration: 'none',
                background: C.white, border: `1px solid ${C.gray200}`, borderRadius: 16, padding: '24px 22px',
              }}>
                <div style={{ width: 42, height: 42, borderRadius: 12, background: 'rgba(207,58,11,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Ico d={icon} size={19} color={C.accent} strokeWidth={1.7} />
                </div>
                <h3 style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: 17, fontWeight: 700, color: C.gray900 }}>{p.nav}</h3>
                <p style={{ fontSize: 13.5, color: C.gray500, lineHeight: 1.6, flex: 1 }}>{text}</p>
                <span style={{ fontSize: 13.5, fontWeight: 600, color: C.accent }}>Ver más →</span>
              </a>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ─────────────────────────────────────────
   PÁGINAS — qué secciones lleva cada una (ids de src/landing/pages.js)
───────────────────────────────────────── */
function ContactPageBody({ onCta }) {
  return (
    <section style={{ background: C.inkD, padding: 'clamp(3rem,6vw,5rem) clamp(1.5rem,5vw,4rem) 0' }}>
      <ContactBanner onCta={onCta} />
    </section>
  );
}

/* Recorridos de la demo en texto: el reproductor (DemoSection) se descarga al
   acercarse, así que sin esto el HTML estático de /demo no diría qué muestra.
   Mismo orden y textos que src/pages/landing/demo/tours (title / summary). */
const DEMO_TOURS = [
  { group: 'Lo que vive tu cliente', items: [
    ['Agenda de citas con aviso por WhatsApp', 'Agendas la cita y tu cliente recibe la confirmación y el recordatorio en su WhatsApp, sin llamadas ni olvidos.'],
    ['Cotización aprobada desde el celular', 'Cotizas, tu cliente aprueba desde su celular y tú la conviertes en orden de trabajo, sin llamadas ni papeles.'],
    ['Seguimiento público de la orden', 'Tu cliente sigue su vehículo desde el celular, aprueba repuestos adicionales y se entera cuando está listo, sin llamar al taller.'],
  ] },
  { group: 'Cómo manejas tu negocio', items: [
    ['Registrar un vehículo con el RUNT', 'Un vehículo completo, con SOAT y tecnomecánica, registrado sin digitar nada.'],
    ['Crear una orden de trabajo', 'Una orden de trabajo completa, con técnico y seguimiento para tu cliente, en menos de un minuto.'],
    ['Facturar electrónicamente y enviar', 'De la venta a la factura aceptada por la DIAN y en el WhatsApp de tu cliente, sin salir de Pitbox.'],
    ['Pedidos a proveedor', 'Anota lo que falta durante el día, envía el pedido en PDF con tu logo y, cuando llegue, conviértelo en compra.'],
    ['Importar factura de proveedor', 'Sube el ZIP de la factura electrónica de tu proveedor y Pitbox arma la compra: proveedor, ítems, productos y totales.'],
  ] },
];

function DemoTourList() {
  return (
    <section aria-labelledby="pb-recorridos" style={{ background: C.gray50, padding: 'clamp(3.5rem,7vw,5.5rem) clamp(1.5rem,5vw,4rem)' }}>
      <div style={{ maxWidth: 1240, margin: '0 auto' }}>
        <h2 id="pb-recorridos" style={{
          fontFamily: "'Space Grotesk', sans-serif", fontSize: 'clamp(1.6rem,3.4vw,2.2rem)', fontWeight: 700,
          color: C.gray900, letterSpacing: '-0.02em', marginBottom: 32,
        }}>
          Recorridos de la demo
        </h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(300px,1fr))', gap: 'clamp(1.5rem,4vw,3rem)' }}>
          {DEMO_TOURS.map(({ group, items }) => (
            <div key={group}>
              <h3 style={{ fontSize: 12, fontWeight: 700, color: C.accent, letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 14 }}>{group}</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {items.map(([title, summary]) => (
                  <div key={title} style={{ background: C.white, border: `1px solid ${C.gray200}`, borderRadius: 14, padding: '16px 18px' }}>
                    <h4 style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: 15, fontWeight: 700, color: C.gray900, marginBottom: 6 }}>{title}</h4>
                    <p style={{ fontSize: 13.5, color: C.gray500, lineHeight: 1.6 }}>{summary}</p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

const PAGE_SECTIONS = {
  home: ({ cta }) => (<>
    <Hero onCta={cta} />
    <StatsBar />
    <ExploreGrid />
    <ComplianceStrip />
  </>),
  taller: ({ cta }) => (<>
    <TallerSpotlight onCta={cta} />
    <ComplianceStrip />
  </>),
  funcionalidades: () => (<>
    <ProductSection />
    <ModulesSection />
    <ComplianceStrip />
  </>),
  nexa: ({ cta }) => <NexaBanner onCta={cta} />,
  demo: ({ fromTour }) => (<>
    <DemoSlot onCta={fromTour} />
    <DemoTourList />
  </>),
  sectores: () => (<>
    <Sectors />
    <ComplianceStrip />
  </>),
  contacto: ({ cta }) => <ContactPageBody onCta={cta} />,
  registro: () => <RegistroBody />,
};

export default function LandingPage({ page: pageId = 'home' }) {
  const page = pageById(pageId);
  const [showModal, setShowModal] = useState(false);
  const [interest, setInterest] = useState(null); // recorrido del demo que vio el visitante

  const openModal = () => { track('cta_solicitar_demo', { page: page.id }); setInterest(null); setShowModal(true); };
  const openFromTour = (tour) => { track('cta_solicitar_demo', { page: page.id, tour: tour?.tourId }); setInterest(tour); setShowModal(true); };
  const Sections = PAGE_SECTIONS[page.id] || PAGE_SECTIONS.home;

  return (
    <div style={{ margin: 0, padding: 0, overflowX: 'hidden', fontFamily: "'Inter', sans-serif" }}>
      <style dangerouslySetInnerHTML={{ __html: GLOBAL_CSS }} />
      <Navbar onCta={openModal} pageId={page.id} />
      <main>
        {page.id !== 'home' && <PageHeader page={page} onCta={openModal} />}
        <Sections cta={openModal} fromTour={openFromTour} />
        {!['contacto', 'registro'].includes(page.id) && <FinalCta onCta={openModal} />}
      </main>
      <Footer onCta={openModal} pageId={page.id} />
      {showModal && <OnboardingModal interest={interest} pageId={page.id} onClose={() => setShowModal(false)} />}
    </div>
  );
}