import * as vscode from 'vscode'
import { t } from './i18n'

export async function offerNativePatch(state: vscode.Memento, needsUpgrade: boolean): Promise<void> {
  const key = needsUpgrade ? 'nativePatchUpgradeV8NoticeShown' : 'nativePatchV8NoticeShown'
  if (state.get(key, false)) { return }

  const install = needsUpgrade
    ? t('Update Patch')
    : t('Install Patch')
  const later = t('Remind Me Next Time')
  const message = needsUpgrade
    ? t('Update the native Explorer patch to use consistent size colors in Explorer and Asset Meter. Original backups will be preserved.')
    : t('Asset Meter can show full sizes and file counts in Explorer. The optional patch backs up and modifies VS Code files, may trigger an integrity warning, and needs reapplying after editor updates.')

  await state.update(key, true)
  const action = await vscode.window.showInformationMessage(message, install, later)
  if (action === later) { await state.update(key, undefined) }
  if (action === install) { await vscode.commands.executeCommand('assetMeter.installNativePatch') }
}
