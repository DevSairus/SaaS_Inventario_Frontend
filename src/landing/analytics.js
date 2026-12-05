/**
 * Eventos de analítica del landing.
 *
 * Google Analytics (GA4) se activa SIN tocar código: basta definir
 * VITE_GA_MEASUREMENT_ID (ej. G-XXXXXXX) en las variables de entorno de Vercel
 * y volver a desplegar. scripts/prerender-landing.js inserta entonces el
 * gtag.js en cada página y abre la CSP para Google. Sin esa variable no se
 * carga nada y track() no hace nada.
 *
 * Cada página del landing es un HTML propio, así que GA4 registra la vista de
 * página solo; aquí van únicamente los eventos de conversión.
 */
export function track(event, params = {}) {
  try {
    if (typeof window !== 'undefined' && typeof window.gtag === 'function') {
      window.gtag('event', event, params);
    }
  } catch { /* la analítica nunca rompe la página */ }
}
