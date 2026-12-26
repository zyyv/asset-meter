<p align="center">
  <img src="images/icon.png" width="96" height="96" alt="Asset Meter logo">
</p>

<h1 align="center">Asset Meter</h1>

<p align="center">
  <a href="https://github.com/zyyv/asset-meter/blob/main/README.zh-CN.md">简体中文</a> ·
  <a href="https://github.com/zyyv/asset-meter/issues">Report an issue</a> ·
  <a href="https://github.com/zyyv/asset-meter/blob/main/LICENSE">MIT</a>
</p>

Find large files and folders, preview images, and compress JPEG, PNG and WebP in VS Code Desktop 1.90+.

## Quick start

1. Download the `.vsix` from [Releases](https://github.com/zyyv/asset-meter/releases) or [build it locally](https://github.com/zyyv/asset-meter/blob/main/docs/PUBLISHING.md#local-package). In VS Code, choose **Extensions → ⋯ → Install from VSIX…**.
2. Open a workspace and expand **Explorer → Asset Meter** to see file sizes, folder totals and file counts. No patch is required.
3. Right-click an image or folder and choose **Open in Asset Meter** to browse the gallery and inspect image metadata.

## Compress images

- **Save a copy** — Right-click one or more images and choose **Compress Image**. Copies appear beside the originals, e.g. `photo.compressed.jpg`.
- **Compress a folder** — Right-click a folder and choose **Compress Images in Folder** to include subfolders.
- **Compare before saving** — Run **Asset Meter: Compare Compression…** from the Command Palette to check the result side by side or with a slider.

The default compressor, [jSquash](https://github.com/jamsinclair/jSquash), runs locally. If you choose [TinyPNG](https://tinypng.com/developers), it uploads the selected images and uses your API quota. Asset Meter collects no telemetry.

## Which files appear?

Use the gear in the **Asset Meter** view to change matching rules. Set `assetMeter.include` to `["**/*"]` to show all non-excluded files and folders. Folder totals ignore `include` but respect `assetMeter.exclude`.

## Optional Explorer patch

The built-in Explorer shows compact badges by default. Hover for exact sizes. For full inline labels, run **Asset Meter: Install / Reapply Native Explorer Patch** and reload the window.

> **The patch modifies three VS Code program files** and may trigger an installation integrity warning. You may need to reapply it after updates.
>
> **Before uninstalling**, run **Asset Meter: Restore Native Explorer Patch** and reload. Uninstalling alone leaves the patch in place. [Recovery instructions](https://github.com/zyyv/asset-meter/blob/main/docs/PUBLISHING.md#native-patch-recovery)

---

Gallery icons by [Microsoft Codicons](https://github.com/microsoft/vscode-codicons) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). This software is based in part on the work of the Independent JPEG Group.
