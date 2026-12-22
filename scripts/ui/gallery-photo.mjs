import { Buffer } from 'node:buffer'

// An APP1 segment with a little-endian camera IFD and an EXIF sub-IFD.
// Keep the original JPEG pixels and avoid relying on personal camera files.
export function withCameraExif(jpeg) {
  const block = Buffer.alloc(512)
  block.write('II')
  block.writeUInt16LE(42, 2)
  block.writeUInt32LE(8, 4)
  let offset = 256
  function directory(start, entries) {
    block.writeUInt16LE(entries.length, start)
    let cursor = start + 2
    for (const [tag, value] of entries) {
      block.writeUInt16LE(tag, cursor)
      const type = typeof value === 'string'
        ? 2
        : Array.isArray(value)
          ? 5
          : tag === 0x8769
            ? 4
            : 3
      block.writeUInt16LE(type, cursor + 2)
      block.writeUInt32LE(type === 2
        ? value.length + 1
        : 1, cursor + 4)
      block.writeUInt32LE(type === 2 || type === 5
        ? offset
        : value, cursor + 8)
      if (type === 2) {
        block.write(value, offset)
        offset += value.length + 1
        offset += offset % 2
      }
      if (type === 5) {
        block.writeUInt32LE(value[0], offset)
        block.writeUInt32LE(value[1], offset + 4)
        offset += 8
      }
      cursor += 12
    }
  }
  directory(8, [
    [0x010F, 'SONY'],
    [0x0110, 'ILCE-6700'],
    [0x8769, 64],
  ])
  directory(64, [
    [
      0x829A,
      [1, 125],
    ],
    [
      0x829D,
      [28, 10],
    ],
    [0x8822, 3],
    [0x8827, 400],
    [0x9003, '2024:02:15 19:37:34'],
    [0x9207, 3],
    [0x9208, 1],
    [0x9209, 16],
    [
      0x920A,
      [35, 1],
    ],
    [0xA403, 0],
    [0xA405, 52],
    [0xA434, '35mm F1.8'],
  ])
  const header = Buffer.from('ffe10000457869660000', 'hex')
  header.writeUInt16BE(offset + 8, 2)
  return Buffer.concat([
    jpeg.subarray(0, 2),
    header,
    block.subarray(0, offset),
    jpeg.subarray(2),
  ])
}
