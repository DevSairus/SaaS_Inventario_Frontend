/**
 * Entry del landing (todas sus páginas). NO importa App.jsx: el landing no
 * arrastra el bundle de la SPA (router, stores, módulos). La app vive en app.html.
 *
 * En producción cada página llega pre-renderizada (scripts/prerender-landing.js)
 * con data-page en #root, y aquí solo se hidrata esa misma página. En dev (vite)
 * #root llega vacío y la página se elige por la URL.
 */
import { createRoot, hydrateRoot } from 'react-dom/client';
import './landing.css';
import LandingRoot from './LandingRoot';
import { pageForPath } from './pages';

const container = document.getElementById('root');
const page = container.dataset.page || pageForPath(window.location.pathname).id;

if (container.hasChildNodes()) {
  hydrateRoot(container, <LandingRoot page={page} />);
} else {
  createRoot(container).render(<LandingRoot page={page} />);
}
