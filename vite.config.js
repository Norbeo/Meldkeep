import { defineConfig } from 'vite';
// base './' : indispensable pour que l'app Capacitor trouve ses fichiers en local
export default defineConfig({ base: './', build: { outDir: 'dist', emptyOutDir: true } });
