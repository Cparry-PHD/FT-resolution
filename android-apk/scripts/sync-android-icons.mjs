import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

/**
 * Generates razor-sharp native Android mipmap launcher icons (legacy, round,
 * and adaptive foreground + background color) directly into android/app/src/main/res.
 * Zero external image dependencies.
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
  ihdr[8] = 8;
  ihdr[9] = 6;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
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

/**
 * mode: 'legacy' (rounded square), 'round' (circle), 'foreground' (transparent bg + adaptive safe zone)
 */
function renderPillarsAndroidIcon(size, mode) {
  const rgba = Buffer.alloc(size * size * 4);
  const pad =
    mode === 'foreground' ? size * 0.24 : mode === 'round' ? size * 0.14 : size * 0.11;
  const inner = size - pad * 2;

  const pillarWidth = inner * 0.19;
  const gap = inner * 0.085;
  const totalW = pillarWidth * 3 + gap * 2;
  const startX = (size - totalW) / 2;
  const baseLineY = pad + inner * 0.82;
  const cornerR = pillarWidth * 0.34;

  const pillars = [
    {
      x: startX + pillarWidth * 0.5,
      height: inner * 0.52,
      topColor: [52, 211, 153],
      botColor: [16, 185, 129],
    },
    {
      x: startX + pillarWidth * 1.5 + gap,
      height: inner * 0.68,
      topColor: [129, 140, 248],
      botColor: [99, 102, 241],
    },
    {
      x: startX + pillarWidth * 2.5 + gap * 2,
      height: inner * 0.58,
      topColor: [251, 191, 36],
      botColor: [245, 158, 11],
    },
  ];

  const baseW = totalW + inner * 0.08;
  const baseH = inner * 0.075;
  const baseCy = baseLineY + baseH * 0.95;

  for (let y = 0; y < size; y++) {
    const ny = y / (size - 1);
    for (let x = 0; x < size; x++) {
      const nx = x / (size - 1);
      const idx = (y * size + x) * 4;

      if (mode !== 'foreground') {
        const dist = Math.hypot(nx - 0.5, ny - 0.35);
        const bgT = clamp(dist * 1.15, 0, 1);
        const bgR = Math.round(mix(30, 15, bgT));
        const bgG = Math.round(mix(41, 23, bgT));
        const bgB = Math.round(mix(59, 42, bgT));

        let maskSdf;
        if (mode === 'round') {
          maskSdf = Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) - size * 0.47;
        } else {
          maskSdf = roundedRectSdf(
            x + 0.5,
            y + 0.5,
            size / 2,
            size / 2,
            size * 0.46,
            size * 0.46,
            size * 0.2
          );
        }
        const bgAlpha = clamp(0.5 - maskSdf, 0, 1);
        rgba[idx] = bgR;
        rgba[idx + 1] = bgG;
        rgba[idx + 2] = bgB;
        rgba[idx + 3] = Math.round(bgAlpha * 255);
      }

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
        blendPixel(rgba, idx, 226, 232, 240, clamp(0.5 - pedSdf, 0, 1) * 0.92);
      }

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
          blendPixel(
            rgba,
            idx,
            mix(p.topColor[0], p.botColor[0], pyT),
            mix(p.topColor[1], p.botColor[1], pyT),
            mix(p.topColor[2], p.botColor[2], pyT),
            cov
          );
        }
      }
    }
  }

  return encodePng(size, size, rgba);
}

const resDir = path.resolve('android', 'app', 'src', 'main', 'res');
if (!fs.existsSync(resDir)) {
  console.error(`Android res directory not found at ${resDir}. Run "npx cap add android" first.`);
  process.exit(1);
}

const densities = [
  { dir: 'mipmap-mdpi', legacy: 48, fg: 108 },
  { dir: 'mipmap-hdpi', legacy: 72, fg: 162 },
  { dir: 'mipmap-xhdpi', legacy: 96, fg: 216 },
  { dir: 'mipmap-xxhdpi', legacy: 144, fg: 324 },
  { dir: 'mipmap-xxxhdpi', legacy: 192, fg: 432 },
];

for (const d of densities) {
  const out = path.join(resDir, d.dir);
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(
    path.join(out, 'ic_launcher.png'),
    renderPillarsAndroidIcon(d.legacy, 'legacy')
  );
  fs.writeFileSync(
    path.join(out, 'ic_launcher_round.png'),
    renderPillarsAndroidIcon(d.legacy, 'round')
  );
  fs.writeFileSync(
    path.join(out, 'ic_launcher_foreground.png'),
    renderPillarsAndroidIcon(d.fg, 'foreground')
  );
}

// Update adaptive icon background color to match Pillars deep slate (#0f172a)
const valuesDir = path.join(resDir, 'values');
fs.mkdirSync(valuesDir, { recursive: true });
fs.writeFileSync(
  path.join(valuesDir, 'ic_launcher_background.xml'),
  `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">#0F172A</color>
</resources>
`
);

console.log('Generated Android launcher & adaptive icons in android/app/src/main/res');
