import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `npm run build`           → dist/ (sitio estático para servidor web o GitHub Pages)
// `npm run build:portable`  → dist-portable/index.html (un único archivo que se abre con doble clic)
export default defineConfig(({ mode }) => ({
  base: './',
  server: { port: 5173, open: true },
  build: mode === 'portable'
    ? { outDir: 'dist-portable', assetsInlineLimit: 100000000, cssCodeSplit: false, chunkSizeWarningLimit: 6000 }
    : { outDir: 'dist', chunkSizeWarningLimit: 2500 },
  plugins: mode === 'portable' ? [viteSingleFile()] : [],
}));
