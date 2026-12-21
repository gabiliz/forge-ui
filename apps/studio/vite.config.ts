import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    // One origin for the Studio and the API, as in production, so cookies need no exceptions.
    proxy: { '/api': 'http://127.0.0.1:4000' },
  },
});
