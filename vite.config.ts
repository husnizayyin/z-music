import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { ytmApiPlugin } from './server/ytmPlugin';

const CMS_TARGET = process.env.VITE_CMS_URL || 'http://localhost:3001';

export default defineConfig({
  plugins: [react(), ytmApiPlugin()],
  server: {
    port: 5173,
    proxy: {
      '/api/zmusic': {
        target: CMS_TARGET,
        changeOrigin: true,
      },
      '/admin': {
        target: CMS_TARGET,
        changeOrigin: true,
      },
      '/_next': {
        target: CMS_TARGET,
        changeOrigin: true,
      },
    },
  },
  resolve: {
    dedupe: ['react', 'react-dom'],
  },
  optimizeDeps: {
    include: ['react', 'react-dom', 'framer-motion', 'lucide-react', 'three'],
  },
  assetsInclude: ['**/*.m4a', '**/*.mp3', '**/*.ogg'],
});
