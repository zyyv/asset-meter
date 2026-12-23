import type { Logger } from '../log'
import type { CompressionExecutor } from './executor'
import type { ImageFormat } from './image'
import { randomUUID } from 'node:crypto'
import { posix } from 'node:path'
import * as vscode from 'vscode'
import { formatSize } from '../core/format'
import { t } from '../i18n'
import { imageFormat, maxInputBytes, validateImage } from './image'
import { saveCompressedCopy } from './output'
import { boundedSetting, parseQuality } from './settings'

export function compressionSummary(before: number, after: number): string {
  const change = before
    ? (before - after) / before * 100
    : 0
  const ratio = Math.abs(change).toFixed(1)
  const detail = change > 0
    ? t('{0}% smaller', ratio)
    : change < 0
      ? t('{0}% larger', ratio)
      : t('Unchanged (0%)')
  return `${formatSize(before, 'decimal', 2)} → ${formatSize(after, 'decimal', 2)} · ${detail}`
}

interface BatchOptions {
  readonly pluginId: string
  readonly outputFormat?: ImageFormat
  readonly quality?: number
  readonly keepLarger?: boolean
}

export class BatchImageCompression implements vscode.Disposable {
  private readonly batches = new Set<AbortController>()
  private readonly pending = new Set<string>()
  private disposed = false

  constructor(
    private readonly context: vscode.ExtensionContext,
    private readonly executor: CompressionExecutor,
    private readonly onSaved: (uri: vscode.Uri) => void,
    private readonly log: Logger,
  ) {}

  async compress(resources: readonly vscode.Uri[] = []): Promise<void> {
    try { await this.selectAndRun(resources) }
    catch (error) {
      this.log.error('Could not start batch compression.', error)
      void vscode.window.showErrorMessage(`${t('Asset Meter compression failed: ')}${error instanceof Error
        ? error.message
        : String(error)}`)
    }
  }

  private configuredOptions(uri: vscode.Uri, pluginId = vscode.workspace.getConfiguration('assetMeter.compression').get<string>('plugin', 'jsquash')): BatchOptions {
    const settings = vscode.workspace.getConfiguration('assetMeter.compression', uri)
    const format = settings.get<string>('outputFormat', 'original')
    return {
      pluginId,
      outputFormat: pluginId !== 'tinypng' && (format === 'jpeg' || format === 'png' || format === 'webp')
        ? format
        : undefined,
      keepLarger: true,
    }
  }

  async compressSelection(resources: readonly vscode.Uri[]): Promise<void> {
    let selected = resources
    if (!selected.length) {
      const input = vscode.window.tabGroups.activeTabGroup.activeTab?.input
      if (input instanceof vscode.TabInputCustom || input instanceof vscode.TabInputText) { selected = [input.uri] }
    }
    const supported = selected.filter(uri => imageFormat(uri.path))
    if (!supported.length) {
      void vscode.window.showInformationMessage(t('Select JPEG, PNG or WebP images to compress.'))
      return
    }
    try {
      if (supported.length > 1) { return await this.runSelection(supported) }
      await this.compressCopy(supported[0]!)
    }
    catch (error) {
      if (error instanceof vscode.CancellationError) { return }
      void vscode.window.showErrorMessage(t('Compression failed: {0}', error instanceof Error
        ? error.message
        : String(error)))
    }
  }

  async compressFolders(roots: readonly vscode.Uri[], excluded: (uri: vscode.Uri) => boolean): Promise<void> {
    try {
      const images = await vscode.window.withProgress({
        location: vscode.ProgressLocation.Notification,
        title: t('Scanning folders for images…'),
        cancellable: true,
      }, async (progress, token) => {
        const queue: vscode.Uri[] = []
        for (const root of roots) {
          const { type } = await vscode.workspace.fs.stat(root)
          if (type === vscode.FileType.Directory) { queue.push(root) }
        }
        const seen = new Set<string>()
        const found: vscode.Uri[] = []
        while (queue.length) {
          if (token.isCancellationRequested || this.disposed) { return }
          const folder = queue.pop()!
          if (seen.has(folder.toString())) { continue }
          seen.add(folder.toString())
          progress.report({
            message: posix.basename(folder.path),
          })
          const entries = await vscode.workspace.fs.readDirectory(folder)
          for (const [name, type] of entries) {
            if (type !== vscode.FileType.Directory && type !== vscode.FileType.File) { continue }
            const uri = vscode.Uri.joinPath(folder, name)
            if (excluded(uri)) { continue }
            if (type === vscode.FileType.Directory) { queue.push(uri) }
            else if (imageFormat(name) && !/^\.asset-meter-|\.compressed(?:-\d+)?\.[^.]+$/i.test(name)) { found.push(uri) }
          }
        }
        if (!token.isCancellationRequested) { return found }
      })
      if (!images || this.disposed) { return }
      if (!images.length) {
        void vscode.window.showInformationMessage(t('No JPEG, PNG or WebP images to compress in this folder.'))
        return
      }
      await this.runSelection(images)
    }
    catch (error) {
      if (error instanceof vscode.CancellationError) { return }
      void vscode.window.showErrorMessage(t('Compression failed: {0}', String(error)))
    }
  }

  async compressCopy(uri: vscode.Uri) {
    const key = uri.toString()
    if (this.disposed || !imageFormat(uri.path)) { throw new Error(t('Compression supports JPEG, PNG and WebP')) }
    if (this.pending.has(key)) { throw new Error(t('This image is already queued or being compressed.')) }
    const controller = new AbortController()
    this.batches.add(controller)
    this.pending.add(key)
    try {
      const result = await vscode.window.withProgress({
        location: vscode.ProgressLocation.Notification,
        title: t('Compressing {0}…', posix.basename(uri.path)),
        cancellable: true,
      }, async (_, token) => {
        const cancellation = token.onCancellationRequested(() => controller.abort())
        if (token.isCancellationRequested) { controller.abort() }
        try { return await this.compressOne(uri, this.configuredOptions(uri), controller.signal, '[Quick compression]') }
        finally { cancellation.dispose() }
      })
      if (result.status !== 'saved') { throw new Error(t('No copy was saved.')) }
      void vscode.window.showInformationMessage(t('Saved {0} · {1}', posix.basename(result.target.path), compressionSummary(result.before, result.after)))
      return result
    }
    catch (error) {
      if (controller.signal.aborted) { throw new vscode.CancellationError() }
      this.log.error('Quick compression failed.', error)
      throw error
    }
    finally {
      this.pending.delete(key)
      this.batches.delete(controller)
    }
  }

  private async selectAndRun(resources: readonly vscode.Uri[]): Promise<void> {
    if (this.disposed) { return }
    const selected = resources.length
      ? resources
      : await vscode.window.showOpenDialog({
          title: t('Compress / Convert Images'),
          canSelectMany: true,
          filters: {
            Images: ['jpg', 'jpeg', 'jpe', 'png', 'webp'],
          },
        })
    if (!selected?.length || this.disposed) { return }
    const supported = [
      ...new Map(selected.filter(uri => imageFormat(uri.path)).map(uri => [
        uri.toString(),
        uri,
      ])).values(),
    ]
    const unsupported = selected.length - supported.length
    if (unsupported) { this.log.info(`Batch selection: ignored ${unsupported} unsupported or duplicate resources.`) }
    if (!supported.length) {
      void vscode.window.showInformationMessage(t('Select JPEG, PNG or WebP images to compress.')); return
    }
    const output = await vscode.window.showQuickPick([
      {
        label: t('Keep original format'),
        description: t('Compress JPEG, PNG and WebP without conversion'),
        format: undefined,
      },
      {
        label: 'JPEG',
        description: t('Adjustable quality · transparency becomes white'),
        format: 'jpeg' as const,
      },
      {
        label: 'PNG',
        description: t('Lossless · preserves transparency'),
        format: 'png' as const,
      },
      {
        label: 'WebP',
        description: t('Adjustable quality · preserves transparency'),
        format: 'webp' as const,
      },
    ], {
      title: t('Compress {0} image(s): output format', supported.length),
      placeHolder: t('Results are saved as new copies beside the originals; existing files are kept.'),
    })
    if (!output || this.disposed) { return }
    const preferred = vscode.workspace.getConfiguration('assetMeter.compression', supported[0]).get('plugin', 'jsquash')
    const formats = [
      ...new Set(supported.map(uri => imageFormat(uri.path)!)),
    ]
    const plugins = this.executor.plugins.forFormat(formats[0]!, output.format ?? formats[0])
      .filter(plugin => formats.every(format => this.executor.plugins.forFormat(format, output.format ?? format).includes(plugin)))
      .sort((a, b) => Number(b.id === preferred) - Number(a.id === preferred))
    const plugin = await vscode.window.showQuickPick(plugins.map(plugin => ({
      label: plugin.label,
      detail: t(plugin.description),
      plugin,
    })), {
      title: t('Compress images: plugin'),
      placeHolder: t('Choose a plugin. Cloud plugins upload the selected images to their service. Results are saved as new copies.'),
    })
    if (!plugin || this.disposed) { return }
    let quality: number | undefined
    if (plugin.plugin.quality !== 'automatic' && formats.some(format => (output.format ?? format) !== 'png')) {
      const settings = vscode.workspace.getConfiguration('assetMeter.compression', supported[0])
      const input = await vscode.window.showInputBox({
        title: t('Compression quality'),
        value: String(boundedSetting(settings.get('quality', 75), 75, 100)),
        prompt: t('JPEG / WebP quality: 1–100. Higher values preserve more detail and usually produce larger files. PNG stays lossless.'),
        validateInput: value => parseQuality(value) === undefined
          ? t('Enter a whole number from 1 to 100.')
          : undefined,
      })
      if (input === undefined || this.disposed) { return }
      quality = parseQuality(input)
      if (quality === undefined) { return }
    }
    await this.runSelection(supported, { pluginId: plugin.plugin.id, outputFormat: output.format, quality })
  }

  private async runSelection(supported: readonly vscode.Uri[], options?: BatchOptions): Promise<void> {
    if (this.disposed) { return }
    const uris = supported.filter(uri => !this.pending.has(uri.toString()))
    const busy = supported.length - uris.length
    if (busy) { this.log.info(`Batch selection: ${busy} images are already queued or running.`) }
    if (!uris.length) {
      void vscode.window.showInformationMessage(t('The selected images are already queued or being compressed.')); return
    }
    for (const uri of uris) { this.pending.add(uri.toString()) }
    try { await this.run(uris, options) }
    finally { for (const uri of uris) { this.pending.delete(uri.toString()) } }
  }

  private async compressOne(uri: vscode.Uri, options: BatchOptions, signal: AbortSignal, prefix: string) {
    return this.executor.pool.run(async (signal) => {
      const start = Date.now()
      const format = imageFormat(uri.path)!
      const targetFormat = options.outputFormat ?? format
      this.log.info(`${prefix} Encoding ${uri.toString()} → ${targetFormat.toUpperCase()} with ${options.pluginId}.`)
      const stat = await vscode.workspace.fs.stat(uri)
      if (stat.size > maxInputBytes) { throw new Error(t('Choose an image smaller than 50 MiB.')) }
      signal.throwIfAborted()
      const original = await vscode.workspace.fs.readFile(uri)
      signal.throwIfAborted()
      validateImage(original, format)
      const settings = vscode.workspace.getConfiguration('assetMeter.compression', uri)
      const quality = options.quality ?? boundedSetting(settings.get('quality', 75), 75, 100)
      const result = await this.executor.encode(options.pluginId, {
        bytes: original,
        format,
        outputFormat: targetFormat,
        quality,
      }, {
        distDirectory: vscode.Uri.joinPath(this.context.extensionUri, 'dist').fsPath,
        getSetting: (key, fallback) => settings.get(key, fallback),
      }, signal)
      if (!options.keepLarger && targetFormat === format && result.length >= original.length) {
        this.log.info(`${prefix} Skipped ${uri.toString()}: no size reduction.`)
        return { status: 'skipped' } as const
      }
      const target = await saveCompressedCopy(uri, result, targetFormat, signal, this.log)
      this.onSaved(target)
      this.log.info(`${prefix} Saved ${target.toString()}: ${original.length} → ${result.length} bytes, ${Date.now() - start} ms.`)
      return {
        status: 'saved',
        target,
        before: original.length,
        after: result.length,
      } as const
    }, signal)
  }

  private async run(uris: readonly vscode.Uri[], options?: BatchOptions): Promise<void> {
    const controller = new AbortController()
    this.batches.add(controller)
    const id = randomUUID().slice(0, 8)
    const prefix = `[Compression ${id}]`
    const config = vscode.workspace.getConfiguration('assetMeter.compression')
    // Keep a running batch on the provider selected at the time of the click.
    const pluginId = options?.pluginId ?? config.get<string>('plugin', 'jsquash')
    const batchSize = boundedSetting(config.get('batchSize', 50), 50, 200)
    const batches = Math.ceil(uris.length / batchSize)
    const started = Date.now()
    let saved = 0; let skipped = 0; let failed = 0; let completed = 0; let before = 0; let after = 0
    this.log.info(`${prefix} Started: ${uris.length} images, ${pluginId}, concurrency=${this.executor.pool.concurrency}, batchSize=${batchSize}.`)
    try {
      await vscode.window.withProgress({
        location: vscode.ProgressLocation.Notification,
        title: t('Asset Meter: compressing {0} images', uris.length),
        cancellable: true,
      }, async (progress, token) => {
        const cancellation = token.onCancellationRequested(() => controller.abort())
        if (token.isCancellationRequested) { controller.abort() }
        const message = () => `${completed}/${uris.length} · ${t('{0} saved · {1} skipped · {2} failed', saved, skipped, failed)}`
        progress.report({
          increment: 0,
          message: message(),
        })
        try {
          for (let offset = 0; offset < uris.length && !controller.signal.aborted; offset += batchSize) {
            const batch = Math.floor(offset / batchSize) + 1
            this.log.info(`${prefix} Batch ${batch}/${batches}: ${Math.min(batchSize, uris.length - offset)} images.`)
            await Promise.all(uris.slice(offset, offset + batchSize).map(async (uri) => {
              try {
                const result = await this.compressOne(uri, options ?? this.configuredOptions(uri, pluginId), controller.signal, prefix)
                if (result.status === 'saved') { saved++; before += result.before; after += result.after }
                else { skipped++ }
              }
              catch (error) {
                if (controller.signal.aborted || this.disposed) { return }
                failed++
                this.log.error(`${prefix} Failed ${uri.toString()}: ${error instanceof Error
                  ? error.message
                  : String(error)}`)
              }
              if (!controller.signal.aborted) {
                completed++
                progress.report({
                  increment: 100 / uris.length,
                  message: message(),
                })
              }
            }))
          }
        }
        finally { cancellation.dispose() }
      })
      const cancelled = controller.signal.aborted
      const summary = `${cancelled
        ? t('Cancelled')
        : t('Finished')}: ${t('{0} saved, {1} skipped, {2} failed, {3} remaining.', saved, skipped, failed, uris.length - saved - skipped - failed)}${saved
        ? ` ${compressionSummary(before, after)}`
        : ''}`
      this.log.info(`${prefix} ${summary} Elapsed ${Date.now() - started} ms.`)
      if (!this.disposed) {
        const notify = failed ? vscode.window.showWarningMessage : vscode.window.showInformationMessage
        void notify(`Asset Meter: ${summary}`, t('Show Logs')).then((choice) => {
          if (choice === t('Show Logs')) { void vscode.commands.executeCommand('assetMeter.showOutput') }
        })
      }
    }
    finally { this.batches.delete(controller) }
  }

  dispose(): void {
    this.disposed = true
    for (const controller of this.batches) { controller.abort() }
  }
}
