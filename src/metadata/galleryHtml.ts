import { randomBytes } from 'node:crypto'
import * as vscode from 'vscode'
import { getLanguage, t } from '../i18n'

function action(id: string, icon: string, label: string, attributes = ''): string {
  return `<button id="${id}" title="${t(label)}" aria-label="${t(label)}" ${attributes}><span class="codicon codicon-${icon}" aria-hidden="true"></span></button>`
}

function section(id: string, label: string): string {
  return `<details id="${id}" open hidden><summary><span aria-hidden="true" class="codicon codicon-chevron-right"></span>${t(label)}</summary><dl></dl></details>`
}

export function galleryHtml(view: vscode.Webview, dist: vscode.Uri): string {
  const nonce = randomBytes(16).toString('hex')
  const resource = (file: string) => view.asWebviewUri(vscode.Uri.joinPath(dist, file)).toString()
  return `<!doctype html>
<html lang="${getLanguage()}"><head><meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${view.cspSource}; connect-src ${view.cspSource}; font-src ${view.cspSource}; style-src 'nonce-${nonce}' ${view.cspSource}; script-src 'nonce-${nonce}'">
<title>Asset Meter</title>
<link rel="stylesheet" href="${resource('codicon.css')}">
<style nonce="${nonce}">
*{box-sizing:border-box}
[hidden]{display:none!important}
body{margin:0;padding:0;display:flex;height:100dvh;background:var(--vscode-editor-background);color:var(--vscode-foreground);font:var(--vscode-font-size) var(--vscode-font-family);font-variant-numeric:tabular-nums;--line:var(--vscode-sideBarSectionHeader-border,var(--vscode-panel-border));--muted:var(--vscode-descriptionForeground)}
button{display:inline-grid;place-items:center;color:var(--vscode-icon-foreground,currentColor);font:inherit;border:0;border-radius:var(--vscode-cornerRadius-small,4px);background:none;cursor:pointer;padding:0;width:26px;height:26px;flex-shrink:0}
button:hover{background:var(--vscode-toolbar-hoverBackground)}
button:active,button[aria-pressed=true]{background:var(--vscode-toolbar-activeBackground)}
:focus-visible{outline:1px solid var(--vscode-focusBorder);outline-offset:-1px}
main{flex:1;min-width:0;min-height:0;display:flex;flex-direction:column}
#viewer{position:relative;flex:1;min-height:0;min-width:0}
#stage{position:absolute;inset:0;display:flex;overflow:hidden;overflow-anchor:none;contain:strict;touch-action:none;user-select:none;cursor:zoom-in}
#stage.zoomed{cursor:grab}
#stage.zoomed:active{cursor:grabbing}
#photo{margin:auto;flex:none;pointer-events:none}
#stage:not(.zoomed) #photo{width:auto;max-width:calc(100% - 32px);max-height:calc(100% - 32px);object-fit:contain}
#photo.transparent{background:repeating-conic-gradient(#8882 0 25%,transparent 0 50%) 0 0/16px 16px}
#status{position:absolute;inset:45% 12px auto;text-align:center;color:var(--muted)}
#viewer button{position:absolute;top:50%;transform:translateY(-50%);width:32px;height:32px;border-radius:50%;background:var(--vscode-toolbar-hoverBackground);opacity:0}
main:hover #viewer button{opacity:.8}
#viewer button:is(:hover,:focus-visible){opacity:1;background:var(--vscode-toolbar-activeBackground)}
#viewer button:disabled{display:none}
#prev{left:8px}#next{right:8px}
.tools,nav{display:flex;align-items:center}
.tools{justify-content:center;gap:2px;margin:6px 0 2px}
#count{color:var(--muted);padding:0 6px}
.tools button:disabled{opacity:.4;cursor:default;background:none}
#actual{width:60px;padding:0 4px;font-size:12px}
.separator{width:1px;height:15px;background:var(--vscode-editorWidget-border,var(--line));margin:0 6px}
nav{gap:6px;overflow-x:auto;padding:4px 10px 8px;flex-shrink:0;scrollbar-width:thin}
nav button{grid-template:100% / 100%;width:48px;height:48px;border:2px solid transparent;border-radius:4px;overflow:hidden;opacity:.6}
nav button:is(:hover,:active,[aria-current=true],:focus-visible){background:none;opacity:1;border-color:var(--vscode-focusBorder)}
nav button:focus-visible{outline-offset:1px}
nav button:first-child{margin-left:auto}nav button:last-child{margin-right:auto}
nav canvas{width:100%;height:100%;object-fit:cover;pointer-events:none}
@media(prefers-reduced-motion:no-preference){#viewer button,nav button{transition:opacity .15s ease,border-color .15s ease}}
aside{font-size:calc(var(--vscode-font-size) - 1px);width:clamp(268px,29%,348px);overflow:auto;border-left:1px solid var(--line);background:var(--vscode-sideBar-background);color:var(--vscode-sideBar-foreground,var(--vscode-foreground));scrollbar-width:thin}
header{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:3px 8px;padding:13px 10px 14px 14px}
header>.codicon{color:var(--vscode-icon-foreground)}
strong,#path{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#path{grid-column:2/-1;color:var(--muted);font-size:.92em;direction:rtl;text-align:left}
summary{display:flex;align-items:center;gap:4px;padding:0 6px;height:26px;cursor:pointer;user-select:none;background:var(--vscode-sideBarSectionHeader-background);color:var(--vscode-sideBarSectionHeader-foreground);border-top:1px solid var(--line);font-size:10px;font-weight:700;text-transform:uppercase}
summary::-webkit-details-marker{display:none}
details[open] summary .codicon{transform:rotate(90deg)}
dl{display:grid;grid-template-columns:fit-content(47%) minmax(0,1fr);margin:0;padding:10px 15px 14px;gap:9px 12px;line-height:1.45}
dt,dd{margin:0;overflow-wrap:anywhere;user-select:text}
dt{display:flex;align-items:baseline;gap:7px;color:var(--muted)}
dt .codicon{font-size:14px;opacity:.85;transform:translateY(2px)}
dd{text-align:right;white-space:pre-wrap}
#retryMetadata{width:auto;margin:0 12px 12px;padding:0 5px;color:var(--vscode-textLink-foreground)}
small{display:block;overflow-wrap:anywhere;color:var(--muted);padding:0 15px 14px;line-height:1.5}
@media(max-width:640px){body{flex-direction:column}aside{width:100%;height:38%;border:0;border-top:1px solid var(--line)}header{padding:5px 12px}nav button{height:36px;width:36px}}
</style></head>
<body>
<main><div id="viewer"><div id="stage"><img id="photo" alt="${t('Image preview')}" draggable="false" hidden><div id="status" role="status">${t('Loading…')}</div></div>
${action('prev', 'chevron-left', 'Previous image')}
${action('next', 'chevron-right', 'Next image')}
</div>
<div class="tools">
<span id="count" aria-live="polite"></span><span class="separator"></span>
${action('minus', 'zoom-out', 'Zoom out')}
<button id="actual" title="${t('Reset to actual size (100%)')}" disabled>—</button>
${action('plus', 'zoom-in', 'Zoom in')}
${action('fit', 'screen-normal', 'Fit to window')}
<span class="separator"></span>
<button id="compress" title="${t('Compress and save a copy beside the original')}" aria-label="${t('Compress and save a copy beside the original')}" disabled><svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M7.5 13.5h-5a1 1 0 0 1-1-1v-10a1 1 0 0 1 1-1H13a1 1 0 0 1 1 1v4M2 11l3.5-3.5L9 11m-2-2 2-2 1 1M12 9v6m-2.5-2.5L12 15l2.5-2.5"/><circle cx="5" cy="4.8" r="1" fill="currentColor" stroke="none"/></svg><span class="codicon codicon-loading codicon-modifier-spin" aria-hidden="true" hidden></span></button>
${action('info', 'layout-sidebar-right', 'Toggle image details', 'aria-pressed="true" aria-controls="details"')}
</div>
<nav aria-label="${t('Image thumbnails')}"></nav></main>
<aside id="details" aria-label="${t('Image details')}">
<header><span class="codicon codicon-file-media" aria-hidden="true"></span><strong id="name"></strong>
${action('copy', 'copy', 'Copy absolute path')}
<div id="path"><bdi></bdi></div></header>
${section('basic', 'Image')}
${section('camera', 'EXIF · Camera & exposure')}
<small id="exifStatus" role="status" hidden></small>
<button id="retryMetadata" hidden>${t('Retry metadata')}</button>
${section('location', 'GPS location')}
${section('tags', 'Metadata')}
<small id="notice" hidden>${t('Large values have been abbreviated.')}</small>
</aside>
<script nonce="${nonce}" src="${resource('gallery.js')}"></script></body></html>`
}
