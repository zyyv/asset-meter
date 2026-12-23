import * as vscode from 'vscode'
import { t } from '../i18n'
import { isPreviewImage, previewImageExtensions } from './formats'
import { galleryImages, openGallery } from './gallery'

export async function previewImage(resource?: vscode.Uri): Promise<void> {
  const input = resource ? undefined : vscode.window.tabGroups.activeTabGroup.activeTab?.input
  const uri = resource ?? (input instanceof vscode.TabInputCustom || input instanceof vscode.TabInputText
    ? input.uri
    : undefined)
  ?? (await vscode.window.showOpenDialog({
    title: t('Asset Meter: Select an image'),
    canSelectMany: false,
    filters: { Images: previewImageExtensions },
  }))?.[0]
  if (!uri) { return }
  if (resource) {
    try {
      const { type } = await vscode.workspace.fs.stat(resource)
      if (type & vscode.FileType.Directory) {
        const [first] = await galleryImages(resource)
        if (!first) {
          void vscode.window.showInformationMessage(t('Asset Meter: No images found in this folder.'))
          return
        }
        return openGallery(first)
      }
    }
    catch (error) {
      void vscode.window.showErrorMessage(t('Asset Meter: Could not read {0}. {1}', resource.fsPath, String(error)))
      return
    }
  }
  if (!isPreviewImage(uri.path)) { void vscode.window.showWarningMessage(t('Select an image to preview its details.')); return }
  await openGallery(uri)
}
