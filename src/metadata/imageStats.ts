import type { Settings } from '../core/types'
import { imageSize } from 'image-size'
import { formatSize } from '../core/format'
import { Limiter } from '../core/limiter'
import { withMetadataSource } from './parsing/source'

const reads = new Limiter(4)

function aspectRatio(width: number, height: number): string {
  let a = width
  let b = height
  while (b) { [a, b] = [b, a % b] }
  return `${width / a}:${height / a}`
}

// Explorer requests decorations for visible rows before hover. Bound the work
// per file and never decode pixels or download a whole virtual file for this.
export function imageStats(path: string, units: Settings['units']): Promise<string> {
  return reads.run(async () => {
    try {
      const limit = /\.jp(?:eg?|g)$/i.test(path)
        ? 128 * 1024
        : 4096
      const header = await withMetadataSource(path, source => source.read(0, Math.min(source.size, limit)))
      const { width, height, type } = imageSize(header)
      const pixels = width * height
      if (!type || !Number.isInteger(width) || !Number.isInteger(height) || !Number.isSafeInteger(pixels * 4) || width <= 0 || height <= 0) { return '' }
      const mp = pixels >= 1_000_000
        ? ` · ${Number((pixels / 1_000_000).toFixed(1))} MP`
        : ''
      const format = type === 'jpg'
        ? 'JPEG'
        : type.toUpperCase()
      return `\nImage: ${format} · ${width} × ${height} px · ${aspectRatio(width, height)}${mp}\nDecoded (RGBA): ≈ ${formatSize(pixels * 4, units)}`
    }
    catch {
      // Invalid, unsupported or unusually long headers still get a size tooltip.
      return ''
    }
  })
}
