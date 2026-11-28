// Generates the extension icons (a glowing bioluminescent blob with an eye) as PNGs, no deps.
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';

const crcTable = new Uint32Array(256).map((_, n) => {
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
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
};

function icon(size) {
  const px = Buffer.alloc((size * 4 + 1) * size);
  const mix = (a, b, t) => a + (b - a) * t;
  for (let y = 0; y < size; y++) {
    px[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size * 2 - 1;
      const v = (y + 0.5) / size * 2 - 1;
      const ang = Math.atan2(v, u);
      const wob = 0.72 + Math.sin(ang * 5) * 0.04 + Math.sin(ang * 3 + 1) * 0.03;
      const r = Math.hypot(u, v * 1.05);
      let R = 0, G = 0, B = 0, A = 0;
      // background rounded square
      const sq = Math.max(Math.abs(u), Math.abs(v));
      if (sq < 0.96) {
        const t = (v + 1) / 2;
        R = mix(10, 4, t); G = mix(22, 8, t); B = mix(44, 20, t); A = 255;
        if (sq > 0.9) A = 255 * (1 - (sq - 0.9) / 0.06);
      }
      // glow
      const glow = Math.max(0, 1 - Math.abs(r - wob) * 5);
      R = mix(R, 92, glow * 0.6); G = mix(G, 255, glow * 0.6); B = mix(B, 200, glow * 0.6);
      if (r < wob) {
        const k = r / wob;
        R = mix(150, 60, k); G = mix(255, 220, k); B = mix(230, 190, k);
        if (k > 0.85) { R = mix(R, 183, (k - 0.85) * 4); B = mix(B, 255, (k - 0.85) * 4); }
        A = 255;
      }
      // eye
      const ex = u - 0.08, ey = v + 0.1;
      const er = Math.hypot(ex, ey);
      if (er < 0.28) { R = 245; G = 252; B = 255; }
      if (Math.hypot(ex - 0.05, ey) < 0.14) { R = 6; G = 8; B = 16; }
      if (Math.hypot(ex - 0.0, ey + 0.07) < 0.045) { R = 255; G = 255; B = 255; }
      const i = y * (size * 4 + 1) + 1 + x * 4;
      px[i] = R; px[i + 1] = G; px[i + 2] = B; px[i + 3] = Math.max(0, Math.min(255, A));
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(px)), chunk('IEND', Buffer.alloc(0))]);
}

mkdirSync('public/icons', { recursive: true });
for (const s of [16, 32, 48, 128]) writeFileSync(`public/icons/icon${s}.png`, icon(s));
console.log('icons written');
