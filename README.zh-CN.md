<p align="center">
  <img src="images/icon.png" width="96" height="96" alt="Asset Meter 标志">
</p>

<h1 align="center">Asset Meter</h1>

<p align="center">
  <a href="https://github.com/zyyv/asset-meter/blob/main/README.md">English</a> ·
  <a href="https://github.com/zyyv/asset-meter/issues">问题反馈</a> ·
  <a href="https://github.com/zyyv/asset-meter/blob/main/LICENSE">MIT</a>
</p>

在 VS Code 桌面版 1.90+ 中找出占空间的文件和文件夹，预览图片，压缩 JPEG、PNG 和 WebP。

## 快速开始

1. 从 [Releases](https://github.com/zyyv/asset-meter/releases) 下载 `.vsix` 或[本地打包](https://github.com/zyyv/asset-meter/blob/main/docs/PUBLISHING.md#local-package)，在 VS Code 中选择 **扩展 → ⋯ → 从 VSIX 安装…**。
2. 打开工作区，展开 **资源管理器 → Asset Meter**，即可查看文件大小、文件夹总大小和文件数量，无需安装补丁。
3. 右键图片或文件夹，选择 **在 Asset Meter 中打开**，浏览同目录图片并查看元数据。

## 图片压缩

- 选中一张或多张图片，右键选择 **压缩图片**。副本保存在原图旁，例如 `photo.compressed.jpg`。
- 右键文件夹，选择 **压缩文件夹中的图片**，可批量处理该目录及其子目录中的图片。
- 如需先对比再保存，在命令面板运行 **Asset Meter: 对比压缩效果…**，可并排查看或拖动滑块对比。

默认使用 [jSquash](https://github.com/jamsinclair/jSquash) 在本地压缩。选择 [TinyPNG](https://tinypng.com/developers) 会上传所选图片并消耗 API 额度。扩展不采集遥测数据。

## 显示哪些文件？

点击 **Asset Meter** 面板的齿轮即可调整匹配规则。将 `assetMeter.include` 设为 `["**/*"]` 可显示所有未排除的文件和文件夹。文件夹总大小不受 `include` 限制，但会跳过 `assetMeter.exclude` 排除的内容。

## 原生资源管理器补丁（可选）

VS Code 自带的文件树默认显示简短标记，悬停可查看精确大小。如需在文件名旁显示完整大小，运行 **Asset Meter: 安装或重新应用原生资源管理器补丁**，然后重载窗口。

> **补丁会修改三个 VS Code 程序文件**，可能触发安装损坏警告。更新 VS Code 后可能需要重新应用补丁。
>
> **卸载扩展前**，请先运行 **Asset Meter: 还原原生资源管理器补丁** 并重载窗口。单独卸载扩展不会还原补丁。[查看恢复方法](https://github.com/zyyv/asset-meter/blob/main/docs/PUBLISHING.md#native-patch-recovery)

---

图库图标来自 [Microsoft Codicons](https://github.com/microsoft/vscode-codicons)（[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)）。This software is based in part on the work of the Independent JPEG Group.
