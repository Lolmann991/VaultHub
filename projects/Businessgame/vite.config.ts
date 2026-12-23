/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// GitHub Pages: https://lolmann991.github.io/bussinessgame/ (empfohlen: Pages-Ordner /docs)
// Pages-Einstellung: "Deploy from a branch" → main → /docs
export default defineConfig({
  // Relative Pfade: funktioniert unter /bussinessgame/ (Pages-Ordner /docs) und /bussinessgame/docs/ (Ordner root)
  base: './',
  plugins: [react(), tailwindcss()],
  build: {
    outDir: 'docs',
    emptyOutDir: true,
  },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
})
