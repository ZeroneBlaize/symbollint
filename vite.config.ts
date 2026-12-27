import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => ({
  base: mode === 'development' ? '/' : '/symbollint/',
  plugins: [react()],
  build: {
    target: 'es2022',
    sourcemap: false,
  },
}));
