/**
 * Entry de servidor — solo se usa en build (vite.landing-ssr.config.js) para
 * generar el HTML de cada página del landing. Ver scripts/prerender-landing.js.
 */
import { renderToString } from 'react-dom/server';
import LandingRoot from './LandingRoot';

export { LANDING_PAGES, LANDING_ALIASES, SITE_URL, OG_IMAGE, htmlFileFor } from './pages';

export function render(pageId) {
  return renderToString(<LandingRoot page={pageId} />);
}
