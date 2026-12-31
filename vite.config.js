import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { createApi } from './src/server/api.js';

export default defineConfig({
  server: { host: '127.0.0.1' },
  plugins: [
    react(),
    {
      name: 'sseudam-api',
      async configureServer(server) {
        server.middlewares.use(await createApi());
      },
    },
  ],
});
