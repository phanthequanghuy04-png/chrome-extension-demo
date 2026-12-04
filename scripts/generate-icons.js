// Generates the extension icons (16/32/48/128px PNG) with pure Node.js —
// no image libraries, no AI images. Draws a simple yellow sticky note
// with a folded corner and three text lines.
import { createWriteStream } from 'node:fs'
import { deflateSync } from 'node:zlib'

// --- Minimal PNG encoder (RGBA, filter 0) ---------------------------------
const CRC_TABLE = []
for (let n = 0; n < 256; n++) {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  CRC_TABLE[n] = c >>> 0
}
function crc32(buf) {
  let c = 0xffffffff
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const typeBuf = Buffer.from(type, 'ascii')
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])))
  return Buffer.concat([len, typeBuf, data, crc])
}
function encodePNG(width, height, rgba) {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // color type RGBA
  const raw = Buffer.alloc(height * (1 + width * 4))
  for (let y = 0; y < height; y++) {
    raw[y * (1 + width * 4)] = 0 // filter: none
    rgba.copy(raw, y * (1 + width * 4) + 1, y * width * 4, (y + 1) * width * 4)
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

// --- Draw the sticky note ---------------------------------------------------
function drawIcon(size) {
  const px = Buffer.alloc(size * size * 4)
  const set = (x, y, r, g, b, a = 255) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return
    const i = (y * size + x) * 4
    px[i] = r; px[i + 1] = g; px[i + 2] = b; px[i + 3] = a
  }
  const m = Math.round(size * 0.08) // margin
  const r = Math.round(size * 0.1) // corner radius
  const fold = Math.round(size * 0.28) // folded corner size
  const note = [255, 213, 79] // amber #FFD54F
  const foldCol = [255, 183, 77] // darker amber #FFB74D
  const line = [66, 66, 66]
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const inRect = x >= m && x < size - m && y >= m && y < size - m
      if (!inRect) continue
      // rounded corners
      const cx = Math.min(Math.max(x, m + r), size - m - r)
      const cy = Math.min(Math.max(y, m + r), size - m - r)
      if ((x - cx) ** 2 + (y - cy) ** 2 > r * r) continue
      // folded top-right corner
      const inFold = x > size - m - fold && y < m + fold && x - (size - m - fold) > y - m
      set(x, y, ...(inFold ? foldCol : note))
    }
  }
  // three text lines
  const lineH = Math.max(1, Math.round(size * 0.045))
  const lineW = size - 2 * m - Math.round(size * 0.14)
  const startX = m + Math.round(size * 0.07)
  const fractions = [0.42, 0.56, 0.7]
  for (let i = 0; i < fractions.length; i++) {
    const y0 = Math.round(size * fractions[i])
    const w = i === 2 ? Math.round(lineW * 0.7) : lineW
    for (let y = y0; y < y0 + lineH; y++) {
      for (let x = startX; x < startX + w; x++) {
        set(x, y, line[0], line[1], line[2])
      }
    }
  }
  return encodePNG(size, size, px)
}

for (const size of [16, 32, 48, 128]) {
  const out = `public/icons/icon${size}.png`
  createWriteStream(out).write(drawIcon(size))
  console.log(`wrote ${out}`)
}
