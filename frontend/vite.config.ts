import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // El frontend lee las direcciones desplegadas de ../deployments/testnet.json
    fs: { allow: ['..'] },
  },
})
