import { defineConfig } from 'vite';
export default defineConfig({
  root: '.',
  server: {
    host: '0.0.0.0',
    port: 5173,
    proxy: { '/socket.io': { target: 'http://127.0.0.1:3000', ws: true } },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/three/')) return 'three';
          if (id.includes('/node_modules/')) return 'vendor';
        },
      },
    },
  },
});
