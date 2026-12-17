import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const PROXY = process.env.PROXY_PORT || '5100';

export default defineConfig({
  plugins: [react()],
  server: {
    open: true,
    port: 2100,
    host: '0.0.0.0',
    proxy: {
      '/api': `http://localhost:${PROXY}`,
    },
  },
});
