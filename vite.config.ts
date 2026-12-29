import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: true,
    allowedHosts: true,
  },
  optimizeDeps: {
    exclude: ['@dimforge/rapier3d-compat'],
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/@dimforge/rapier3d')) return 'vendor-rapier';
          if (id.includes('node_modules/@react-three/') || id.includes('node_modules/postprocessing') || id.includes('node_modules/ecctrl')) {
            return 'vendor-r3f';
          }
          if (id.includes('node_modules/three')) return 'vendor-three';
          if (id.includes('node_modules/react') || id.includes('node_modules/zustand') || id.includes('node_modules/socket.io-client')) {
            return 'vendor-react';
          }
        },
      },
    },
  },
});
