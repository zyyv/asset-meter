import assert from 'node:assert/strict'
import { beforeEach, it, vi } from 'vitest'
import * as vscode from 'vscode'
import { galleryImages, openGallery } from '../src/metadata/gallery'
import { previewImage } from '../src/metadata/preview'
import { resetWorkspace, state, workspaceUris } from './support/workspace'

vi.mock('vscode', async () => ({
  ...await (await import('./support/workspace')).createVscodeMock(),
  ViewColumn: { Active: -1 },
  commands: {
    executeCommand: vi.fn(),
  },
}))
const { assets, logo } = workspaceUris(vscode)
beforeEach(() => resetWorkspace(vscode))

it('lists sibling images in natural order and keeps the selected URI', async () => {
  for (const name of [
    '10.JPG',
    '2.svg',
    'notes.txt',
    'nested/other.png',
  ]) {
    state.entries.set(vscode.Uri.joinPath(assets, name).toString(), { type: vscode.FileType.File, size: 2 })
  }
  state.entries.set(vscode.Uri.joinPath(assets, 'folder.png').toString(), { type: vscode.FileType.Directory, size: 0 })
  const images = await galleryImages(assets, logo)
  assert.deepEqual(images.map(uri => uri.path), ['/workspace/assets/2.svg', '/workspace/assets/10.JPG', logo.path])
  assert.equal(images[2], logo)
})

it('keeps the selected image when the provider cannot list its parent', async () => {
  vi.mocked(vscode.workspace.fs.readDirectory).mockRejectedValueOnce(new Error('Unavailable'))
  assert.deepEqual(await galleryImages(assets, logo), [logo])
})

it('requests a modal editor in the current workbench', async () => {
  state.config.useModal = 'some'
  await openGallery(logo)
  assert.deepEqual(vi.mocked(vscode.commands.executeCommand).mock.calls.at(-1), [
    '_workbench.openWith',
    logo,
    'assetMeter.gallery',
    [-4],
  ])
})

it('uses a normal tab if the modal command is unavailable or disabled', async () => {
  const execute = vi.mocked(vscode.commands.executeCommand)
  state.config.useModal = 'all'
  execute.mockRejectedValueOnce(new Error('Unsupported'))
  await openGallery(logo)
  assert.equal(execute.mock.calls.at(-1)?.[0], 'vscode.openWith')
  execute.mockClear()
  state.config.useModal = 'off'
  await openGallery(logo)
  assert.deepEqual(execute.mock.calls.map(call => call[0]), ['vscode.openWith'])
})

it('opens the first image directly inside a folder', async () => {
  const first = vscode.Uri.joinPath(assets, '2.jpg')
  state.entries.set(first.toString(), { type: vscode.FileType.File, size: 2 })
  await previewImage(assets)
  assert.equal(vi.mocked(vscode.commands.executeCommand).mock.calls.at(-1)?.[1]?.toString(), first.toString())
})

it('only shows a notice when there are no direct images', async () => {
  vi.mocked(vscode.commands.executeCommand).mockClear()
  state.entries.delete(logo.toString())
  state.entries.set(vscode.Uri.joinPath(assets, 'nested/other.png').toString(), { type: vscode.FileType.File, size: 2 })
  await previewImage(assets)
  assert.equal(vi.mocked(vscode.commands.executeCommand).mock.calls.length, 0)
  assert.match(vi.mocked(vscode.window.showInformationMessage).mock.calls[0]![0], /No images/)
})
