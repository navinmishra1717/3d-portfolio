import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// allow host to be set via environment variable, e.g. HOST=
const allowedHosts = ['stoic-tipoff-igloo.ngrok-free.dev', 'localhost'];

export default defineConfig({
  plugins: [react()],
  server: {
    allowedHosts,
  },
  // `npm run build && npm run preview` serves the bundled, minified site:
  // much faster than the dev server when shared through a tunnel.
  preview: {
    allowedHosts,
  },
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
          r3f: ['@react-three/fiber', '@react-three/drei', '@react-three/postprocessing', 'postprocessing'],
          vendor: ['react', 'react-dom', 'zustand', 'gsap'],
        },
      },
    },
  },
});
