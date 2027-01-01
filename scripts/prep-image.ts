/**
 * Turns generated pictures on a flat magenta or green background into game art:
 *   npm run prep:image -- "<source>" <name> ["<source>" <name> ...]
 * Full pictures (kartu-, pakta-, presiden-, latar-, hasil-, tekstur-, serah-, bingkai-) keep their background and are only shrunk.
 * For the rest it removes the background, trims to a square, shrinks, and writes src/assets/ui/<name>.webp.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const args = process.argv.slice(2);
if (!args.length || args.length % 2) { console.error('Pakai: npm run prep:image -- "sumber.png" lambang-indonesia ["sumber2.png" nama2 ...]'); process.exit(1); }
const browser = await chromium.launch({ channel: 'chromium' }), page = await browser.newPage(); let failed = 0;
for (let i = 0; i < args.length; i += 2) {
  const [source, name] = [args[i], args[i + 1]], back = name.startsWith('punggung-'), full = /^(kartu|pakta|presiden|latar|hasil|tekstur|serah|bingkai)-/.test(name) ? (/^(latar|hasil)-/.test(name) ? 1600 : /^(bingkai|serah)-/.test(name) ? 1000 : 640) : 0, wide = name.startsWith('logo-');
  if (!/^[a-z0-9-]+$/.test(name)) { console.error(`GAGAL  ${name}: nama hanya boleh huruf kecil, angka, dan tanda hubung`); failed++; continue; }
  const type = source.endsWith('.webp') ? 'webp' : /\.jpe?g$/i.test(source) ? 'jpeg' : 'png';
  const result = await page.evaluate(async ({ url, size, pad, full, wide }) => {
    const img = new Image(); img.src = url; await img.decode();
    if (full) { const k = Math.min(1, full / Math.max(img.width, img.height)), o = document.createElement('canvas'); o.width = Math.round(img.width * k); o.height = Math.round(img.height * k); const y = o.getContext('2d')!; y.imageSmoothingQuality = 'high'; y.drawImage(img, 0, 0, o.width, o.height); return o.toDataURL('image/webp', .84); }
    const w = img.width, h = img.height, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d')!; x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, w, h), p = d.data, green = p[1] > 180 && p[0] < 90 && p[2] < 90, magenta = p[0] > 180 && p[2] > 180 && p[1] < 90;
    if (!green && !magenta) return 'latar bukan magenta atau hijau polos';
    let x0 = w, y0 = h, x1 = 0, y1 = 0;
    for (let i = 0; i < p.length; i += 4) {
      // How strongly the background shows through; the same amount is taken out of the edge colour.
      const limit = green ? Math.max(p[i], p[i + 2]) : p[i + 1], spill = (green ? p[i + 1] : Math.min(p[i], p[i + 2])) - limit;
      if (spill > 0) { if (green) p[i + 1] = limit; else { p[i] = Math.min(p[i], limit + 20); p[i + 2] = Math.min(p[i + 2], limit); } }
      p[i + 3] = 255 * (1 - Math.min(1, Math.max(0, (spill - 45) / 150)));
      if (p[i + 3] > 128) { const u = i / 4 % w, v = Math.floor(i / 4 / w); x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, v); y1 = Math.max(y1, v); }
    }
    if (x1 <= x0) return 'gambar kosong';
    x.putImageData(d, 0, 0);
    if (wide) { const o = document.createElement('canvas'), W = x1 - x0 + 1, H = y1 - y0 + 1; o.width = Math.min(1000, W); o.height = Math.round(H * o.width / W); const y = o.getContext('2d')!; y.imageSmoothingQuality = 'high'; y.drawImage(c, x0, y0, W, H, 0, 0, o.width, o.height); return o.toDataURL('image/webp', .88); }
    const side = Math.max(x1 - x0, y1 - y0) * (1 + pad * 2), o = document.createElement('canvas'); o.width = o.height = size; const y = o.getContext('2d')!; y.imageSmoothingQuality = 'high';
    y.drawImage(c, (x0 + x1 - side) / 2, (y0 + y1 - side) / 2, side, side, 0, 0, size, size); return o.toDataURL('image/webp', .9);
  }, { url: `data:image/${type};base64,${readFileSync(source).toString('base64')}`, size: back || name.startsWith('piringan-') ? 512 : 256, pad: back ? -.006 : .025, full, wide });
  if (!result.startsWith('data:')) { console.error(`GAGAL  ${name}: ${result}`); failed++; continue; }
  const out = Buffer.from(result.split(',')[1], 'base64'); writeFileSync(`src/assets/ui/${name}.webp`, out); console.log(`OK     ${name}.webp: ${Math.round(out.length / 1024)} KB`);
}
await browser.close(); process.exit(failed ? 1 : 0);
