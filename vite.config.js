import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Keep this base path for the existing GitHub Pages repository.
export default defineConfig({
  plugins: [react()],
  base: '/sreyleak/',
})
