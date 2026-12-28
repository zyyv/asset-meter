import { defineConfig } from 'cf/config'

export default defineConfig({
  worker: {
    name: 'meter',
    compatibilityDate: '2026-12-01',
    domains: ['meter.zyyv.dev'],
    workersDev: false,
  },
})
