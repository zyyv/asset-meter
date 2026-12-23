/* global acquireVsCodeApi, document, window, ResizeObserver */
import { parse } from 'exifr/dist/lite.esm.mjs'
import { setLanguage, t } from '../i18n'
import { normalizeMetadata } from './normalize'
import { galleryMetadata } from './presentation/gallery'

setLanguage(document.documentElement.lang)

const api = acquireVsCodeApi()
const byId = id => document.getElementById(id)
const stage = byId('stage')
let photo = byId('photo')
const strip = document.querySelector('nav')
let items = []
let index = -1
let fields = []
let tags = []
const levels = [
  10,
  15,
  20,
  25,
  33,
  50,
  67,
  75,
  90,
  100,
  125,
  150,
  175,
  200,
  250,
  300,
  400,
  500,
  600,
  800,
]
const minus = byId('minus')
const plus = byId('plus')
const actual = byId('actual')
const fitButton = byId('fit')
let scale = 1
let drag

function renderZoom() {
  const unavailable = photo.hidden || !photo.naturalWidth || !photo.naturalHeight
  const fit = !stage.classList.contains('zoomed')
  if (fit && !unavailable) {
    scale = photo.getBoundingClientRect().width / photo.naturalWidth
  }
  const percent = scale * 100
  actual.textContent = unavailable
    ? '—'
    : percent < 0.1
      ? '<0.1%'
      : `${Number(percent.toFixed(1))}%`
  actual.disabled = fitButton.disabled = unavailable
  minus.disabled = unavailable || scale <= levels[0] / 100
  plus.disabled = unavailable || scale >= levels.at(-1) / 100
  fitButton.setAttribute('aria-pressed', String(fit && !unavailable))
}

function zoom(value, pointer) {
  if (photo.hidden) { return }
  if (value === undefined) {
    stage.classList.remove('zoomed')
    photo.style.zoom = ''
  }
  else {
    // Keep the same point of the image under the pointer or toolbar zoom center.
    const viewport = stage.getBoundingClientRect()
    const before = photo.getBoundingClientRect()
    const x = pointer?.clientX ?? viewport.left + viewport.width / 2
    const y = pointer?.clientY ?? viewport.top + viewport.height / 2
    stage.classList.add('zoomed')
    scale = value
    photo.style.zoom = String(value)
    const after = photo.getBoundingClientRect()
    stage.scrollBy(
      after.left + (x - before.left) * after.width / before.width - x,
      after.top + (y - before.top) * after.height / before.height - y,
    )
  }
  renderZoom()
}

function stepZoom(increase) {
  const next = increase
    ? levels.find(level => level / 100 > scale)
    : levels.findLast(level => level / 100 < scale)
  if (next !== undefined) { zoom(next / 100) }
}

minus.onclick = () => stepZoom(false)
plus.onclick = () => stepZoom(true)
fitButton.onclick = () => zoom()
actual.onclick = () => zoom(1)
stage.ondblclick = () => zoom(stage.classList.contains('zoomed')
  ? undefined
  : 1)
stage.addEventListener('wheel', (event) => {
  event.preventDefault()
  if (photo.hidden || !event.deltaY) { return }
  const unit = [1, 16, stage.clientHeight][event.deltaMode] ?? 1
  const delta = event.deltaY * unit * (event.ctrlKey ? 0.01 : 0.002)
  // Large photos can start below 10%. Allow a gradual transition out of fit.
  const minimum = Math.min(levels[0] / 100, scale)
  const next = Math.max(minimum, Math.min(levels.at(-1) / 100, scale * Math.exp(-delta)))
  if (next === scale) { return }
  zoom(next, event)
}, { passive: false })

stage.onpointerdown = (event) => {
  if (photo.hidden || event.button !== 0 || !stage.classList.contains('zoomed')) { return }
  stage.setPointerCapture(event.pointerId)
  drag = { x: event.clientX + stage.scrollLeft, y: event.clientY + stage.scrollTop }
}
stage.onpointermove = (event) => {
  if (drag) { stage.scrollTo(drag.x - event.clientX, drag.y - event.clientY) }
}
stage.onlostpointercapture = () => { drag = undefined }
// CSS handles fitting. Only the toolbar needs a resize notification.
new ResizeObserver(renderZoom).observe(stage)
byId('info').onclick = () => {
  const details = byId('details')
  details.hidden = !details.hidden
  byId('info').setAttribute('aria-pressed', String(!details.hidden))
}
const copy = byId('copy')
copy.onclick = () => api.postMessage({ type: 'copyPath', index })
function resetCopy() {
  copy.firstChild.className = 'codicon codicon-copy'
  copy.title = t('Copy absolute path')
}
let copyTimer

function renderSection(id, rows) {
  const section = byId(id)
  section.hidden = !rows.length
  section.querySelector('dl').replaceChildren(...rows.flatMap(({ label, value, icon, title }) => {
    const term = document.createElement('dt')
    const glyph = document.createElement('span')
    glyph.className = `codicon codicon-${icon || 'tag'}`
    glyph.setAttribute('aria-hidden', 'true')
    term.append(glyph, t(label))
    const description = document.createElement('dd')
    description.textContent = value
    if (title) { description.title = title }
    return [term, description]
  }))
}

function gcd(a, b) {
  return b
    ? gcd(b, a % b)
    : a
}

function basic() {
  const rows = [
    {
      label: 'Format',
      value: items[index].name.split('.').pop().toUpperCase(),
      icon: 'file-binary',
    },
  ]
  const width = photo.naturalWidth
  const height = photo.naturalHeight
  const dimensions = tags.find(field => field.key === 'Dimensions')
  if (!photo.hidden && width && height) {
    const divisor = gcd(width, height)
    rows.push({ label: 'Dimensions', value: `${width} × ${height} px`, icon: 'symbol-ruler' })
    rows.push({ label: 'Aspect ratio', value: `${width / divisor}:${height / divisor}`, icon: 'layout-centered' })
    if (width * height >= 1e6) {
      rows.push({ label: 'Resolution', value: `${(width * height / 1e6).toFixed(1)} MP`, icon: 'device-desktop' })
    }
  }
  else if (dimensions) { rows.push(dimensions) }
  for (const field of fields) {
    rows.push({
      ...field,
      icon: 'database',
    })
  }
  renderSection('basic', rows)
}

const retry = byId('retryMetadata')
retry.onclick = () => {
  retry.disabled = true
  byId('exifStatus').textContent = t('Reading metadata…')
  requestDetails('retryMetadata', index)
}

function renderTags(data) {
  const camera = []
  const other = []
  const location = []
  for (const field of tags) {
    if (field.key === 'Dimensions') { continue }
    if (['Latitude', 'Longitude', 'Altitude'].includes(field.key) || field.key.startsWith('GPS')) { location.push(field) }
    else if (field.section === 'equipment' || field.section === 'exposure' || ['Captured', 'Flash', 'WhiteBalance'].includes(field.key)) { camera.push(field) }
    else { other.push(field) }
  }
  renderSection('camera', camera)
  renderSection('location', location)
  renderSection('tags', other)
  const status = byId('exifStatus')
  status.hidden = data?.status === 'unsupported' || camera.length > 0
  retry.hidden = data?.status !== 'error'
  retry.disabled = false
  if (!data) { status.textContent = t('Reading metadata…') }
  else if (data.status === 'error') {
    status.textContent = data.error
      ? `${t('Could not read image metadata.')} ${data.error}`
      : t('Could not read image metadata.')
  }
  else if (data?.hasExif) { status.textContent = t('No camera settings in EXIF.') }
  else { status.textContent = t('No EXIF camera data found.') }
  byId('camera').querySelector('summary').lastChild.textContent = data?.hasExif
    ? t('EXIF · Camera & exposure')
    : t('Camera & exposure')
}

// Keep the displayed frame and its details together while the next file decodes.
let requested = -1
let pendingImage
let pendingDetails

// The extension host may be waiting on a worker or a folder scan. For a
// local JPEG, independently read only the leading EXIF segment via VS Code.
let fallbackTimer
let fallbackRead
let requestId = 0
let detailsReady = false
let fallbackDetails
let receivedReply = false
let pendingSize

function cancelFallback() {
  window.clearTimeout(fallbackTimer)
  fallbackRead?.abort()
  fallbackRead = undefined
}

async function readHeader(id) {
  const item = items[requested]
  if (!item.localJpeg || fallbackRead || detailsReady) { return }
  fallbackRead = new window.AbortController()
  try {
    const response = await window.fetch(item.src, {
      headers: { Range: 'bytes=0-131071' },
      signal: fallbackRead.signal,
    })
    if (!response.ok || !response.body) { return }
    const reader = response.body.getReader()
    const bytes = new Uint8Array(128 * 1024)
    let length = 0
    try {
      while (length < bytes.length) {
        const { done, value } = await reader.read()
        if (done) { break }
        const chunk = value.subarray(0, bytes.length - length)
        bytes.set(chunk, length)
        length += chunk.length
      }
    }
    finally { void reader.cancel() }
    const result = await parse(bytes.subarray(0, length), { mergeOutput: false, makerNote: false })
    if (id !== requestId || detailsReady) { return }
    const normalized = normalizeMetadata(result)
    if (normalized.status !== 'ready') { return }
    fallbackDetails = galleryMetadata(normalized)
    deliver(fallbackDetails)
  }
  catch { /* The full parser can still succeed or provide a diagnostic. */ }
}

function deliver(data) {
  if (pendingImage) { pendingDetails = data }
  else { showDetails(data) }
}

function requestDetails(type, next) {
  cancelFallback()
  const id = ++requestId
  detailsReady = false
  receivedReply = false
  fallbackDetails = undefined
  pendingDetails = undefined
  if (type === 'select') { pendingSize = undefined }
  api.postMessage({ type, index: next })
  fallbackTimer = window.setTimeout(() => {
    void readHeader(id)
    fallbackTimer = window.setTimeout(() => {
      if (!receivedReply && !fallbackDetails) {
        deliver({
          status: 'error',
          error: t('The metadata request timed out.'),
        })
      }
    }, 5000)
  }, 300)
}

function showDetails(data) {
  fields = pendingSize
    ? [
        { label: 'Size', value: pendingSize },
      ]
    : []
  tags = data?.tags ?? []
  basic()
  renderTags(data)
  byId('notice').hidden = !data?.truncated
}

const compress = byId('compress')
let compressing = false
function updateCompression() {
  const supported = items[index]?.compressible
  compress.disabled = compressing || !supported || index !== requested
  compress.title = compressing
    ? t('Compressing…')
    : supported
      ? compress.getAttribute('aria-label')
      : t('Compression supports JPEG, PNG and WebP')
  compress.querySelector('svg').toggleAttribute('hidden', compressing)
  compress.querySelector('span').hidden = !compressing
}
compress.onclick = () => {
  compressing = true
  updateCompression()
  api.postMessage({ type: 'compress', index })
}

async function select(target, refresh = false) {
  if (!items.length) { return }
  const next = (target + items.length) % items.length
  if (!refresh && next === requested && (pendingImage || !photo.hidden)) { return }
  requested = next
  updateCompression()
  const item = items[next]
  if (!refresh) { requestDetails('select', next) }

  const image = photo.cloneNode(false)
  pendingImage = image
  image.classList.toggle('transparent', !/\.jpe?g$/i.test(item.name))
  image.src = item.src
  try {
    await image.decode()
    image.hidden = false
  }
  catch {
    image.hidden = true
  }
  if (image !== pendingImage) { return }
  pendingImage = undefined
  photo.replaceWith(image)
  photo = image
  // Give SVGs without intrinsic dimensions a stable base width.
  photo.width = photo.naturalWidth
  byId('status').textContent = image.hidden
    ? t('Unable to display this image. The file may be unavailable or unsupported.')
    : ''

  const changed = index !== next
  if (changed) {
    strip.children[index]?.removeAttribute('aria-current')
    index = next
    updateCompression()
    const thumb = strip.children[index]
    thumb.setAttribute('aria-current', 'true')
    thumb.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    if (strip.contains(document.activeElement)) { thumb.focus() }
    resetCopy()
    byId('name').textContent = item.name
    byId('name').title = item.name
    byId('path').firstChild.textContent = item.folder
    byId('path').title = item.path
    byId('details').scrollTop = 0
    byId('count').textContent = `${index + 1} / ${items.length}`
    drag = undefined
    stage.classList.remove('zoomed')
    photo.style.zoom = ''
  }
  renderZoom()
  if (changed || pendingDetails) { showDetails(pendingDetails) }
  else { basic() }
  pendingDetails = undefined
}

byId('prev').onclick = () => select(requested - 1)
byId('next').onclick = () => select(requested + 1)
window.addEventListener('keydown', (event) => {
  if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) { return }
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault()
    select(requested + (event.key === 'ArrowLeft'
      ? -1
      : 1))
  }
})

// Never keep full-size HDR photos or animated images in the filmstrip.
// Rasterize a small, static center crop once when the thumbnail is visible.
const thumbnailObserver = new window.IntersectionObserver((entries) => {
  for (const entry of entries) {
    if (!entry.isIntersecting) { continue }
    thumbnailObserver.unobserve(entry.target)
    drawThumbnail(entry.target)
  }
}, { root: strip, rootMargin: '0px 120px' })

async function drawThumbnail(button) {
  const item = items[Number(button.dataset.index)]
  const src = item.src
  const image = document.createElement('img')
  image.src = src
  try {
    await image.decode()
    if (!button.isConnected || src !== item.src) { return }
    const canvas = document.createElement('canvas')
    const edge = Math.min(144, Math.ceil(48 * window.devicePixelRatio))
    canvas.width = canvas.height = edge
    const width = image.naturalWidth
    const height = image.naturalHeight
    const size = Math.min(width, height)
    const context = canvas.getContext('2d')
    context.drawImage(image, (width - size) / 2, (height - size) / 2, size, size, 0, 0, edge, edge)
    button.replaceChildren(canvas)
  }
  catch {
    if (src !== item.src) { return }
    const fallback = document.createElement('span')
    fallback.className = 'codicon codicon-file-media'
    button.replaceChildren(fallback)
  }
}

function thumbnail(item, i) {
  const button = document.createElement('button')
  button.title = item.name
  button.dataset.index = String(i)
  button.setAttribute('aria-label', item.name)
  thumbnailObserver.observe(button)
  button.onclick = () => select(i)
  return button
}

window.addEventListener('message', ({ data }) => {
  if (data.type === 'init') {
    items = data.items
    strip.replaceChildren(...items.map(thumbnail))
    byId('prev').disabled = byId('next').disabled = items.length < 2
    select(data.current)
  }
  else if (data.type === 'compressionDone') {
    compressing = false
    updateCompression()
    if (!data.item) { return }
    if (data.existing === undefined) {
      items.push(data.item)
      strip.append(thumbnail(data.item, items.length - 1))
      byId('prev').disabled = byId('next').disabled = false
      byId('count').textContent = `${index + 1} / ${items.length}`
    }
    select(data.existing ?? items.length - 1)
  }
  else if (data.type === 'navigate' && items[data.index]) {
    select(data.index)
  }
  else if (data.index === requested && data.type === 'size') {
    pendingSize = data.value
    if (!pendingImage) {
      fields = [
        { label: 'Size', value: pendingSize },
      ]
      basic()
    }
  }
  else if (data.index === requested && data.type === 'details') {
    receivedReply = true
    if (data.status === 'error' || (items[requested].localJpeg && !data.hasExif && !data.tags?.length)) {
      void readHeader(requestId)
      if (fallbackDetails) { return }
    }
    else {
      detailsReady = true
      cancelFallback()
    }
    deliver(data)
  }
  else if (data.index === index && data.type === 'copied') {
    copy.firstChild.className = 'codicon codicon-check'
    copy.title = t('Copied')
    window.clearTimeout(copyTimer)
    copyTimer = window.setTimeout(resetCopy, 1600)
  }
  else if (data.index === requested && data.type === 'refresh') {
    const url = new URL(items[requested].src)
    url.searchParams.set('v', Date.now())
    items[requested].src = url.href
    thumbnailObserver.observe(strip.children[requested])
    select(requested, true)
  }
})
api.postMessage({ type: 'ready' })
