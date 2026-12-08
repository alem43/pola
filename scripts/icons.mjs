// Renders the PWA icons. Run with: node scripts/icons.mjs
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
// sharp ships with Next.js; resolve it from there if it isn't a direct dependency.
let sharp;
try { sharp = require("sharp"); } catch { sharp = require(require.resolve("sharp", { paths: [require.resolve("next/package.json")] })); }

const svg = (pad) => {
  const s = 512, r = (s - pad * 2) * 0.43, cx = s / 2, cy = s / 2, gap = r * 0.12;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${s} ${s}">
  <rect width="${s}" height="${s}" fill="#0e0f13"/>
  <path d="M${cx - gap} ${cy - r - gap}a${r} ${r} 0 0 0 0 ${2 * r}z" fill="#8c7bff"/>
  <path d="M${cx + gap} ${cy - r + gap}a${r} ${r} 0 0 1 0 ${2 * r}z" fill="#bdf35c"/>
</svg>`);
};

const jobs = [
  ["public/icons/icon-192.png", 192, 40],
  ["public/icons/icon-512.png", 512, 40],
  ["public/icons/maskable-512.png", 512, 110],
  ["src/app/apple-icon.png", 180, 40],
];
for (const [out, size, pad] of jobs) {
  await sharp(svg(pad)).resize(size, size).png().toFile(out);
  console.log("wrote", out);
}
