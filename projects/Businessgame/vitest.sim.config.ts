/// <reference types="vitest/config" />
import { defineConfig } from 'vite'

// Balancing-Simulation (npm run sim): nicht Teil der normalen Tests, weil sie lange läuft
export default defineConfig({
  test: {
    include: ['src/sim/**/*.sim.ts'],
    environment: 'node',
  },
})
