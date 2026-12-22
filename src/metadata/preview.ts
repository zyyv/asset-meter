import * as vscode from 'vscode'
import { isPreviewImage, previewImageExtensions } from './formats'
import { openGallery } from './gallery'

export async function previewImage(resource?: vscode.Uri): Promise<void> {
  const input = vscode.window.tabGroups.activeTabGroup.activeTab?.input
  const uri = resource ?? (input instanceof vscode.TabInputCustom || input instanceof vscode.TabInputText
    ? input.uri
    : undefined)
  ?? (await vscode.window.showOpenDialog({
    title: 'Asset Meter: Select an image',
    canSelectMany: false,
    filters: { Images: previewImageExtensions },
  }))?.[0]
  if (!uri) { return }
  if (!isPreviewImage(uri.path)) { void vscode.window.showWarningMessage('Select an image to preview its details.'); return }
  await openGallery(uri)
}
