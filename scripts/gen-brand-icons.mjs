// Regenerates the raster icons from public/brand/logo-mark.svg (STAND-IN mark).
// Run: node scripts/gen-brand-icons.mjs   (uses sharp, already installed with Next)
import sharp from 'sharp';
import { readFileSync, writeFileSync } from 'node:fs';

const svg = readFileSync('public/brand/logo-mark.svg');
const png = (size, pad = 0) =>
  sharp(svg, { density: 384 })
    .resize(size - pad * 2, size - pad * 2)
    .extend({ top: pad, bottom: pad, left: pad, right: pad, background: '#FBF8F3' })
    .png()
    .toBuffer();

writeFileSync('public/icons/icon-192.png', await png(192));
writeFileSync('public/icons/icon-512.png', await png(512));
// maskable: keep the art inside the central 80% safe zone
writeFileSync('public/icons/icon-maskable-512.png', await png(512, 64));
writeFileSync('src/app/apple-icon.png', await png(180));

// favicon.ico: one 32x32 PNG frame inside an ICO container
const f = await png(32);
const head = Buffer.alloc(22);
head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(1, 4);
head[6] = 32; head[7] = 32; head.writeUInt16LE(1, 12); head.writeUInt16LE(32, 14);
head.writeUInt32LE(f.length, 14 + 4); head.writeUInt32LE(22, 18);
writeFileSync('src/app/favicon.ico', Buffer.concat([head, f]));
console.log('icons written');
