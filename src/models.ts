import type * as THREE from 'three';
import { isModelName, MODEL_SPECS, prepareModel, type ModelName } from './model-spec';

/** Every GLB placed in src/assets/models is bundled and picked up by file name. */
const urls = import.meta.glob<string>('./assets/models/*.glb', { eager: true, query: '?url', import: 'default' });
const templates = new Map<ModelName, THREE.Group>();

/** A fresh copy of a loaded model, or null when the built-in piece should be used. Geometry is shared. */
export function cloneModel(name: ModelName): THREE.Group | null { return templates.get(name)?.clone(true) ?? null; }
export const loadedModels = () => [...templates.keys()];

async function loadAll() {
  const files = Object.entries(urls); if (!files.length) return;
  const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js'), loader = new GLTFLoader();
  await Promise.all(files.map(async ([path, url]) => {
    const name = path.split('/').pop()!.replace(/\.glb$/, '');
    if (!isModelName(name)) { console.warn(`[model] ${name}.glb diabaikan: nama tidak dikenal. Pilihan: ${Object.keys(MODEL_SPECS).join(', ')}`); return; }
    try {
      const { root, errors, warnings } = prepareModel(name, (await loader.loadAsync(url)).scene);
      if (errors.length) { console.warn(`[model] ${name}.glb tidak dipakai: ${errors.join('; ')}`); return; }
      if (warnings.length) console.warn(`[model] ${name}.glb dipakai: ${warnings.join('; ')}`);
      templates.set(name, root);
    } catch (error) { console.warn(`[model] ${name}.glb gagal dibaca, memakai miniatur bawaan:`, error); }
  }));
}
/** Settles once every model is ready or has been rejected; it never fails. */
export const modelsReady = loadAll().catch(error => console.warn('[model] pemuat gagal:', error));
