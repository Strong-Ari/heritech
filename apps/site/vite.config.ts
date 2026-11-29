import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

// '@' points to the tablet app's source: the web apps reuse its domain code
// (LEA codes, business rules, UTM conversion, demo data) so all bricks share one truth.
export default defineConfig({
  plugins: [react()],
  // Les sources partagées viennent de apps/terrain, dont le tsconfig dépend d'expo (non installé au build web).
  esbuild: { tsconfigRaw: '{}' },
  server: { port: 5174 },
  // La visite à pied (public/terrain) charge three.js elle-même : Vite ne doit pas analyser ses imports.
  optimizeDeps: { entries: ['index.html'] },
  preview: { port: 4174 },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '../terrain/src'),
      '~': path.resolve(__dirname, 'src'),
      proj4: path.resolve(__dirname, 'node_modules/proj4'),
    },
  },
});
