// Writes the PNG app icons (iPhone needs PNG, not SVG) using only Node built-ins.
// Draws the same Squaddie as public/icon.svg with simple shape tests, 4x4 supersampled.
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
};
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

const rrect = (x, y, w, h, r) => (px, py) => {
  const qx = Math.max(Math.abs(px - (x + w / 2)) - (w / 2 - r), 0);
  const qy = Math.max(Math.abs(py - (y + h / 2)) - (h / 2 - r), 0);
  return Math.hypot(qx, qy) <= r;
};
const ell = (cx, cy, rx, ry) => (px, py) => ((px - cx) / rx) ** 2 + ((py - cy) / ry) ** 2 <= 1;
// smile-ish arcs: a ring segment below center
const arc = (cx, cy, r, w, up) => (px, py) => {
  const d = Math.hypot(px - cx, py - cy);
  return Math.abs(d - r) <= w / 2 && (up ? py < cy - r * 0.35 : py > cy + r * 0.35);
};

// Layers, last wins. Coordinates in the 100x100 icon space. Full-bleed background (iOS rounds corners).
const layers = [
  [() => true, '#2a1b4d'],
  [rrect(6, 36, 14, 34, 5), '#ff5fa2'],
  [rrect(80, 36, 14, 34, 5), '#ff5fa2'],
  [rrect(14, 47, 72, 11, 5.5), '#b9a7ff'],
  [ell(50, 54, 24, 24), '#ffd23f'],
  [ell(37, 60, 4.5, 3), '#ff8fab'],
  [ell(63, 60, 4.5, 3), '#ff8fab'],
  [arc(42, 51.5, 4, 3, true), '#2a1b4d'],
  [arc(58, 51.5, 4, 3, true), '#2a1b4d'],
  [arc(50, 56, 6.5, 3, false), '#2a1b4d'],
].map(([f, c]) => [f, rgb(c)]);

function png(size) {
  const S = 4;
  const raw = Buffer.alloc(size * (size * 3 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 3 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const acc = [0, 0, 0];
      for (let sy = 0; sy < S; sy++) for (let sx = 0; sx < S; sx++) {
        const px = ((x + (sx + 0.5) / S) / size) * 100;
        const py = ((y + (sy + 0.5) / S) / size) * 100;
        let col = layers[0][1];
        for (const [f, c] of layers) if (f(px, py)) col = c;
        for (let k = 0; k < 3; k++) acc[k] += col[k];
      }
      for (let k = 0; k < 3; k++) raw[y * (size * 3 + 1) + 1 + x * 3 + k] = Math.round(acc[k] / (S * S));
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 2; // 8-bit RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0)),
  ]);
}

for (const s of [180, 192, 512]) writeFileSync(`public/icon-${s}.png`, png(s));
console.log('icons: public/icon-180.png, icon-192.png, icon-512.png');
