import type { SizeService } from '../service'
import type { MetadataService } from './service'
import { posix } from 'node:path'
import * as vscode from 'vscode'
import { imageFormat } from '../compression/image'
import { formatSize } from '../core/format'
import { isSameOrChild } from '../core/uri'
import { t } from '../i18n'
import { isPreviewImage } from './formats'
import { galleryHtml } from './galleryHtml'
import { galleryMetadata } from './presentation/gallery'

export async function galleryImages(folder: vscode.Uri, source?: vscode.Uri): Promise<vscode.Uri[]> {
  const name = source && posix.basename(source.path)
  const images = source
    ? [source]
    : []
  try {
    for (const [file, type] of await vscode.workspace.fs.readDirectory(folder)) {
      if (file !== name && type === vscode.FileType.File && isPreviewImage(file)) {
        images.push(vscode.Uri.joinPath(folder, file))
      }
    }
  }
  catch (error) {
    // Some providers only grant access to the selected file.
    if (!source) { throw error }
  }
  const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' })
  return images.sort((a, b) => collator.compare(a.path, b.path))
}

const galleryType = 'assetMeter.gallery'

const galleries = new Map<vscode.WebviewPanel, Map<string, number>>()

export async function selectGalleryImage(source: vscode.Uri): Promise<boolean> {
  const key = source.toString()
  const candidates = [
    ...galleries.keys(),
  ].filter(panel => panel.visible && galleries.get(panel)?.has(key))
  const panel = candidates.find(candidate => candidate.active) ?? candidates[0]
  if (!panel) { return false }
  const index = galleries.get(panel)!.get(key)
  try {
    return await panel.webview.postMessage({ type: 'navigate', index })
  }
  catch {
    // The editor can close between the visibility check and delivery.
    return false
  }
}

export async function openGallery(source: vscode.Uri): Promise<void> {
  if (await selectGalleryImage(source)) { return }
  // VS Code's public ViewColumn conversion drops MODAL_GROUP. Only use
  // the internal group when the workbench advertises modal editors.
  const mode = vscode.workspace.getConfiguration('workbench.editor').get<string>('useModal')
  if (mode === 'some' || mode === 'all') {
    try {
      const modalGroup = -4
      await vscode.commands.executeCommand('_workbench.openWith', source, galleryType, [modalGroup])
      return
    }
    catch { /* Older builds may lack the internal command. */ }
  }
  await vscode.commands.executeCommand('vscode.openWith', source, galleryType, vscode.ViewColumn.Active)
}

type CompressCopy = (uri: vscode.Uri) => Promise<{ target: vscode.Uri }>

export function registerGallery(extension: vscode.Uri, service: SizeService, metadata: MetadataService, compressCopy: CompressCopy): vscode.Disposable {
  return vscode.window.registerCustomEditorProvider(galleryType, {
    openCustomDocument: (uri: vscode.Uri) => ({
      uri,
      dispose() {},
    }),
    resolveCustomEditor: (document: vscode.CustomDocument, panel: vscode.WebviewPanel, token: vscode.CancellationToken) =>
      renderGallery(panel, token, extension, document.uri, service, metadata, compressCopy),
  })
}

async function renderGallery(panel: vscode.WebviewPanel, token: vscode.CancellationToken, extension: vscode.Uri, source: vscode.Uri, service: SizeService, metadata: MetadataService, compressCopy: CompressCopy): Promise<void> {
  const folder = vscode.Uri.joinPath(source, '..')
  const images = await galleryImages(folder, source)
  const dist = vscode.Uri.joinPath(extension, 'dist')
  if (token.isCancellationRequested) { return }
  panel.webview.options = {
    enableScripts: true,
    localResourceRoots: [folder, dist],
  }
  const view = panel.webview
  const directory = vscode.workspace.asRelativePath(folder, true) || posix.basename(folder.path)
  const galleryItem = (uri: vscode.Uri) => ({
    compressible: Boolean(imageFormat(uri.path)),
    name: posix.basename(uri.path),
    path: uri.fsPath,
    folder: directory,
    src: view.asWebviewUri(uri).toString(),
    localJpeg: uri.scheme === 'file' && /\.jpe?g$/i.test(uri.path),
  })
  const items = images.map(galleryItem)
  const positions = new Map(images.map((uri, index) => [
    uri.toString(),
    index,
  ]))
  let current = images.indexOf(source)
  let generation = 0

  async function details() {
    const index = current
    const uri = images[index]!
    const request = ++generation
    panel.title = `Asset Meter · ${items[index]!.name}`
    // A busy metadata worker should never hold up the file size, or vice versa.
    void vscode.workspace.fs.stat(uri).then(({ size }) => {
      if (request !== generation) { return }
      const { units, decimalPlaces } = service.settings(uri)
      const value = formatSize(size, units, decimalPlaces)
      void view.postMessage({ type: 'size', index, value })
    }, () => { /* An unreadable file can still have cached metadata. */ })

    try {
      const data = await metadata.getForPreview(uri)
      if (request !== generation) { return }
      if (!data) { throw new Error('Metadata request was interrupted.') }
      await view.postMessage({
        type: 'details',
        index,
        ...galleryMetadata(data),
      })
    }
    catch (error) {
      if (request !== generation) { return }
      await view.postMessage({
        type: 'details',
        index,
        status: 'error',
        error: String(error).slice(0, 300),
      })
    }
  }

  const listener = view.onDidReceiveMessage(async (message) => {
    if (message?.type === 'ready') {
      galleries.set(panel, positions)
      await view.postMessage({ type: 'init', items, current })
    }
    else if (Number.isInteger(message?.index) && images[message.index]) {
      if (message.type === 'select') {
        current = message.index
        await details()
      }
      else if (message.type === 'retryMetadata' && message.index === current) {
        await details()
      }
      else if (message.type === 'compress' && message.index === current && items[current]!.compressible) {
        try {
          const { target } = await compressCopy(images[current]!)
          if (!galleries.has(panel)) { return }
          const item = galleryItem(target)
          const existing = positions.get(target.toString())
          if (existing === undefined) {
            positions.set(target.toString(), images.length)
            images.push(target)
            items.push(item)
          }
          await view.postMessage({
            type: 'compressionDone',
            item,
            existing,
          })
        }
        catch (error) {
          if (!(error instanceof vscode.CancellationError)) {
            void vscode.window.showErrorMessage(t('Compression failed: {0}', error instanceof Error
              ? t(error.message)
              : String(error)))
          }
          if (galleries.has(panel)) { await view.postMessage({ type: 'compressionDone' }) }
        }
      }
      else if (message.type === 'copyPath' && message.index === current) {
        await vscode.env.clipboard.writeText(images[current]!.fsPath)
        await view.postMessage({ type: 'copied', index: message.index })
      }
    }
  })
  const changes = service.onDidChange((uris) => {
    if (panel.visible && (!uris || uris.some(uri => isSameOrChild(images[current]!, uri)))) {
      void view.postMessage({ type: 'refresh', index: current })
      void details()
    }
  })
  const locale = vscode.workspace.onDidChangeConfiguration((event) => {
    if (event.affectsConfiguration('assetMeter.language')) { view.html = galleryHtml(view, dist) }
  })
  panel.onDidDispose(() => {
    locale.dispose()
    galleries.delete(panel)
    generation++
    listener.dispose()
    changes.dispose()
  })
  view.html = galleryHtml(view, dist)
}
