/**
 * Prepares a one-piece textured GLB (Tripo and similar) for the game:
 *   npm run prep:model -- "<source.glb>" <model-name> [turn in degrees, default 90]
 * Turns the front to +X, fits the size, and reduces the texture to a small greyscale
 * sheet that the game multiplies by the faction colour. The source file is not changed.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { isModelName, MODEL_SPECS, type ModelSpec } from '../src/model-spec';

const [source, name, turnText = '90'] = process.argv.slice(2), TEXTURE = 512, turn = Number(turnText) * Math.PI / 180;
const fail = (text: string): never => { console.error(text); process.exit(1); };
if (!source || !name || !isModelName(name) || !Number.isFinite(turn)) fail(`Pakai: npm run prep:model -- "sumber.glb" <nama> [putaran]\nNama: ${Object.keys(MODEL_SPECS).join(', ')}`);
const spec: ModelSpec = MODEL_SPECS[name as keyof typeof MODEL_SPECS];

const file = readFileSync(source); if (file.toString('ascii', 0, 4) !== 'glTF') fail('Bukan berkas GLB.');
const jsonSize = file.readUInt32LE(12), gltf = JSON.parse(file.toString('utf8', 20, 20 + jsonSize)), bin = file.subarray(28 + jsonSize);
const view = (i: number) => { const v = gltf.bufferViews[i]; return bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength); };
const roots: number[] = gltf.scenes[gltf.scene ?? 0].nodes, root = gltf.nodes[roots[0]];
if (gltf.meshes.length !== 1 || gltf.materials?.length !== 1 || roots.length !== 1 || root.mesh === undefined || root.matrix || root.rotation || root.scale || root.translation) fail('Alat ini hanya untuk model satu bagian dengan satu material dan tanpa transformasi.');

const texture = gltf.materials[0].pbrMetallicRoughness?.baseColorTexture;
let sheet: Buffer | null = null;
if (texture) {
  const image = gltf.images[gltf.textures[texture.index].source], url = `data:${image.mimeType};base64,${view(image.bufferView).toString('base64')}`;
  const browser = await chromium.launch({ channel: 'chromium' }), page = await browser.newPage();
  const out = await page.evaluate(async ({ url, size }) => {
    const img = new Image(); img.src = url; await img.decode();
    const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d')!; x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, size, size);
    const d = x.getImageData(0, 0, size, size), lum = new Float32Array(size * size);
    for (let i = 0; i < lum.length; i++) lum[i] = (d.data[i * 4] * .3 + d.data[i * 4 + 1] * .59 + d.data[i * 4 + 2] * .11) / 255;
    const sorted = lum.slice().sort(), low = sorted[Math.floor(sorted.length * .03)], high = sorted[Math.floor(sorted.length * .9)];
    // Dark areas stay clearly darker but keep enough light for the faction colour to show.
    for (let i = 0; i < d.data.length; i += 4) { const k = Math.min(1, Math.max(0, (lum[i / 4] - low) / Math.max(.05, high - low))); d.data[i] = d.data[i + 1] = d.data[i + 2] = 255 * (.74 + .26 * k); }
    x.putImageData(d, 0, 0); return c.toDataURL('image/jpeg', .88).split(',')[1];
  }, { url, size: TEXTURE });
  await browser.close(); sheet = Buffer.from(out, 'base64');
}

// Rebuild with only the geometry and the new sheet.
const chunks: Buffer[] = [], views: object[] = []; let length = 0;
const push = (data: Buffer, extra = {}) => { const pad = Buffer.alloc((4 - data.length % 4) % 4); views.push({ buffer: 0, byteOffset: length, byteLength: data.length, ...extra }); chunks.push(data, pad); length += data.length + pad.length; return views.length - 1; };
const moved = new Map<number, number>(), accessors: object[] = [], copied = new Map<number, number>();
const accessor = (i: number) => {
  if (!copied.has(i)) { const a = gltf.accessors[i], v = gltf.bufferViews[a.bufferView]; if (!moved.has(a.bufferView)) moved.set(a.bufferView, push(view(a.bufferView), { ...(v.byteStride && { byteStride: v.byteStride }), ...(v.target && { target: v.target }) })); accessors.push({ ...a, bufferView: moved.get(a.bufferView) }); copied.set(i, accessors.length - 1); }
  return copied.get(i)!;
};
const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
const primitives = gltf.meshes[0].primitives.map((p: { attributes: Record<string, number>; indices?: number; mode?: number }) => {
  const at = gltf.accessors[p.attributes.POSITION]; at.min.forEach((v: number, i: number) => { min[i] = Math.min(min[i], v); max[i] = Math.max(max[i], at.max[i]); });
  const keep = ['POSITION', 'NORMAL', 'TEXCOORD_0'].filter(k => p.attributes[k] !== undefined);
  return { attributes: Object.fromEntries(keep.map(k => [k, accessor(p.attributes[k])])), ...(p.indices !== undefined && { indices: accessor(p.indices) }), ...(p.mode !== undefined && { mode: p.mode }), material: 0 };
});
const scale = Math.max(...spec.size) / Math.max(...max.map((v, i) => v - min[i])), cx = (min[0] + max[0]) / 2, cz = (min[2] + max[2]) / 2, cos = Math.cos(turn), sin = Math.sin(turn);
const image = sheet && push(sheet);
const result = {
  asset: { version: '2.0', generator: 'nusa-telikung prep-model' }, scene: 0, scenes: [{ nodes: [0] }],
  nodes: [{ name, mesh: 0, rotation: [0, Math.sin(turn / 2), 0, Math.cos(turn / 2)], scale: [scale, scale, scale], translation: [-(cx * cos + cz * sin) * scale, (spec.lift ?? 0) - min[1] * scale, -(-cx * sin + cz * cos) * scale] }],
  meshes: [{ name, primitives }], accessors, bufferViews: views, buffers: [{ byteLength: length }],
  materials: [{ name: 'faction', pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: .5, ...(sheet && { baseColorTexture: { index: 0 } }) } }],
  ...(sheet && { textures: [{ source: 0, sampler: 0 }], images: [{ mimeType: 'image/jpeg', bufferView: image }], samplers: [{ magFilter: 9729, minFilter: 9987 }] }),
};
let json = Buffer.from(JSON.stringify(result)); json = Buffer.concat([json, Buffer.alloc((4 - json.length % 4) % 4, 32)]);
const head = (size: number, type: number) => { const b = Buffer.alloc(8); b.writeUInt32LE(size, 0); b.writeUInt32LE(type, 4); return b; }, start = Buffer.alloc(12);
start.write('glTF', 0); start.writeUInt32LE(2, 4); start.writeUInt32LE(28 + json.length + length, 8);
const target = `src/assets/models/${name}.glb`, output = Buffer.concat([start, head(json.length, 0x4e4f534a), json, head(length, 0x004e4942), ...chunks]);
writeFileSync(target, output); console.log(`${target}: ${Math.round(file.length / 1024)} KB menjadi ${Math.round(output.length / 1024)} KB`);
