import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { ytmApiPlugin } from './server/ytmPlugin';

export default defineConfig({
  plugins: [react(), ytmApiPlugin()],
  resolve: {
    dedupe: ['react', 'react-dom'],
  },
  optimizeDeps: {
    include: ['react', 'react-dom', 'framer-motion', 'lucide-react', 'three'],
  },
  assetsInclude: ['**/*.m4a', '**/*.mp3', '**/*.ogg'],
});
