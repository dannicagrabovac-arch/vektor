import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Panel za admina, firme/fakultete i mentore. Build ide u server/public/admin (server ga služi na /admin, /firma, /fakultet i /mentor).
export default defineConfig(({ command }) => ({
  // fajlovi se u produkciji služe pod /admin/assets, a stranice su na /admin, /firma, /fakultet, /mentor
  base: command === 'build' ? '/admin/' : '/',
  plugins: [react()],
  resolve: {
    alias: { '@shared': path.resolve(import.meta.dirname, '../shared') },
    dedupe: ['react', 'react-dom', 'react-router-dom'],
  },
  server: {
    port: 5174,
    fs: { allow: ['..'] },
    proxy: { '/api': 'http://localhost:3000', '/uploads': 'http://localhost:3000' },
  },
  build: { outDir: '../server/public/admin', emptyOutDir: true },
}));
