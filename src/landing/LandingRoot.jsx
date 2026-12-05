/**
 * Árbol del landing. Lo usan tanto el entry del cliente (main.jsx, hidrata)
 * como el de servidor (entry-server.jsx, pre-render en build): deben renderizar
 * exactamente lo mismo — misma `page` — o la hidratación falla.
 */
import { Toaster } from 'react-hot-toast';
import LandingPage from '../pages/LandingPage';

export default function LandingRoot({ page }) {
  return (
    <>
      <LandingPage page={page} />
      <Toaster
        position="top-center"
        toastOptions={{
          duration: 3000,
          style: { background: '#363636', color: '#fff' },
        }}
      />
    </>
  );
}
