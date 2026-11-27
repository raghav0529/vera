// Regenerates PWA / home-screen icons from app/icon.svg.
// Run from web/:  node scripts/make-icons.mjs
import sharp from 'sharp';
import { readFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const webRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BG = '#0f2b20';
const DENSITY = 384;

const svgSrc = await readFile(path.join(webRoot, 'app/icon.svg'), 'utf8');
const pathEl = svgSrc.match(/<path[^>]*\/>/)?.[0];
const circleEl = svgSrc.match(/<circle[^>]*\/>/)?.[0];
if (!pathEl || !circleEl) throw new Error('icon.svg: expected one <path/> and one <circle/>');

// Full-bleed composition: solid background, logo mark scaled to 80% about centre (maskable safe zone).
const fullBleedSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">` +
  `<rect width="512" height="512" fill="${BG}"/>` +
  `<g transform="translate(256 256) scale(0.8) translate(-256 -256)">${pathEl}${circleEl}</g>` +
  `</svg>`;

async function render(svg, size, { flatten = false } = {}) {
  let img = sharp(Buffer.from(svg), { density: DENSITY }).resize(size, size, { kernel: 'lanczos3' });
  if (flatten) img = img.flatten({ background: BG }).removeAlpha();
  return img.png().toBuffer();
}

await mkdir(path.join(webRoot, 'public/icons'), { recursive: true });

const outputs = [
  // 1. Standard icons: rounded square from icon.svg as-is (transparent corners).
  [path.join(webRoot, 'public/icons/icon-192.png'), await render(svgSrc, 192)],
  [path.join(webRoot, 'public/icons/icon-512.png'), await render(svgSrc, 512)],
  // 2. Maskable: full-bleed square, no rounded corners.
  [path.join(webRoot, 'public/icons/maskable-512.png'), await render(fullBleedSvg, 512)],
  // 3. Apple touch icon: full-bleed, flattened (no transparency); iOS rounds corners itself.
  [path.join(webRoot, 'app/apple-icon.png'), await render(fullBleedSvg, 180, { flatten: true })],
];

for (const [file, buf] of outputs) {
  await sharp(buf).toFile(file + '.tmp');
}
const { rename } = await import('node:fs/promises');
for (const [file] of outputs) await rename(file + '.tmp', file);

for (const [file] of outputs) {
  const m = await sharp(file).metadata();
  console.log(`${path.relative(webRoot, file)}  ${m.width}x${m.height}  format=${m.format}  channels=${m.channels}  hasAlpha=${m.hasAlpha}`);
}
