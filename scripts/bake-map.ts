/**
 * Bakes src/assets/map/*.png from Natural Earth 1:10m coastlines (public domain, via world-atlas).
 * Territory borders are simplified game borders, not official administrative boundaries.
 * Run: npm run bake:map
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { PNG } from 'pngjs';
import { feature } from 'topojson-client';
import { BOUNDS, FOREIGN, PLACES } from '../src/geo';
const require = createRequire(import.meta.url);
const W = 2048, H = Math.round(W * ((BOUNDS.north - BOUNDS.south) * 1.2) / (BOUNDS.east - BOUNDS.west)), N = W * H;
const lonAt = (x: number) => BOUNDS.west + (x + .5) / W * (BOUNDS.east - BOUNDS.west), latAt = (y: number) => BOUNDS.north - (y + .5) / H * (BOUNDS.north - BOUNDS.south);
const px = (lon: number) => (lon - BOUNDS.west) / (BOUNDS.east - BOUNDS.west) * W, py = (lat: number) => (BOUNDS.north - lat) / (BOUNDS.north - BOUNDS.south) * H;

const hash = (x: number, y: number) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263); n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967295; };
const noise = (x: number, y: number) => { const a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v); return (hash(a, b) * (1 - s) + hash(a + 1, b) * s) * (1 - t) + (hash(a, b + 1) * (1 - s) + hash(a + 1, b + 1) * s) * t; };

/** >0 when the point lies on the left/upper side of the line a→b (b east of a). */
const wobble = (lon: number, lat: number, k: number) => (noise(lon * 2.2 + k, lat * 2.2) - .5) * .55 + (noise(lon * 6 + k, lat * 6) - .5) * .22;
const above = (lon: number, lat: number, a: [number, number], b: [number, number]) => side(lon + wobble(lon, lat, 50), lat + wobble(lon, lat, 90), a, b);
const side = (lon: number, lat: number, a: [number, number], b: [number, number]) => (b[0] - a[0]) * (lat - a[1]) - (b[1] - a[1]) * (lon - a[0]) > 0;
function territory(lon: number, lat: number): number {
  if (lon < 108.7 && lat > -6 && !(lon > 105.1 && lat < -5.75)) { // Sumatra, Riau islands, Bangka–Belitung
    if (lon < 108.9 && lon > 105.2 && lat < -.9) return 3;
    if (lon > 103.9 && lat > -.6) return 1;
    if (above(lon, lat, [98.9, .2], [100.6, 2.3])) return 0;
    if (lon < 99.95) return 2;
    if (!above(lon, lat, [100.7, -2.6], [104.6, -.9])) return 3;
    return above(lon, lat, [99.9, 1.0], [102.0, -2.2]) ? 1 : 2;
  }
  if (lat < -5.6 && lon < 116 && !(lon > 114.43 && lat < -8.0)) { const w = lon + wobble(lon, lat, 10); return w < 108.7 + (lat + 7) * .25 ? 4 : w < 111.2 + (lat + 7) * .2 ? 5 : 6; }
  if (lat < -7.9 && lon < 119.3 && !(lon > 118.8 && lat < -9.1)) return 7;
  if (lat < -7.0 && lon < 125.6) return lon < 120.5 && lat > -7.9 ? 10 : 12;
  if (lon < 119.2 && lat > -5) return lon < 118.6 || lat > .5 ? (above(lon, lat, [110.9, -3.6], [113.9, 1.7]) ? 8 : 9) : 10;
  if (lon < 124.4 && lat < .12 - (lon - 121) * .05) return 10;
  if (lon < 127.3 && lat > .1 && !(lon > 126.6 && lat < 3)) return 11;
  if (lon < 129.55 && lat > -2.55) return 14;
  if (lon < 131.9 && lat < -2.55) return 13;
  if (lon < 135.2 && lat < -4.9) return 13;
  if (lon + wobble(lon, lat, 30) < 134.9 + (lat + 2) * -.15) return 15;
  return lat + wobble(lon, lat, 70) * 1.6 > -5.0 ? 16 : 17;
}

// --- Rasterize -------------------------------------------------------------
const topo = JSON.parse(readFileSync(require.resolve('world-atlas/countries-10m.json'), 'utf8'));
const world = feature(topo, topo.objects.countries) as unknown as { features: { id: string; properties: { name: string }; geometry: { type: string; coordinates: number[][][][] | number[][][] } }[] };
const ids = new Uint8Array(N);
for (const f of world.features) {
  const polys = (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates) as number[][][][], home = f.properties.name === 'Indonesia';
  for (const poly of polys) {
    const lons = poly[0].map(p => p[0]), lats = poly[0].map(p => p[1]);
    if (Math.max(...lons) < BOUNDS.west || Math.min(...lons) > BOUNDS.east || Math.max(...lats) < BOUNDS.south || Math.min(...lats) > BOUNDS.north) continue;
    for (let y = Math.max(0, Math.floor(py(Math.max(...lats)))); y <= Math.min(H - 1, Math.ceil(py(Math.min(...lats)))); y++) {
      const lat = latAt(y), xs: number[] = [];
      for (const ring of poly) for (let i = 1; i < ring.length; i++) { const [x0, y0] = ring[i - 1], [x1, y1] = ring[i]; if ((y0 > lat) !== (y1 > lat)) xs.push(px(x0 + (lat - y0) / (y1 - y0) * (x1 - x0))); }
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.max(0, Math.round(xs[i])); x < Math.min(W, Math.round(xs[i + 1])); x++) ids[y * W + x] = home ? territory(lonAt(x), lat) + 1 : FOREIGN;
    }
  }
}

// --- Exact Euclidean distance transform that remembers the nearest feature ---
function nearest(isFeature: (i: number) => boolean): { d: Float32Array; at: Int32Array } {
  const INF = 1e12, g = new Float64Array(N), up = new Int32Array(N), d = new Float32Array(N), at = new Int32Array(N);
  for (let x = 0; x < W; x++) {
    let last = -1; for (let y = 0; y < H; y++) { const i = y * W + x; if (isFeature(i)) last = y; up[i] = last; g[i] = last < 0 ? INF : (y - last) ** 2; }
    last = -1; for (let y = H - 1; y >= 0; y--) { const i = y * W + x; if (isFeature(i)) last = y; if (last >= 0 && (last - y) ** 2 < g[i]) { g[i] = (last - y) ** 2; up[i] = last; } }
  }
  const v = new Int32Array(W), z = new Float64Array(W + 1);
  for (let y = 0; y < H; y++) {
    const row = y * W; let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
    for (let q = 1; q < W; q++) { let s: number; for (;;) { const p = v[k]; s = (g[row + q] + q * q - g[row + p] - p * p) / (2 * q - 2 * p); if (s <= z[k] && k > 0) k--; else break; } if (s > z[k]) k++; v[k] = q; z[k] = k ? s : -INF; z[k + 1] = INF; }
    k = 0; for (let q = 0; q < W; q++) { while (z[k + 1] < q) k++; const p = v[k]; d[row + q] = Math.sqrt((q - p) ** 2 + g[row + p]); at[row + q] = up[row + p] * W + p; }
  }
  return { d, at };
}
const toLand = nearest(i => ids[i] > 0), toSea = nearest(i => ids[i] === 0);
const border = nearest(i => { const a = ids[i]; if (!a || a === FOREIGN) return false; const x = i % W; for (const j of [x + 1 < W ? i + 1 : i, i + W < N ? i + W : i]) if (ids[j] && ids[j] !== a) return true; return false; });

// --- Relief: authored mountain spines plus noise ------------------------------
const ridge = (x: number, y: number) => { let sum = 0, amp = .5, f = 1; for (let o = 0; o < 5; o++) { sum += amp * (1 - Math.abs(2 * noise(x * f + o * 17, y * f + o * 31) - 1)); amp *= .5; f *= 2.1; } return sum; };
const SPINES: { w: number; h: number; p: [number, number][] }[] = [
  { w: .55, h: .85, p: [[95.8, 5.1], [97.4, 3.7], [98.8, 2.3], [100.2, .1], [101.3, -1.9], [102.6, -3.5], [104.1, -5.1]] }, // Bukit Barisan
  { w: .32, h: .8, p: [[106.5, -6.8], [108.4, -7.2], [110.3, -7.35], [112.2, -7.9], [113.9, -8.0]] }, { w: .25, h: .7, p: [[115.2, -8.35], [116.5, -8.42], [118.0, -8.45]] },
  { w: .8, h: .7, p: [[110.0, .9], [112.5, .9], [114.3, 1.6], [115.6, 3.2], [116.3, 5.2]] }, { w: .5, h: .4, p: [[115.6, -2.8], [116.1, -1.2]] },
  { w: .45, h: .8, p: [[119.8, -5.3], [119.9, -3.2], [120.3, -1.5], [120.0, .4], [121.8, .8], [124.4, .9]] }, { w: .4, h: .6, p: [[120.6, -1.8], [122.3, -1.1]] }, { w: .4, h: .55, p: [[121.0, -2.5], [122.0, -3.8]] },
  { w: .22, h: .7, p: [[119.9, -8.6], [121.4, -8.75], [123.0, -8.4]] }, { w: .3, h: .6, p: [[123.8, -9.8], [125.3, -8.9], [126.7, -8.6]] }, { w: .25, h: .6, p: [[128.2, -3.1], [130.3, -3.3]] }, { w: .3, h: .6, p: [[127.6, 1.7], [127.9, .2], [128.1, -.6]] },
  { w: .55, h: 1, p: [[135.3, -3.7], [137.2, -4.0], [139.2, -4.4], [141.0, -4.9], [143.0, -5.4]] }, { w: .4, h: .6, p: [[131.6, -.9], [133.6, -1.1]] }, { w: .5, h: .7, p: [[101.2, 6.0], [102.1, 4.2]] },
];
const spine = (lon: number, lat: number) => { let best = 0; for (const s of SPINES) for (let i = 1; i < s.p.length; i++) { const [ax, ay] = s.p[i - 1], [bx, by] = s.p[i], t = Math.max(0, Math.min(1, ((lon - ax) * (bx - ax) + (lat - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2))), d = Math.hypot(lon - ax - t * (bx - ax), lat - ay - t * (by - ay)) / s.w; if (d < 2.6) best = Math.max(best, s.h * Math.exp(-d * d)); } return best; };
const height = new Float32Array(N);
for (let i = 0; i < N; i++) if (ids[i]) {
  const x = i % W, y = i / W | 0, lon = lonAt(x), lat = latAt(y), rise = 1 - Math.exp(-toSea.d[i] / 7), r = ridge(x / 46, y / 46), m = spine(lon + (noise(x / 40, y / 40) - .5) * .5, lat + (noise(x / 40 + 90, y / 40) - .5) * .5);
  height[i] = Math.min(1, rise * (.1 + .13 * r + m * (.35 + .75 * r)));
}

// --- Write ---------------------------------------------------------------------
const save = (name: string, w: number, h: number, fill: (x: number, y: number) => [number, number, number]) => {
  const png = new PNG({ width: w, height: h, colorType: 2 });
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = fill(x, y), o = (y * w + x) * 4; for (let k = 0; k < 3; k++) png.data[o + k] = Math.max(0, Math.min(255, Math.round(c[k]))); png.data[o + 3] = 255; }
  const out = PNG.sync.write(png, { colorType: 2 }); writeFileSync(`src/assets/map/${name}.png`, out); console.log(name, `${w}x${h}`, (out.length / 1024).toFixed(0) + ' KB');
};
// fields: R signed coast distance (128 = shoreline, 2 per pixel inland, 1 per pixel offshore), G border distance, B height.
save('fields', W, H, (x, y) => { const i = y * W + x; return [ids[i] ? 128 + (toSea.d[i] - .5) * 4 : 128 - (toLand.d[i] - .5) * 1.5, Math.min(255, border.d[i] * 16), height[i] * 255]; });
// Territory ids bleed 16 px offshore so small islands are easy to hit and coastlines never sample open sea.
save('ids', W, H, (x, y) => { const i = y * W + x, id = ids[i] || (toLand.d[i] < 16 ? ids[toLand.at[i]] : 0); return [id, id, id]; });
save('normals', W / 2, Math.floor(H / 2), (x, y) => { const X = Math.min(W - 3, Math.max(2, x * 2)), Y = Math.min(H - 3, Math.max(2, y * 2)), at = (a: number, b: number) => height[b * W + a]; const k = 11, dx = (at(X - 2, Y) - at(X + 2, Y)) * k, dy = (at(X, Y - 2) - at(X, Y + 2)) * k, l = Math.hypot(dx, dy, 1); return [(dx / l * .5 + .5) * 255, (dy / l * .5 + .5) * 255, 0]; });
const count = new Map<number, number>(); for (const id of ids) count.set(id, (count.get(id) ?? 0) + 1);
PLACES.forEach((p, n) => { const i = Math.floor(py(p.flag[1])) * W + Math.floor(px(p.flag[0])); console.log(n, 'px', count.get(n + 1) ?? 0, 'flag di', ids[i] - 1 === n ? 'ok' : `SALAH (${ids[i] - 1})`); });
// Preview for humans
const hue = (n: number) => { const a = n * 2.4; return [128 + 90 * Math.cos(a), 128 + 90 * Math.cos(a + 2.1), 128 + 90 * Math.cos(a + 4.2)] as [number, number, number]; };
if (process.argv[2]) { const png = new PNG({ width: W, height: H }); for (let i = 0; i < N; i++) { const c = !ids[i] ? [40, 120, 150] : ids[i] === FOREIGN ? [190, 180, 150] : hue(ids[i]); for (let k = 0; k < 3; k++) png.data[i * 4 + k] = c[k] * (ids[i] ? .55 + height[i] * .6 : 1); png.data[i * 4 + 3] = 255; } writeFileSync(process.argv[2], PNG.sync.write(png)); }
