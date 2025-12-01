
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  base: './', // Crucial for shared hosting where the app might not be at the root
  server: {
    port: 5173,
    host: true
  },
  define: {
    // Safely polyfill process.env to an empty object to prevent crashes in browser if not present.
    // This prevents "ReferenceError: process is not defined"
    'process.env': {}
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  }
});