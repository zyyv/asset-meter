<p align="center">
  <img src="images/icon.png" width="96" height="96" alt="Asset Meter logo">
</p>

<h1 align="center">Asset Meter</h1>

<p align="center">Know what your assets weigh. Make your images lighter.</p>

<p align="center">
  <a href="https://github.com/zyyv/asset-meter">GitHub</a> ·
  <a href="https://github.com/zyyv/asset-meter/issues">Report an issue</a> ·
  <a href="https://github.com/zyyv/asset-meter/blob/main/README.zh-CN.md">简体中文</a>
</p>

See file sizes and folder counts where you already work: VS Code's Explorer. Find heavy assets, then compress JPEG, PNG and WebP images with jSquash or TinyPNG and compare before saving.

**VS Code 1.90+ · Desktop extension · Pluggable compression · MIT**

## At a glance

- **Sizes in Explorer.** Full file sizes and folder totals, with optional recursive or direct file counts. Hover over a supported local raster image to see its format, pixel dimensions, aspect ratio, megapixels (from 1 MP) and estimated memory for one decoded RGBA frame.
- **Useful color cues.** Configurable warning, large and critical thresholds on size text; filenames keep their theme and Git colors.
- **Preview before saving.** Compare compressed images side by side or with a slider, at Fit or 100% zoom.
- **Your rules.** Choose include / exclude glob patterns, units and decimal precision. Saved changes refresh sizes automatically.
- **Choose your compressor.** Local jSquash codecs by default, or optional TinyPNG cloud compression with your API key. No telemetry.

```text
▾ assets                         3 files · 7.9 MB
  ▾ images                       2 files · 7.9 MB
      hero.png                              6.3 MB
      texture.jpg                           1.6 MB
    logo.svg                                 39 B
```

> **Full inline labels require an optional native Explorer patch.** VS Code's standard decoration API limits badges to two characters. Without the patch, always mode shows rounded compact badges such as `2K` (no suffix means bytes), or `ⓘ` when the size needs more characters; hover for the exact size. The patch modifies three VS Code program files, can trigger **“Your Code installation appears to be corrupt. Please reinstall.”**, and must be reapplied after editor updates. Read [Integrity warning and recovery](#integrity-warning-and-recovery) before enabling full inline labels.

## Quick start

1. Install the `.vsix` from this project's [GitHub Releases](https://github.com/zyyv/asset-meter/releases), when available, using **Extensions → ⋯ → Install from VSIX…**. To build from source, see [Development](#development).
2. Open a workspace containing an `assets`, `public`, `static`, `images`, `img`, `media` or `fonts` folder. Hover over matching files and folders to see their sizes.
3. For full inline labels, first read [Integrity warning and recovery](#integrity-warning-and-recovery), then click **Install Patch** in the first activation notification or run **Asset Meter: Install / Reapply Native Explorer Patch** from the Command Palette and choose **Reload Window**. This step modifies VS Code program files.

Run **Asset Meter: Open Settings** to customize matching rules. An empty folder displays `0 files · 0 B`. Set `assetMeter.include` to `["**/*"]` to decorate every file and folder.

## Dedicated asset tree

The **Asset Meter** view in Explorer shows files and folders selected by `assetMeter.include` / `assetMeter.exclude`, keeping their ancestor folders and hiding unrelated branches. It uses your file icon theme, lists folders first with natural name sorting, and groups multiple workspace folders under their own roots. All folders start expanded; use **Collapse All** or individual folder arrows to collapse them.

Full sizes appear beside filenames, with file counts and totals beside folders; hover for exact bytes. Installing or updating the native Explorer patch aligns statistics at the right edge of each row, truncating long filenames first, and colors size text using the same thresholds as Explorer. Filenames, file counts and metadata indicators keep their original colors. Without the patch, full statistics still follow the filename. This view always shows descriptions, independently of `displayMode`. Units, precision, file counts and `colorize` settings are shared with the original Explorer. Folder totals still include all files outside `exclude`, including files hidden from the filtered tree.

Right-click a resource and choose **Delete** in the separate bottom group to remove it. A modal confirmation shows its path and warns when deleting a folder also removes its contents. Deletion requests Trash where supported; other filesystem providers may delete permanently. Cancelling keeps the resource. Workspace roots cannot be deleted from this view.

Hover over a JPEG, PNG, GIF, WebP, AVIF, SVG, ICO or BMP in this view to see an image preview above **Path** and **Size** (including exact bytes). Previews support local and Remote Development files. Other files and virtual filesystem resources show text details; folders also retain their file counts and totals.

Right-click a folder in Explorer or Asset Meter and choose **Open in Asset Meter** to browse images directly inside it. The gallery toolbar’s **Compress** button saves a JPEG, PNG or WebP beside the original using local jSquash compression by default. For example, `photo.jpg` becomes `photo.compressed.jpg`. Existing copies are kept and numbered. The gallery switches to the saved copy. VS Code notifications show progress and the result, for example `6 MB → 1.5 MB · 75.0% smaller`. Copies are kept even when the size does not decrease.

Images with embedded metadata show **`ⓘ`** before their statistics in the Asset Meter view. Their hover includes EXIF, GPS, XMP, IPTC, ICC or PNG text fields. Right-click an image in either Explorer or Asset Meter and choose **Open in Asset Meter** to browse the folder in a modal over the current workbench. Press **Esc** to dismiss it. When modal editors are unavailable or disabled, the gallery opens in a regular tab. Use thumbnails or the arrow keys to switch images, scroll to zoom continuously around the pointer between 10% and 800%, and drag to pan. The zoom buttons use fixed steps. Click the percentage to reset to 100%. Fit to window can go below 10% for large images. The sidebar button toggles image details. Expand Image, EXIF · Camera & exposure, GPS location or Metadata to inspect the file. Hover over the folder to see the full path, or use the copy button beside the filename. Hovers separate basic information with a centered `--------   MetaData   --------` heading, followed by key/value rows for camera/lens, shooting parameters, capture time and dimensions. Path, Size and metadata use the normal tooltip font in a borderless two-column layout: muted keys align left, values align right, with a visible gap. Each key has a muted built-in Codicon 4px before its text. Keys and values share a first-line text baseline in one flat layout, with no additional icon dependency or image download. Keys start beside the first line of wrapped values; metadata groups are separated by a blank line. Dates, dimensions, focal lengths, color and GPS values are formatted for readability; unrated values, normal orientation, firmware and duplicate dates are omitted from the summary. The gallery groups the same formatted values in collapsible sections. Both omit the entire Metadata section when no valid data is available. EXIF retains common shooting information, filtering out version numbers, internal structures, calibration data and binary blocks. Identical fields are displayed once. Unsupported formats retain basic details; image rendering depends on the editor's format support.

Metadata is parsed on demand with `exifr` in a separate worker, independently of size scans. Hovers and Markdown previews share a 256-resource LRU cache and deduplicate concurrent requests, including cached empty and failed results. File changes, deletes, renames and manual refreshes invalidate the cache. One reusable worker processes jobs serially, with a 10-second timeout and a 15-second idle shutdown. Local files use segment reads; remote and virtual files are limited to 32 MiB. PNG / WebP metadata segments are limited to 8 MiB; PNG decompression also shares an 8 MiB total budget. Large values are abbreviated, and hovers show a photo summary with up to four additional fields; the full preview uses the same cached data.

For module responsibilities and extension points, see the [Metadata module notes](src/metadata/README.md).

Use **Refresh**, **Collapse All** and **Settings** in the view toolbar. Saves, creates, deletes, renames and rule changes refresh it automatically. Right-click a resource to reveal it in the original Explorer or diagnose matching. Local macOS workspaces also offer **Reveal in Finder**, opening the containing folder with the resource selected. JPEG / PNG / WebP images offer the existing compression workflow. An empty view links to matching settings.

Right-click a resource in the Asset Meter view to find a separate copy group: **Copy Relative Path** copies the path relative to its workspace folder, and **Copy Absolute Path** copies the full filesystem path. Both work for files and folders. JPEG, PNG, GIF, WebP, AVIF, SVG, ICO and BMP also offer **Copy Image**, copying the image as PNG for pasting into other apps, preserving transparency; animated images copy one frame. Image copying briefly opens a copying tab and closes it after the clipboard write succeeds. Successful copies show a confirmation; failures show an error. File opening follows VS Code's single-click or double-click opening setting.

Click an SVG in Explorer or the Asset Meter view to open editable source on the left and an image preview on the right. The preview follows unsaved edits and reuses the same pane when switching SVGs. In Settings, **Asset Meter: Svg Open Mode** offers **Both** (default), **Image** and **Code**. Image shows the preview alone; Code uses the text editor alone. SVGs opened in a diff editor are left in the diff view.

## Compress images

Use the compression icon in the gallery or built-in image preview, or right-click one or more images in Explorer or Asset Meter and choose **Compress Image**. One click saves new copies beside the originals using your settings. Defaults are local jSquash, original format and quality 75.

To review the result before saving, run **Asset Meter: Compare Compression…** from the Command Palette.

1. Choose a compression plugin from the picker: **jSquash** runs locally; **TinyPNG** uploads the image to its API. In the comparison, use the **Plugin** dropdown and **Compress Again** to try another plugin.
2. Inspect the original and compressed sizes, savings, and image comparison. Switch between side by side and slider views, or inspect at 100% zoom.
3. Click **Save Result…**, then choose **Save As** or **Overwrite Original**, with **Allow Once** or **Always Allow**.
4. Choose **Discard** to close without saving. A successful save refreshes Explorer sizes.

**Save As** suggests `name.compressed.ext` and confirms before replacing an existing destination. **Overwrite Original** refuses to replace a source that changed after compression or has unsaved edits. **Always Allow** remembers the save action in User Settings; each comparison still waits for **Save Result…**. Reset `assetMeter.compression.saveBehavior` to `"ask"` to revoke that permission.

| Format | jSquash codec | Behavior |
| --- | --- | --- |
| JPEG (`.jpg`, `.jpeg`, `.jpe`) | MozJPEG | Lossy; configurable quality |
| PNG | Oxipng | Lossless; quality setting does not apply |
| WebP | libwebp | Lossy; configurable quality |

By default, compression preserves the format and dimensions, applying JPEG orientation to the pixels. Metadata preservation is not guaranteed. Animated PNG/WebP, inputs larger than 50 MiB and images above 40 million pixels are rejected. If the result is not smaller, saving from the comparison is disabled. jSquash runs in a cancellable worker using locally bundled [codecs](https://github.com/jamsinclair/jSquash). TinyPNG supports the same three formats and chooses compression quality automatically.

Open the gear in the Asset Meter view and select **Compression**. jSquash shows format and quality controls. Choose **TinyPNG**, then **Set key…** to enter an [API key](https://tinypng.com/developers). New keys use VS Code SecretStorage. Legacy plaintext keys in user settings remain readable and are not deleted automatically. TinyPNG uploads images, uses your API quota, chooses quality automatically and preserves the source format.

Failed API calls show an error and leave the original unchanged. A failed **Compress Again** keeps the previous successful result and restores the controls. Retry manually or choose another plugin; requests are not automatically retried. Saving stays disabled until both comparison images decode successfully, so undecodable output cannot be saved through the comparison.

Other extensions can register compressors through `await vscode.extensions.getExtension('zyyv.asset-meter').activate()`, then call `api.registerCompressionPlugin(plugin)` and add the returned disposable to their subscriptions. Plugins implement `CompressionPlugin` in `src/compression/plugins.ts`: an ID, label, description, supported formats, `describe(input)`, and `compress(input, context)` returning `{ result: Promise<Uint8Array>, cancel() }`. The picker and comparison dropdown discover registered plugins automatically. Plugins own their settings and encoding; the shared flow validates inputs and outputs, displays the comparison, and handles saving.

## Batch compression, format conversion and quality

Right-click a folder in Explorer or Asset Meter and choose **Compress Images in Folder**. It scans subfolders for JPEG, PNG and WebP files, skipping symbolic links, workspace exclusions and generated `.compressed` copies. Notifications show cancellable progress and total size changes for saved images, or a notice if no images qualify.

For one-off options, run **Asset Meter: Compress / Convert Images With Options…** from the Command Palette and select your files.

1. Choose the output format: **JPEG**, **PNG**, **WebP**, or **Keep original format** (default).
2. Choose a compatible plugin. **jSquash** supports local conversion between JPEG, PNG and WebP. PNG/WebP preserve transparency; JPEG composites transparent pixels onto white. JPEG orientation is applied to the pixels. TinyPNG is available when preserving formats.
3. For JPEG/WebP with a configurable plugin, enter **quality from 1 to 100** (initially the configured value, default 75). PNG uses lossless encoding; automatic providers such as TinyPNG choose their own quality.
4. Follow the cancellable notification progress bar. It shows completed/total images and saved, skipped and failed counts. **Show Logs** opens the Asset Meter Output log with batch IDs, paths, sizes, durations and errors.

Results are saved beside each source with the selected extension, such as `name.compressed.jpg`, `name.compressed.png` or `name.compressed.webp`. Existing outputs are preserved with numbered names such as `name.compressed-2.webp`; sources are never overwritten by this command. Batch processing saves copies directly, without opening a comparison for each image. Same-format results that are not smaller are skipped; explicit format conversions are saved even if larger. A failed image does not stop the remaining images. Cancellation stops queued and active encoding work; already saved copies remain.

Previews and batches share a FIFO task pool with **2 simultaneous tasks** by default (at most 4, leaving one CPU available when possible). Local encoding runs in separate workers. A slot covers reading, encoding and saving, so queued images do not consume image-buffer memory. Large selections are queued in batches of **50**. Configure `assetMeter.compression.concurrency` (1–4; reload after changing) and `assetMeter.compression.batchSize` (1–200). Existing input size, pixel and animation limits apply.

Compression plugins can optionally declare `outputFormats` for conversion, read `input.outputFormat`, and declare `quality: "automatic"` when manual quality does not apply; plugins without that property continue preserving the source format. All outputs are validated against the requested format.

## Configuration

Open **Settings → Extensions → Asset Meter**, or add this example to `.vscode/settings.json`:

```json
{
  "assetMeter.displayMode": "always",
  "assetMeter.svgOpenMode": "both",
  "assetMeter.include": ["**/*.{jpg,jpeg,png,svg,webp,woff2}", "**/{assets,public,images,fonts}"],
  "assetMeter.exclude": ["**/.git/**", "**/node_modules/**", "**/.svn/**", "**/.hg/**", "**/{dist,build,out,coverage,.next,.nuxt,.output,.svelte-kit,.vercel,.astro}/**", "**/.DS_Store"],
  "assetMeter.showFileCount": true,
  "assetMeter.fileCountMode": "recursive",
  "assetMeter.units": "decimal",
  "assetMeter.compression.plugin": "jsquash",
  "assetMeter.compression.quality": 75
}
```

Configured arrays **replace** the defaults. Matching uses [picomatch](https://github.com/micromatch/picomatch), relative to each workspace folder, with case-insensitive matching and dotfiles enabled. Matching paths does not read the filesystem. Exclusions are independent of `.gitignore` and `files.exclude`.

`assetMeter.include` uses glob patterns such as `["**/*.{png,tar.gz}"]` for file formats and `["**/{assets,images}"]` for folder names. A directory pattern selects that directory itself; add `/**` to select its descendants as well. For example, `assets/**` selects `assets` and everything inside it.

| Setting | Default | Description |
| --- | --- | --- |
| `assetMeter.language` | `auto` | Use the VS Code language, English (`en`) or Simplified Chinese (`zh-CN`) for the gallery, compression UI and prompts. Native commands and settings follow VS Code. |
| `assetMeter.enabled` | `true` | Enable size calculations and decorations. |
| `assetMeter.svgOpenMode` | `"both"` | **Both**: editable source and live image preview side by side. **Image** (`"image"`): preview only. **Code** (`"code"`): source only. Applies to Explorer and the Asset Meter view. |
| `assetMeter.displayMode` | `"always"` | Keep labels visible, with compact badges or `ⓘ` without the patch. `"hover"` shows full counts and sizes on row hover with the patch, or tooltips without it. |
| `assetMeter.include` | Common asset formats and folders | Workspace-relative glob patterns for files and folders; supports `**`, `*`, braces, extglobs and negated patterns. `"**/*"` matches all resources; `[]` hides decorations. Does not limit folder totals. |
| `assetMeter.exclude` | VCS, dependencies, build outputs, `.DS_Store` | Workspace-relative glob patterns. Matching resources and their descendants are excluded from decorations and totals. |
| `assetMeter.showFileCount` | `true` | Show the file count before folder size. |
| `assetMeter.fileCountMode` | `"recursive"` | Count all descendants; `"direct"` counts immediate child files. Sizes always include descendants. |
| `assetMeter.units` | `"decimal"` | Base 1000: KB / MB / GB. `"binary"` uses KiB / MiB / GiB. |
| `assetMeter.decimalPlaces` | `1` | Size precision, from 0 to 3 decimal places. |
| `assetMeter.colorize` | `true` | Color the trailing inline size by severity. |
| `assetMeter.fileColorThresholdsMiB` | `[0.25, 1, 5]` | Yellow, orange and red file thresholds. Values are sorted. |
| `assetMeter.folderColorThresholdsMiB` | `[10, 50, 100]` | Yellow, orange and red folder thresholds. Values are sorted. |
| `assetMeter.refreshDelay` | `400` | Batch filesystem events for 100–5000 milliseconds. |
| `assetMeter.compression.plugin` | `"jsquash"` | One-click plugin ID in User Settings. Choosing `tinypng` uploads images and uses API quota. |
| `assetMeter.compression.outputFormat` | `"original"` | Preserve the format or automatically convert to `jpeg`, `png` or `webp`. JPEG fills transparent areas with white. |
| `assetMeter.compression.quality` | `75` | jSquash JPEG/WebP quality from 1 to 100. jSquash PNG is lossless; TinyPNG ignores this setting. |
| `assetMeter.compression.saveBehavior` | `"ask"` | `"ask"`, `"saveAs"` or `"overwrite"`. Only User Settings can grant remembered save permission. |

Default file pattern: `**/*.{jpg,jpeg,png,gif,webp,avif,svg,ico,bmp,heic,mp4,webm,mov,mp3,wav,ogg,woff,woff2,ttf,otf,pdf,zip}`.

Default folder pattern: `**/{assets,public,static,images,img,media,fonts}`. Matching a folder does not automatically decorate its subfolders.

Default exclusions: `**/.git/**`, `**/node_modules/**`, `**/.svn/**`, `**/.hg/**`, `**/{dist,build,out,coverage,.next,.nuxt,.output,.svelte-kit,.vercel,.astro}/**`, `**/.DS_Store`.

### Size colors

Thresholds use MiB (1,048,576 bytes), independently of display units. Defaults:

| Size text | Files | Folders |
| --- | --- | --- |
| Neutral | Below 256 KiB | Below 10 MiB |
| Yellow | At least 256 KiB | At least 10 MiB |
| Orange | At least 1 MiB | At least 50 MiB |
| Red | At least 5 MiB | At least 100 MiB |

Customize `assetMeter.sizeWarning`, `assetMeter.sizeLarge` and `assetMeter.sizeCritical` in `workbench.colorCustomizations`. Set `assetMeter.colorize` to `false` to use neutral size text.

## Commands

| Command Palette entry | Action |
| --- | --- |
| **Asset Meter: Refresh Sizes** | Recalculate sizes and folder totals. |
| **Asset Meter: Toggle Always / Hover** | Toggle always-visible labels and labels shown on row hover. |
| **Asset Meter: Open Settings** | Open this extension's settings. |
| **Asset Meter: Compress Images in Folder** | Recursively compress images and save copies beside each original. |
| **Asset Meter: Show Logs** | Open the Asset Meter log in the Output panel. |
| **Asset Meter: Diagnose File Matching** | Log matching reasons, effective configuration, sizes and patch status for a resource. |
| **Asset Meter: Compress Image** | Save compressed copies using your settings. |
| **Asset Meter: Compare Compression…** | Review the result before saving. |
| **Asset Meter: Install / Reapply Native Explorer Patch** | Install, upgrade or reapply the optional patch. |
| **Asset Meter: Restore Native Explorer Patch** | Restore the original desktop program files. |

## Logs and matching diagnostics

Run **Asset Meter: Show Logs**, or select **Asset Meter** in **View → Output**. Info logs cover activation, workspaces, effective matching settings, patch status, refreshes and filesystem errors. File contents and TinyPNG API keys are never logged.

Right-click a resource and run **Diagnose File Matching** to log its workspace path, match or skip reason, effective rules and measured bytes/counts. From the command palette it uses the active text file, or asks you to select a file/folder. It also reports missing patches, pending reloads and disabled `explorer.decorations.badges`. For per-resource automatic logs, run **Developer: Set Log Level... → Asset Meter → Debug**, then **Asset Meter: Refresh Sizes**. Restore Info after troubleshooting.

## Native Explorer patch

The patch expands the decoration badge limit for this extension and renders counts and sizes in the existing Explorer tree. Before changing three desktop program files, it creates backups and a SHA-256 manifest in `resources/app/.asset-meter-native-patch`:

```text
out/vs/workbench/api/node/extensionHostProcess.js
out/vs/workbench/workbench.desktop.main.js
out/vs/workbench/workbench.desktop.main.css
```

Run **Asset Meter: Install / Reapply Native Explorer Patch**, then reload. This requires write permission to the application directory. Integrity checks and code signatures are not disabled. Tooltips and compression remain available without the patch.

Unsupported editor code layouts are rejected before writing. The minimum API version does not guarantee patch compatibility with every VS Code release or derivative. Reapply after editor updates.

### Integrity warning and recovery

> [!WARNING]
> **Installing the native patch can trigger this VS Code integrity warning:**
>
> `Your Code installation appears to be corrupt. Please reinstall.`
>
> The patch changes the three program files listed above, so their checksums differ from the official values. VS Code detects these changes and may mark the installation as **Unsupported**. See the [official VS Code explanation](https://code.visualstudio.com/docs/supporting/faq#_installation-appears-to-be-corrupt-unsupported).
>
> **To resolve it, remove the patch and restore the original program files:**
>
> 1. Run **Asset Meter: Restore Native Explorer Patch** from the Command Palette.
> 2. Choose **Reload Window**.
>
> **Restoring the originals disables the full inline sizes and file counts provided by the patch.** Hover tooltips and image compression remain available. If restoration is refused or the warning persists after reloading, reinstall VS Code following the official guidance linked above.
>
> **Restore the patch before uninstalling the extension; uninstalling alone does not restore program files.**

Restoration verifies program files and backups before writing, and refuses to overwrite files changed by an editor update or another tool. Original backups remain available. See [recovery commands](https://github.com/zyyv/asset-meter/blob/main/docs/PUBLISHING.md#native-patch-recovery) if the extension is already uninstalled.

## Totals and compatibility

Folder totals include **all non-excluded descendant files**, regardless of the `include` patterns selecting decorations. Sizes reflect saved file bytes, not allocated disk blocks. Symbolic links are skipped. Unreadable items produce partial totals marked with `≥` and an explanation in the tooltip.

Results are calculated on demand, sharing cached file stats and subtree totals across requests, with up to 10,000 resource entries and 16 concurrent filesystem operations. After saves, additions, deletions and renames, workspace watchers update affected branches and cached ancestors before refreshing Explorer. Unchanged child contributions are reused; evicted branches are rebuilt when needed. Run **Asset Meter: Refresh Sizes** if an external change is missed.

| Situation | What to check |
| --- | --- |
| Only compact badges, `ⓘ` or tooltips appear | Reapply the patch for full inline labels, reload and enable `explorer.decorations.badges`. In `"hover"` mode, move the pointer over the Explorer row to reveal its label. |
| No size for an item | Check matching rules, exclusions, `assetMeter.enabled` and symbolic links. |
| Remote SSH, WSL or Dev Containers | Calculations use the workspace extension host. Inline labels require access to local desktop program files; do not assume patch support in remote sessions. |
| Virtual workspace | Totals depend on the filesystem provider's stat, enumeration and watch support. |
| Browser / vscode.dev | Not supported; this extension requires a Node.js extension host and WebAssembly workers. |

## Privacy and licensing

No telemetry is collected. jSquash processes images locally without uploads or external network requests. Choosing TinyPNG uploads the selected image to `api.tinify.com` over HTTPS using your API key. Registered plugins may use other services; check their descriptions. In remote workspaces, processing and API requests happen on the workspace extension host.

Asset Meter is [MIT licensed](https://github.com/zyyv/asset-meter/blob/main/LICENSE).

## Credits

Asset Meter uses the following projects and services:

- [picomatch](https://github.com/micromatch/picomatch) — file and folder glob matching.
- [jSquash](https://github.com/jamsinclair/jSquash), derived from [Squoosh](https://github.com/GoogleChromeLabs/squoosh) — local WebAssembly image codecs.
- [MozJPEG](https://github.com/mozilla/mozjpeg) and [libjpeg-turbo](https://github.com/libjpeg-turbo/libjpeg-turbo) — JPEG encoding and decoding.
- [libwebp](https://chromium.googlesource.com/webm/libwebp/) and [Oxipng](https://github.com/oxipng/oxipng) — WebP codecs and lossless PNG optimization.
- [TinyPNG](https://tinypng.com/developers) — optional cloud image compression.

This software is based in part on the work of the Independent JPEG Group.

Bundled dependencies retain their own licenses. The VSIX includes complete upstream license texts and notices in `dist/codecs/LICENSE*` and `dist/licenses/LICENSE*`.

## Development

Use Node.js 24+ and the pnpm version in `package.json`:

```sh
pnpm install --frozen-lockfile
pnpm lint
pnpm test
pnpm package
```

`pnpm test` builds the extension and runs the core, native patch and compression tests with Vitest. After a build, use `pnpm exec vitest run` to rerun tests or `pnpm exec vitest` to watch them. Use `pnpm lint --fix` to fix lint issues.

`pnpm package` typechecks and builds through the `vscode:prepublish` hook, then writes `asset-meter-<version>.vsix` in the repository root. Install it from the Extensions menu. Press **F5** to launch the example workspace in an Extension Development Host.

For desktop integration and UI checks, use a disposable VS Code installation:

```sh
VSCODE_EXECUTABLE_PATH="/path/to/test/Code" pnpm test:integration
VSCODE_EXECUTABLE_PATH="/path/to/patched/test/Code" pnpm test:ui
VSCODE_EXECUTABLE_PATH="/path/to/test/Code" pnpm test:assets:ui
ASSET_METER_EXPECT_RIGHT_ALIGNED=1 VSCODE_EXECUTABLE_PATH="/path/to/patched/test/Code" pnpm test:assets:ui
VSCODE_EXECUTABLE_PATH="/path/to/test/Code" pnpm test:compression:ui
```

Without an executable path, integration tests download VS Code 1.90.2. UI checks use temporary profiles and workspaces; native patch checks must target a disposable application copy.

After configuring the publishers and the `VSCE_TOKEN` and `OVSX_TOKEN` repository secrets in the [publishing guide](https://github.com/zyyv/asset-meter/blob/main/docs/PUBLISHING.md), commit your changes and run `pnpm release`. Choose a version in bumpp; it updates `package.json`, commits and pushes a `v*` tag. GitHub Actions checks and packages the extension, publishes the same VSIX to Visual Studio Marketplace and Open VSX, and creates a GitHub Release with generated notes and the VSIX attached. Maintain `CHANGELOG.md` manually when needed. Contributions and reproducible bug reports are welcome in [GitHub Issues](https://github.com/zyyv/asset-meter/issues).

Gallery icons by [Microsoft Codicons](https://github.com/microsoft/vscode-codicons), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
