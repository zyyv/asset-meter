import { readdirSync, statSync } from 'node:fs'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

const art = new URL('./src/art/', import.meta.url)
const sizes = Object.fromEntries(readdirSync(art).map(file => [file, statSync(new URL(file, art)).size]))

export default defineConfig({
  base: './',
  plugins: [
    vue(),
  ],
  define: {
    __ART_BYTES__: JSON.stringify(sizes),
  },
})
