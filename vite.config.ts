import { fileURLToPath, URL } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  // Mismo puerto que usa la API (PORT en .env). Solo se lee acá para armar el proxy; no llega al navegador.
  const apiPort = loadEnv(mode, process.cwd(), '').PORT || '3001';

  return {
    plugins: [react()],
    build: {
      minify: 'terser',
      terserOptions: {
        module: true,
        compress: { passes: 2 },
        mangle: true,
        format: { comments: false },
      },
      rollupOptions: {
        output: {
          entryFileNames: 'assets/app-[hash].js',
          chunkFileNames: (chunk) =>
            chunk.name === 'AdminPage' ? 'assets/admin-[hash].js' : 'assets/[name]-[hash].js',
          assetFileNames: (asset) =>
            asset.name?.endsWith('.css') ? 'assets/style-[hash][extname]' : 'assets/[name]-[hash][extname]',
        },
      },
    },
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      // En desarrollo, /api se reenvía al servidor Express: así el navegador usa un único origen.
      proxy: {
        '/api': `http://localhost:${apiPort}`,
      },
    },
  };
});
