/** Checks GLB files without opening the game: npm run check:models [folder] */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { isModelName, MODEL_SPECS, prepareModel } from '../src/model-spec';

const folder = process.argv[2] ?? 'src/assets/models';
if (!existsSync(folder)) { console.error(`Folder tidak ditemukan: ${folder}`); process.exit(1); }
const files = readdirSync(folder).filter(f => f.toLowerCase().endsWith('.glb')); let bad = 0;
// Node cannot decode images, and the checks do not need them.
const loader = new GLTFLoader().register(() => ({ name: 'skip-textures', loadTexture: () => Promise.resolve(new THREE.Texture()) }) as never);
for (const file of files) {
  const name = file.replace(/\.glb$/, ''), path = join(folder, file);
  if (!isModelName(name)) { bad++; console.log(`GAGAL  ${file}: nama tidak dikenal`); continue; }
  try {
    const bytes = readFileSync(path), gltf = await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer, '');
    const r = prepareModel(name, gltf.scene); if (r.errors.length) bad++;
    console.log(`${r.errors.length ? 'GAGAL ' : r.warnings.length ? 'CEK   ' : 'OK    '} ${file}: ${r.triangles} segitiga, ${Math.round(statSync(path).size / 1024)} KB${[...r.errors, ...r.warnings].map(x => `\n         - ${x}`).join('')}`);
  } catch (error) { bad++; console.log(`GAGAL  ${file}: tidak bisa dibaca (${(error as Error).message})`); }
}
const missing = Object.keys(MODEL_SPECS).filter(n => !files.includes(`${n}.glb`));
console.log(`\n${files.length} berkas diperiksa, ${bad} gagal.${missing.length ? ` Belum ada, memakai bawaan: ${missing.join(', ')}.` : ''}`);
process.exit(bad ? 1 : 0);
