import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // En GitHub Pages la app vive en https://<usuario>.github.io/la-vaca/
  base: process.env.BASE_PATH ?? '/',
  server: {
    // El frontend lee las direcciones desplegadas de ../deployments/testnet.json
    fs: { allow: ['..'] },
  },
})
