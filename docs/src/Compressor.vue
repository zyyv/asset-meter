<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import { formatSize } from '../../src/core/format'
import sample from './art/summit.jpg'

declare const __ART_BYTES__: Record<string, number>
const example = { url: sample, name: 'summit.jpg', bytes: __ART_BYTES__['summit.jpg'] }
const input = ref(example)
const picker = ref<HTMLInputElement>()
const quality = ref(75)
const split = ref(50)
const format = ref('webp')
const result = ref<{ url: string, bytes: number }>()
const error = ref('')
const saved = computed(() => result.value ? Math.round(100 * (1 - result.value.bytes / input.value.bytes)) : 0)

function reset() {
  input.value = example
  quality.value = 75
  split.value = 50
  format.value = 'webp'
}

function upload() {
  const file = picker.value?.files?.[0]
  if (!file || !picker.value) return
  picker.value.value = ''
  input.value = { url: URL.createObjectURL(file), name: file.name, bytes: file.size }
  split.value = 50
}

function clearResult() {
  if (result.value) URL.revokeObjectURL(result.value.url)
  result.value = undefined
}
watch(input, (_, previous) => {
  if (previous.url !== sample) URL.revokeObjectURL(previous.url)
})
onUnmounted(() => {
  if (input.value.url !== sample) URL.revokeObjectURL(input.value.url)
  clearResult()
})

watch([input, format, quality], ([source, type, value], _, cleanup) => {
  let cancelled = false
  error.value = ''
  clearResult()
  const timer = window.setTimeout(async () => {
    try {
      const image = new Image()
      image.src = source.url
      await image.decode()
      if (cancelled) return
      if (image.width * image.height > 40000000) {
        error.value = 'Choose an image under 40 megapixels.'
        return
      }
      const canvas = document.createElement('canvas')
      canvas.width = image.width
      canvas.height = image.height
      const ctx = canvas.getContext('2d')!
      if (type === 'jpeg') {
        ctx.fillStyle = 'white'
        ctx.fillRect(0, 0, canvas.width, canvas.height)
      }
      ctx.drawImage(image, 0, 0)
      canvas.toBlob((blob) => {
        if (cancelled) return
        if (!blob || blob.type !== 'image/' + type) {
          error.value = 'This browser cannot encode that format. Try JPEG.'
          return
        }
        result.value = { url: URL.createObjectURL(blob), bytes: blob.size }
      }, 'image/' + type, value / 100)
    }
    catch {
      if (!cancelled) error.value = 'Unable to open image. Try another JPEG, PNG or WebP.'
    }
  }, 100)
  cleanup(() => {
    cancelled = true
    clearTimeout(timer)
  })
}, { immediate: true })
</script>

<template>
  <section class="joint lab">
    <div class="bar">
      <h2>Compression playground</h2>
      <button @click="reset">↺ Reset</button>
    </div>
    <div class="work">
      <div class="preview">
        <div class="compare" :style="{ '--split': split + '%' }">
          <img v-if="!error" :src="input.url" alt="Original">
          <template v-if="result">
            <img class="after" :src="result.url" alt="Compressed">
            <span class="tag">Original</span><span class="tag right">Compressed</span>
            <div class="handle"><b>‹ ›</b></div>
            <input v-model.number="split" type="range" aria-label="Compare original and compressed">
          </template>
        </div>
        <div class="row">
          <small>{{ input.name }}</small>
          <input ref="picker" hidden type="file" accept="image/jpeg,image/png,image/webp" @change="upload">
          <button @click="picker?.click()">↑ Choose image</button>
        </div>
      </div>
      <div class="controls">
        <div class="row">
          Output format
          <div class="switch">
            <button v-for="kind in ['webp', 'jpeg']" :key="kind" :aria-pressed="format === kind" @click="format = kind">{{ kind === 'webp' ? 'WebP' : 'JPEG' }}</button>
          </div>
        </div>
        <label class="row" for="quality">Quality <code>{{ quality }}%</code></label>
        <input id="quality" v-model.number="quality" type="range" min="1" max="100">
        <div class="stats" aria-live="polite">
          <template v-if="result">
            <div class="row">Original <code>{{ formatSize(input.bytes, 'decimal') }}</code></div>
            <div class="row">Compressed <code>{{ formatSize(result.bytes, 'decimal') }}</code></div>
            <strong>{{ Math.abs(saved) }}% {{ saved >= 0 ? 'smaller' : 'larger' }}</strong>
          </template>
          <template v-else>{{ error || 'Compressing…' }}</template>
        </div>
        <a class="download" :href="result?.url" :download="input.name.replace(/\.[^.]*$/, '') + '.compressed.' + format">Download image ↓</a>
        <p>Uses your browser’s encoder. No uploads.</p>
      </div>
    </div>
  </section>
</template>
