import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Backend URL for the dev proxy. Requests to /api go to the Node API so the
// session cookie stays same-origin (no CORS needed in development).
const API_URL = process.env.VITE_API_PROXY ?? 'http://localhost:4310';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    open: true,
    proxy: { '/api': { target: API_URL, changeOrigin: false } },
  },
  preview: {
    proxy: { '/api': { target: API_URL, changeOrigin: false } },
  },
});
