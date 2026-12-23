import * as vscode from 'vscode'

export const secretName = 'assetMeter.compression.tinypng.apiKey'

export async function tinyPngKey(context: vscode.ExtensionContext): Promise<string> {
  const saved = await context.secrets.get(secretName)
  // Older releases stored this in user settings. Never take credentials from a workspace.
  const legacy = vscode.workspace.getConfiguration().inspect<string>(secretName)?.globalValue
  return saved ?? (typeof legacy === 'string'
    ? legacy
    : '')
}
