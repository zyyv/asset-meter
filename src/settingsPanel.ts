import type { CompressionRegistry } from './compression/plugins'
import { randomBytes } from 'node:crypto'
import * as vscode from 'vscode'
import english from '../package.nls.json'
import chinese from '../package.nls.zh-cn.json'
import { secretName, tinyPngKey } from './compression/key'
import { getLanguage, t } from './i18n'

interface Field {
  type: string
  default: unknown
  enum?: string[]
  minimum?: number
  maximum?: number
  items?: { type: string }
  minItems?: number
  maxItems?: number
}

interface Group {
  id: string
  properties: Record<string, Field>
}

const labels: Record<string, string> = {
  'assetMeter.language': 'Language',
  'assetMeter.enabled': 'Enabled',
  'assetMeter.svgOpenMode': 'SVG preview',
  'assetMeter.compression.plugin': 'Compression plugin',
  'assetMeter.compression.outputFormat': 'Output format',
  'assetMeter.compression.quality': 'Quality',
  'assetMeter.compression.saveBehavior': 'Comparison save behavior',
  'assetMeter.displayMode': 'Display mode',
  'assetMeter.showFileCount': 'Show file count',
  'assetMeter.fileCountMode': 'File count mode',
  'assetMeter.units': 'Units',
  'assetMeter.decimalPlaces': 'Decimal places',
  'assetMeter.colorize': 'Colorize sizes',
  'assetMeter.fileColorThresholdsMiB': 'File thresholds (MiB)',
  'assetMeter.folderColorThresholdsMiB': 'Folder thresholds (MiB)',
  'assetMeter.include': 'Include patterns',
  'assetMeter.exclude': 'Exclude patterns',
  'assetMeter.compression.concurrency': 'Concurrent tasks',
  'assetMeter.compression.batchSize': 'Batch size',
  'assetMeter.refreshDelay': 'Refresh delay (ms)',
}
const options: Record<string, string> = {
  'auto': 'Follow VS Code',
  'en': 'English',
  'original': 'Original format',
  'jpeg': 'JPEG',
  'png': 'PNG',
  'webp': 'WebP',
  'always': 'Always',
  'hover': 'On hover',
  'recursive': 'Recursive',
  'direct': 'Direct children',
  'ask': 'Ask every time',
  'saveAs': 'Save as',
  'overwrite': 'Overwrite original',
  'both': 'Image and source',
  'image': 'Preview only',
  'code': 'Source only',
  'binary': 'KiB / MiB',
  'decimal': 'KB / MB',
  'zh-CN': '简体中文',
}

const pluginKey = 'assetMeter.compression.plugin'

function accepts(field: Field, value: unknown): boolean {
  if (field.enum) { return typeof value === 'string' && field.enum.includes(value) }
  if (field.type === 'boolean') { return typeof value === 'boolean' }
  if (field.type === 'integer') {
    return typeof value === 'number' && Number.isInteger(value) && value >= field.minimum! && value <= field.maximum!
  }
  if (field.type === 'array' && Array.isArray(value)) {
    return value.length >= (field.minItems ?? 0) && value.length <= (field.maxItems ?? Infinity)
      && value.every(item => field.items?.type === 'number'
        ? typeof item === 'number' && Number.isFinite(item) && item >= 0
        : typeof item === 'string')
  }
  return false
}

export function registerSettings(context: vscode.ExtensionContext, plugins: CompressionRegistry): vscode.Disposable {
  const groups = context.extension.packageJSON.contributes.configuration as Group[]
  const schema = new Map(groups.flatMap(group => Object.entries(group.properties)))
  let active: vscode.WebviewPanel | undefined
  const command = vscode.commands.registerCommand('assetMeter.openSettings', () => {
    if (active) { active.reveal(); return }
    const dist = vscode.Uri.joinPath(context.extensionUri, 'dist')
    const panel = vscode.window.createWebviewPanel('assetMeter.settings', t('Asset Meter Settings'), vscode.ViewColumn.Active, {
      enableScripts: true,
      localResourceRoots: [
        dist,
        vscode.Uri.joinPath(context.extensionUri, 'images'),
      ],
    })
    active = panel
    const view = panel.webview
    let revision = 0
    const send = async () => {
      const current = ++revision
      const config = vscode.workspace.getConfiguration()
      const messages: Record<string, string> = getLanguage() === 'zh-CN'
        ? chinese
        : english
      panel.title = t('Asset Meter Settings')
      const sections = groups.map(group => ({
        id: group.id,
        title: messages[group.id.replace('assetMeter.', 'assetMeter.group.')],
        fields: Object.entries(group.properties).map(([key, field]) => {
          const info = config.inspect(key)
          const value = info?.globalValue ?? field.default
          const choices = key === pluginKey
            ? plugins.list().map(plugin => ({
                value: plugin.id,
                label: plugin.label,
                description: t(plugin.description),
              }))
            : field.enum?.map((option, i) => ({
                value: option,
                label: t(options[option] ?? option),
                description: messages[`${key}.${i}`],
              }))
          return {
            key,
            value,
            choices,
            label: t(labels[key] ?? key),
            modified: info?.globalValue !== undefined,
            description: messages[`${key}.description`],
            type: field.type,
            min: field.minimum,
            max: field.maximum,
            numeric: field.items?.type === 'number',
            overridden: info?.workspaceValue !== undefined || info?.workspaceFolderValue !== undefined,
          }
        }),
      }))
      const hasKey = config.get(pluginKey) === 'tinypng' && Boolean(await tinyPngKey(context))
      if (panel !== active || current !== revision) { return }
      await view.postMessage({
        sections,
        language: getLanguage(),
        title: panel.title,
        native: t('Open VS Code Settings'),
        keyLabel: t('TinyPNG API key'),
        editKey: hasKey
          ? t('Replace key…')
          : t('Set key…'),
        saved: t('Auto-save'),
        savedHint: t('Changes save automatically to User Settings.'),
        limits: [
          t('Yellow'),
          t('Orange'),
          t('Red'),
        ],
        override: t('Overridden in this workspace'),
        reset: t('Reset'),
      })
    }
    const listener = view.onDidReceiveMessage(async (message) => {
      try {
        if (message?.type === 'ready') { await send(); return }
        if (message?.type === 'native') {
          await vscode.commands.executeCommand('workbench.action.openSettings', `@ext:${context.extension.id}`)
          return
        }
        const config = vscode.workspace.getConfiguration()
        if (message?.type === 'key' && config.get(pluginKey) === 'tinypng') {
          const key = await vscode.window.showInputBox({
            password: true,
            title: t('TinyPNG API key'),
            prompt: t('Stored in VS Code SecretStorage.'),
            ignoreFocusOut: true,
          })
          if (key?.trim()) { await context.secrets.store(secretName, key.trim()); await send() }
          return
        }
        const field = schema.get(message?.key)
        if (!field || !['update', 'reset'].includes(message.type)) { return }
        const value = message.type === 'reset'
          ? undefined
          : message.value
        if (message.type === 'update' && !(message.key === pluginKey
          ? plugins.list().some(plugin => plugin.id === value)
          : accepts(field, value))) {
          throw new Error(t('Check the value and try again.'))
        }
        const previous = revision
        await config.update(message.key, value, vscode.ConfigurationTarget.Global)
        if (previous === revision) { await send() }
      }
      catch (error) {
        void vscode.window.showErrorMessage(String(error))
        await send()
      }
    })
    const changes = vscode.workspace.onDidChangeConfiguration((event) => {
      if (event.affectsConfiguration('assetMeter')) { void send() }
    })
    panel.onDidDispose(() => { active = undefined; listener.dispose(); changes.dispose() })
    const nonce = randomBytes(16).toString('hex')
    const asset = (file: string) => view.asWebviewUri(vscode.Uri.joinPath(dist, file))
    const logo = view.asWebviewUri(vscode.Uri.joinPath(context.extensionUri, 'images', 'icon.png'))
    view.html = `<!doctype html><html><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'nonce-${nonce}'; style-src ${view.cspSource}; font-src ${view.cspSource}; img-src ${view.cspSource}">
<link rel="stylesheet" href="${asset('codicon.css')}">
<link rel="stylesheet" href="${asset('settings.css')}">
</head><body>
<header>
  <div class="brand"><img src="${logo}" width="34" height="34" alt=""><h1></h1></div>
  <button id="native"><span></span><i class="codicon codicon-link-external" aria-hidden="true"></i></button>
</header>
<div class="layout"><nav></nav><main></main></div>
<script nonce="${nonce}" src="${asset('settings.js')}"></script></body></html>`
  })
  return vscode.Disposable.from(command, new vscode.Disposable(() => active?.dispose()))
}
