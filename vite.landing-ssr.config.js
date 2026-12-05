// Build SSR del landing (solo para pre-renderizar). Sin PWA ni chunks manuales.
// Lo invoca el script "build" de package.json; genera dist-ssr/entry-server.js.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': path.resolve(__dirname, './src') } },
  ssr: { noExternal: ['react-hot-toast'] },
  build: {
    ssr: 'src/landing/entry-server.jsx',
    outDir: 'dist-ssr',
    emptyOutDir: true,
    sourcemap: false,
  },
});
