import type { Metrics, Settings } from '../../core/types'
import type { AssetMetadata } from '../types'
import * as vscode from 'vscode'
import { describeMetricFields } from '../../core/format'
import { t } from '../../i18n'
import { hasMetadata } from '../normalize'
import { metadataPresentation } from '../presentation'
import { hoverInfoHtml, hoverMetadataHtml, hoverWidth } from './hover'
import { appendMarkdownText } from './text'

export function imageHoverMarkdown(uri: vscode.Uri, metrics: Metrics, settings: Settings, metadata?: AssetMetadata): vscode.MarkdownString {
  const markdown = new vscode.MarkdownString()
  markdown.supportHtml = true
  // Resource data is escaped text, never trusted HTML or executable commands.
  markdown.isTrusted = false
  if (uri.scheme === 'file' || uri.scheme === 'vscode-remote') {
    markdown.appendMarkdown(`![Image preview](<${uri.toString()}|width=${hoverWidth}>)\n\n`)
  }
  const fields = [
    { key: 'Path', label: 'Path', value: uri.path },
    ...describeMetricFields(metrics, settings).map(field => ({ key: field.label, ...field })),
  ]
  markdown.appendMarkdown(hoverInfoHtml(fields))
  if (metadata?.status !== 'ready' || !hasMetadata(metadata)) { return markdown }
  const presentation = metadataPresentation(metadata)
  markdown.appendMarkdown(`\n\n${hoverMetadataHtml(presentation.rows)}\n\n`)
  if (presentation.abbreviated) { appendMarkdownText(markdown, t('Choose “Open in Asset Meter” for more.')).appendMarkdown('\n\n') }
  if (metadata.truncated) { appendMarkdownText(markdown, t('Large metadata values were abbreviated to keep the preview responsive.')).appendMarkdown('\n\n') }
  return markdown
}
