<script setup lang="ts">
import { ref } from 'vue'
import whale from '../../images/mark.svg'
import { name, publisher, version } from '../../package.json'
import { formatSize } from '../../src/core/format'
import Compressor from './Compressor.vue'

declare const __ART_BYTES__: Record<string, number>
const sizes = __ART_BYTES__
const images = import.meta.glob('./art/*.jpg', { eager: true, import: 'default' }) as Record<string, string>
const columns = [['bloom', 'tide', 'arch'], ['orbit', 'dawn', 'fold'], ['drift', 'halo', 'pulse']]
const command = `code --install-extension ${publisher}.${name}`
const feedback = ref('')
const paused = ref(false)
const snippet = ref<HTMLElement>()
let timer: number
async function copy() {
  clearTimeout(timer)
  try {
    await navigator.clipboard.writeText(command)
    feedback.value = 'Copied!'
  }
  catch {
    if (snippet.value) window.getSelection()?.selectAllChildren(snippet.value)
    feedback.value = 'Select and copy the command'
  }
  timer = window.setTimeout(() => feedback.value = '', 2200)
}
</script>

<template>
  <header id="top">
    <a class="brand" href="#top"><img :src="whale" alt="">Asset Meter</a>
    <small>v{{ version }}</small>
    <a class="github" href="https://github.com/zyyv/asset-meter" aria-label="Asset Meter on GitHub">
      <svg viewBox="0 0 16 16" width="25" fill="currentColor"><path d="M8 0a8 8 0 0 0-2.53 15.59c.4.07.55-.17.55-.38v-1.49c-2.23.49-2.7-1.07-2.7-1.07-.36-.93-.89-1.18-.89-1.18-.73-.5.05-.49.05-.49.81.06 1.24.83 1.24.83.71 1.23 1.87.87 2.33.67.07-.52.28-.87.51-1.07-1.78-.2-3.65-.89-3.65-3.96 0-.88.31-1.59.83-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82A7.6 7.6 0 0 1 8 3.73c.68 0 1.36.09 2 .27 1.53-1.03 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.52.56.83 1.27.83 2.15 0 3.08-1.87 3.75-3.66 3.95.29.25.55.74.55 1.49v2.32c0 .21.14.46.55.38A8 8 0 0 0 8 0Z"/></svg>
    </a>
  </header>
  <main>
    <section class="hero joint">
      <div class="intro">
        <h1>Find big files.<em>Travel light.</em></h1>
        <p>See file sizes and folder totals in VS Code Explorer. Preview and compress images without leaving your editor.</p>
        <button class="command" aria-label="Copy VS Code install command" @click="copy">
          <span>$</span><code ref="snippet">{{ command }}</code>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 5V4Q16 3 14 3H5Q3 3 3 5V14Q3 16 5 16"/></svg>
        </button>
        <output>{{ feedback }}</output>
      </div>
      <button class="gallery" aria-label="Pause artwork animation" :aria-pressed="paused" :class="{ paused }" @click="paused = !paused">
        <div v-for="column in columns" :key="column[0]" class="track" aria-hidden="true">
          <div v-for="n in 2" :key="n">
            <figure v-for="file in column" :key="file">
              <img :src="images['./art/' + file + '.jpg']" alt="">
              <figcaption>{{ file }}.jpg <span>{{ formatSize(sizes[file + '.jpg'], 'decimal', 0) }}</span></figcaption>
            </figure>
          </div>
        </div>
      </button>
    </section>
    <div class="joint hatch"></div>
    <Compressor />
  </main>
  <footer class="joint">
    <a href="#top" class="brand"><img :src="whale" alt="">Asset Meter</a>
    <span>Made by <a href="https://github.com/zyyv">Chris</a></span>
  </footer>
</template>
