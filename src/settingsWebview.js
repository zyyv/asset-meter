/* global acquireVsCodeApi, document, window */
const api = acquireVsCodeApi()
const main = document.querySelector('main')
const nav = document.querySelector('nav')
const native = document.querySelector('#native')
native.onclick = () => api.postMessage({ type: 'native' })
let section = api.getState()?.section ?? 'assetMeter.compression'
let model

const icons = {
  'assetMeter.general': 'settings',
  'assetMeter.compression': 'file-media',
  'assetMeter.explorer': 'files',
  'assetMeter.colors': 'symbol-color',
  'assetMeter.files': 'filter',
  'assetMeter.performance': 'dashboard',
}

function element(tag, text, className) {
  const node = document.createElement(tag)
  if (text !== undefined) { node.textContent = text }
  if (className) { node.className = className }
  return node
}

function icon(name) {
  const glyph = element('i', undefined, `codicon codicon-${name}`)
  glyph.setAttribute('aria-hidden', 'true')
  return glyph
}

function update(field, value) {
  api.postMessage({ type: 'update', key: field.key, value })
}

function choiceControl(field) {
  const wrapper = element('div', undefined, 'select')
  const select = element('select')
  select.id = field.key
  for (const choice of field.choices) {
    const option = element('option', choice.label)
    option.value = choice.value
    select.append(option)
  }
  select.value = field.value
  select.onchange = () => update(field, select.value)
  wrapper.append(select, icon('chevron-down'))
  return wrapper
}

function formatControl(field) {
  const group = element('div', undefined, 'formats')
  group.setAttribute('role', 'radiogroup')
  group.setAttribute('aria-label', field.label)
  for (const choice of field.choices) {
    const label = element('label')
    const radio = element('input')
    radio.type = 'radio'
    radio.name = field.key
    radio.id = `${field.key}-${choice.value}`
    radio.value = choice.value
    radio.checked = field.value === choice.value
    radio.onchange = () => update(field, choice.value)
    label.append(radio, element('span', choice.label))
    group.append(label)
  }
  return group
}

function numberControl(field) {
  const input = element('input')
  input.type = 'number'
  input.id = field.key
  input.min = field.min
  input.max = field.max
  input.required = true
  input.value = field.value
  input.onchange = () => {
    if (input.reportValidity()) { update(field, input.valueAsNumber) }
  }
  if (field.key !== 'assetMeter.compression.quality') { return input }
  const pair = element('div', undefined, 'quality')
  const slider = element('input')
  slider.type = 'range'
  slider.id = `${field.key}-slider`
  slider.setAttribute('aria-label', field.label)
  slider.min = field.min
  slider.max = field.max
  slider.value = field.value
  slider.oninput = () => { input.value = slider.value }
  slider.onchange = () => update(field, slider.valueAsNumber)
  input.oninput = () => { if (input.validity.valid) { slider.value = input.value } }
  pair.append(slider, input)
  return pair
}

function thresholds(field) {
  const group = element('div', undefined, 'thresholds')
  const inputs = model.limits.map((color, i) => {
    const label = element('label')
    const input = element('input')
    input.id = `${field.key}-${i}`
    input.type = 'number'
    input.required = true
    input.min = 0
    input.step = 'any'
    input.value = field.value[i]
    input.setAttribute('aria-label', `${field.label} · ${color}`)
    input.onchange = () => {
      if (inputs.every(item => item.reportValidity())) { update(field, inputs.map(item => item.valueAsNumber)) }
    }
    label.append(element('span', color), input)
    group.append(label)
    return input
  })
  return group
}

function control(field) {
  if (field.key === 'assetMeter.compression.outputFormat') { return formatControl(field) }
  if (field.choices) { return choiceControl(field) }
  if (field.type === 'integer') { return numberControl(field) }
  if (field.numeric) { return thresholds(field) }
  if (field.type === 'boolean') {
    const toggle = element('input')
    toggle.id = field.key
    toggle.type = 'checkbox'
    toggle.setAttribute('role', 'switch')
    toggle.checked = field.value
    toggle.onchange = () => update(field, toggle.checked)
    return toggle
  }
  const list = element('textarea')
  list.id = field.key
  list.rows = Math.min(9, Math.max(4, field.value.length + 1))
  list.value = field.value.join('\n')
  list.spellcheck = false
  list.onchange = () => update(field, list.value.split('\n').map(line => line.trim()).filter(Boolean))
  return list
}

function setting(field) {
  const wide = field.type === 'array' || field.key === 'assetMeter.compression.outputFormat'
  const row = element('div', undefined, wide ? 'row wide' : 'row')
  const copy = element('div', undefined, 'copy')
  const title = element('div', undefined, 'title')
  const label = element(field.numeric || field.key === 'assetMeter.compression.outputFormat'
    ? 'strong'
    : 'label', field.label)
  if (label.tagName === 'LABEL') { label.htmlFor = field.key }
  title.append(label)
  if (field.modified) {
    const reset = element('button', undefined, 'reset')
    reset.title = `${model.reset} · ${field.label}`
    reset.setAttribute('aria-label', reset.title)
    reset.append(icon('discard'))
    reset.onclick = () => api.postMessage({ type: 'reset', key: field.key })
    title.append(reset)
  }
  copy.append(title)
  const description = field.choices?.find(choice => choice.value === field.value)?.description || field.description
  if (description) { copy.append(element('p', description)) }
  if (field.overridden) { copy.append(element('small', model.override)) }
  row.append(copy, control(field))
  return row
}

function switchGroup(id) {
  section = id
  api.setState({ section })
  render()
}

function render() {
  const current = model.sections.find(group => group.id === section) ?? model.sections[0]
  const focus = document.activeElement?.id
  const picker = element('select')
  picker.id = 'group-picker'
  picker.setAttribute('aria-label', model.title)
  picker.onchange = () => switchGroup(picker.value)
  nav.replaceChildren(picker)
  for (const group of model.sections) {
    const option = element('option', group.title)
    option.value = group.id
    option.selected = group === current
    picker.append(option)
    const button = element('button')
    button.append(icon(icons[group.id]), group.title)
    button.id = group.id
    button.setAttribute('aria-pressed', String(current === group))
    button.onclick = () => {
      switchGroup(group.id)
      document.getElementById(section).scrollIntoView({ block: 'nearest', inline: 'nearest' })
    }
    nav.append(button)
  }
  const heading = element('div', undefined, 'heading')
  const saved = element('span', undefined, 'saved')
  saved.title = model.savedHint
  saved.append(icon('check'), model.saved)
  heading.append(element('h2', current.title), saved)
  const fields = element('section')
  const plugin = current.fields.find(field => field.key === 'assetMeter.compression.plugin')?.value
  for (const field of current.fields) {
    if (plugin === 'tinypng' && ['assetMeter.compression.quality', 'assetMeter.compression.outputFormat'].includes(field.key)) { continue }
    fields.append(setting(field))
    if (field.key === 'assetMeter.compression.plugin' && plugin === 'tinypng') {
      const row = element('div', undefined, 'row')
      const button = element('button', model.editKey)
      button.id = 'key'
      button.onclick = () => api.postMessage({ type: 'key' })
      row.append(element('strong', model.keyLabel), button)
      fields.append(row)
    }
  }
  main.replaceChildren(heading, fields)
  if (focus) { document.getElementById(focus)?.focus({ preventScroll: true }) }
}

window.addEventListener('message', ({ data }) => {
  model = data
  document.documentElement.lang = data.language
  document.querySelector('h1').textContent = data.title
  native.querySelector('span').textContent = data.native
  native.title = data.native
  native.setAttribute('aria-label', data.native)
  render()
})
api.postMessage({ type: 'ready' })
