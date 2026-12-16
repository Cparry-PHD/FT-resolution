import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

/**
 * Pure-Node deterministic PNG generator for Pillars PWA icons.
 * Renders a crisp dark slate rounded background with three stylized vertical pillar bars:
 * Emerald (Physical), Indigo (Mental), and Amber (Spiritual), with anti-aliased edges.
 */

const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter None
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', idat),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function mix(a, b, t) {
  return a + (b - a) * t;
}

function roundedRectSdf(px, py, cx, cy, halfW, halfH, radius) {
  const dx = Math.abs(px - cx) - (halfW - radius);
  const dy = Math.abs(py - cy) - (halfH - radius);
  const outside = Math.hypot(Math.max(dx, 0), Math.max(dy, 0));
  const inside = Math.min(Math.max(dx, dy), 0);
  return outside + inside - radius;
}

function blendPixel(buf, idx, r, g, b, alpha) {
  if (alpha <= 0) return;
  const a = clamp(alpha, 0, 1);
  const dstR = buf[idx];
  const dstG = buf[idx + 1];
  const dstB = buf[idx + 2];
  const dstA = buf[idx + 3] / 255;
  const outA = a + dstA * (1 - a);
  if (outA <= 0) return;
  buf[idx] = Math.round((r * a + dstR * dstA * (1 - a)) / outA);
  buf[idx + 1] = Math.round((g * a + dstG * dstA * (1 - a)) / outA);
  buf[idx + 2] = Math.round((b * a + dstB * dstA * (1 - a)) / outA);
  buf[idx + 3] = Math.round(outA * 255);
}

function renderIcon(size, { maskable = false, opaque = true } = {}) {
  const rgba = Buffer.alloc(size * size * 4);
  const pad = maskable ? size * 0.16 : size * 0.08;
  const inner = size - pad * 2;

  // Base geometry in normalized [0..1] inside inner box
  const pillarWidth = inner * 0.19;
  const gap = inner * 0.085;
  const totalW = pillarWidth * 3 + gap * 2;
  const startX = (size - totalW) / 2;
  const baseLineY = pad + inner * 0.82;
  const cornerR = pillarWidth * 0.34;

  const pillars = [
    // Physical - Emerald
    {
      x: startX + pillarWidth * 0.5,
      height: inner * 0.52,
      topColor: [52, 211, 153],
      botColor: [16, 185, 129],
    },
    // Mental - Indigo (tallest center pillar)
    {
      x: startX + pillarWidth * 1.5 + gap,
      height: inner * 0.68,
      topColor: [129, 140, 248],
      botColor: [99, 102, 241],
    },
    // Spiritual - Amber
    {
      x: startX + pillarWidth * 2.5 + gap * 2,
      height: inner * 0.58,
      topColor: [251, 191, 36],
      botColor: [245, 158, 11],
    },
  ];

  // Pedestal bar under the 3 pillars
  const baseW = totalW + inner * 0.08;
  const baseH = inner * 0.075;
  const baseCy = baseLineY + baseH * 0.95;

  for (let y = 0; y < size; y++) {
    const ny = y / (size - 1);
    for (let x = 0; x < size; x++) {
      const nx = x / (size - 1);
      const idx = (y * size + x) * 4;

      // Rich deep slate radial-ish gradient background
      const dist = Math.hypot(nx - 0.5, ny - 0.35);
      const bgT = clamp(dist * 1.15, 0, 1);
      const bgR = Math.round(mix(30, 15, bgT));
      const bgG = Math.round(mix(41, 23, bgT));
      const bgB = Math.round(mix(59, 42, bgT));

      let bgAlpha = 1;
      if (!opaque) {
        const bgSdf = roundedRectSdf(
          x + 0.5,
          y + 0.5,
          size / 2,
          size / 2,
          size * 0.48,
          size * 0.48,
          size * 0.22
        );
        bgAlpha = clamp(0.5 - bgSdf, 0, 1);
      }

      rgba[idx] = bgR;
      rgba[idx + 1] = bgG;
      rgba[idx + 2] = bgB;
      rgba[idx + 3] = Math.round(bgAlpha * 255);

      // Subtle top ring highlight
      if (!maskable && opaque) {
        const ringSdf = Math.abs(
          roundedRectSdf(
            x + 0.5,
            y + 0.5,
            size / 2,
            size / 2,
            size * 0.46,
            size * 0.46,
            size * 0.2
          )
        );
        if (ringSdf < 1.5) {
          blendPixel(rgba, idx, 148, 163, 184, (1.5 - ringSdf) * 0.08);
        }
      }

      // Pedestal bar
      const pedSdf = roundedRectSdf(
        x + 0.5,
        y + 0.5,
        size / 2,
        baseCy,
        baseW / 2,
        baseH / 2,
        baseH / 2
      );
      if (pedSdf < 1) {
        const cov = clamp(0.5 - pedSdf, 0, 1);
        blendPixel(rgba, idx, 226, 232, 240, cov * 0.9);
      }

      // Three pillars
      for (const p of pillars) {
        const cy = baseLineY - p.height / 2;
        const sdf = roundedRectSdf(
          x + 0.5,
          y + 0.5,
          p.x,
          cy,
          pillarWidth / 2,
          p.height / 2,
          cornerR
        );
        if (sdf < 1) {
          const cov = clamp(0.5 - sdf, 0, 1);
          const pyT = clamp((y - (baseLineY - p.height)) / p.height, 0, 1);
          const pr = mix(p.topColor[0], p.botColor[0], pyT);
          const pg = mix(p.topColor[1], p.botColor[1], pyT);
          const pb = mix(p.topColor[2], p.botColor[2], pyT);
          blendPixel(rgba, idx, pr, pg, pb, cov);
        }
      }
    }
  }

  return encodePng(size, size, rgba);
}

const outDir = path.resolve('public', 'icons');
fs.mkdirSync(outDir, { recursive: true });

const targets = [
  { file: 'apple-touch-icon.png', size: 180, opts: { maskable: false, opaque: true } },
  { file: 'icon-192.png', size: 192, opts: { maskable: false, opaque: true } },
  { file: 'icon-512.png', size: 512, opts: { maskable: false, opaque: true } },
  { file: 'icon-512-maskable.png', size: 512, opts: { maskable: true, opaque: true } },
];

for (const t of targets) {
  const png = renderIcon(t.size, t.opts);
  const fullPath = path.join(outDir, t.file);
  fs.writeFileSync(fullPath, png);
  console.log(`Generated ${t.file} (${t.size}x${t.size}, ${png.length} bytes)`);
}
