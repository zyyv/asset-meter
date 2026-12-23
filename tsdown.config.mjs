import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'tsdown'

const require = createRequire(import.meta.url)
const bundledDependencies = [/^(?!vscode(?:\/|$)).+/]

export default defineConfig([
  {
    entry: {
      'extension': 'src/extension.ts',
      'native-patch': 'src/nativePatch.ts',
    },
    outDir: 'dist',
    format: 'cjs',
    outExtensions: () => ({ js: '.js' }),
    target: 'node20',
    sourcemap: true,
    deps: {
      neverBundle: ['vscode'],
      alwaysBundle: bundledDependencies,
    },
    copy: [
      { from: 'src/settings.css', to: 'dist' },
      ...['codicon.css', 'codicon.ttf'].map(file => ({
        from: require.resolve(`@vscode/codicons/dist/${file}`),
        to: 'dist',
      })),
      ...['LICENSE', 'LICENSE-CODE'].map(file => ({
        from: require.resolve(`@vscode/codicons/${file}`),
        to: 'dist/licenses',
        rename: `${file}-codicons`,
      })),
      {
        from: require.resolve('picomatch/LICENSE'),
        to: 'dist/licenses',
        rename: 'LICENSE-picomatch',
      },
      {
        from: fileURLToPath(new URL('../../LICENSE', import.meta.resolve('image-size'))),
        to: 'dist/licenses',
        rename: 'LICENSE-image-size',
      },
      {
        from: require.resolve('exifr/LICENSE'),
        to: 'dist/licenses',
        rename: 'LICENSE-exifr',
      },
    ],
  },
  {
    entry: { 'metadata-worker': 'src/metadata/worker.ts' },
    outDir: 'dist',
    format: 'esm',
    outExtensions: () => ({ js: '.mjs' }),
    target: 'node20',
    sourcemap: true,
    deps: { alwaysBundle: bundledDependencies },
  },
  {
    entry: { 'compression-worker': 'src/compression/worker.ts' },
    outDir: 'dist',
    format: 'esm',
    outExtensions: () => ({ js: '.mjs' }),
    target: 'node20',
    sourcemap: true,
    deps: { alwaysBundle: bundledDependencies },
    copy: [
      {
        from: [
          '@jsquash/jpeg/codec/dec/mozjpeg_dec.wasm',
          '@jsquash/jpeg/codec/enc/mozjpeg_enc.wasm',
          '@jsquash/png/codec/pkg/squoosh_png_bg.wasm',
          '@jsquash/webp/codec/dec/webp_dec.wasm',
          '@jsquash/webp/codec/enc/webp_enc.wasm',
          '@jsquash/oxipng/codec/pkg/squoosh_oxipng_bg.wasm',
        ].map(file => require.resolve(file)),
        to: 'dist/codecs',
      },
      ...['jpeg', 'png', 'webp', 'oxipng'].flatMap(codec => [
        {
          from: require.resolve(`@jsquash/${codec}/LICENSE`),
          to: 'dist/codecs',
          rename: `LICENSE-${codec}`,
        },
        {
          from: require.resolve(`@jsquash/${codec}/codec/LICENSE.codec.md`),
          to: 'dist/codecs',
          rename: `LICENSE-${codec}-codec.md`,
        },
      ]),
    ],
  },
  ...[
    { 'compression-preview': 'src/compression/webview.js' },
    { gallery: 'src/metadata/webview.js' },
    { settings: 'src/settingsWebview.js' },
  ].map(entry => ({
    entry,
    outDir: 'dist',
    format: 'iife',
    outputOptions: { entryFileNames: '[name].js' },
    platform: 'browser',
    deps: { alwaysBundle: bundledDependencies },
    target: 'es2022',
    sourcemap: true,
  })),
])
