import { defineConfig } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { resolve } from 'node:path'

// https://vite.dev/config/
// Multi-page: the landing (index.html), the index of the labs, the MCDU, PFD and E6B trainers, the G1000 course, the landing, takeoff and C172 simulators, the 737 overhead page and the chart course are separate entries.
export default defineConfig({
  plugins: [svelte()],
  build: {
    // The PFD's lazy 3D chunk (three.js WebGLRenderer, ~570 kB / ~145 kB gzip) is loaded only on demand.
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        mcdu: resolve(import.meta.dirname, 'labs/mcdu-trainer/index.html'),
        pfd: resolve(import.meta.dirname, 'labs/pfd-trainer/index.html'),
        e6b: resolve(import.meta.dirname, 'labs/e6b-trainer/index.html'),
        g1000: resolve(import.meta.dirname, 'labs/g1000-trainer/index.html'),
        hub: resolve(import.meta.dirname, 'labs/index.html'),
        logbook: resolve(import.meta.dirname, 'labs/logbook/index.html'),
        ldg: resolve(import.meta.dirname, 'labs/landing-trainer/index.html'),
        c172: resolve(import.meta.dirname, 'labs/c172-trainer/index.html'),
        tko: resolve(import.meta.dirname, 'labs/takeoff-trainer/index.html'),
        chart: resolve(import.meta.dirname, 'labs/chart-trainer/index.html'),
        ovh: resolve(import.meta.dirname, 'labs/737-overhead/index.html'),
        ovh320: resolve(import.meta.dirname, 'labs/a320-overhead/index.html'),
        wx: resolve(import.meta.dirname, 'labs/weather-course/index.html'),
      },
    },
  },
})
