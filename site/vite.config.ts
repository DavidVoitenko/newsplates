import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  esbuild: {
    jsx: 'automatic',
  },
  server: {
    fs: {
      allow: ['..'],
    },
  },
  build: {
    outDir: '../site-dist',
    emptyOutDir: true,
  },
});
