import * as THREE from 'three';

/** What each GLB in src/assets/models must provide. Sizes match the built-in pieces in fx.ts. */
export interface ModelSpec {
  size: [number, number, number];
  triangles: number;
  /** Height of the lowest point above the ground; only the jet hovers. */
  lift?: number;
  /** Material names the game recolours or relies on. */
  materials?: string[];
  /** Mesh names the game moves on its own. */
  meshes?: string[];
  /** The origin matters (a flag turns around its pole), so the model is not recentred. */
  keepOrigin?: boolean;
  /** Instanced, so exactly one mesh is allowed. */
  single?: boolean;
}
export const MODEL_SPECS = {
  'kapal-induk': { size: [1.25, .45, .36], triangles: 5000, materials: ['faction'] },
  jet: { size: [.85, .23, .8], triangles: 5000, lift: .4, materials: ['faction'] },
  'kapal-patroli': { size: [.74, .57, .26], triangles: 5000, materials: ['faction'] },
  'balon-gertak': { size: [.68, 1.06, .68], triangles: 5000, materials: ['faction'] },
  'cakram-token': { size: [.66, .12, .66], triangles: 1200, materials: ['faction'] },
  bendera: { size: [.5, .6, .28], triangles: 800, meshes: ['cloth', 'base'], keepOrigin: true },
  benteng: { size: [.64, .48, .64], triangles: 2500, materials: ['faction'] },
  dermaga: { size: [.4, .12, .26], triangles: 2000 },
  'balon-kempis': { size: [.6, .15, .6], triangles: 1500, materials: ['faction'] },
  mercusuar: { size: [.2, .55, .2], triangles: 1500 },
  pohon: { size: [.1, .16, .1], triangles: 60, single: true },
} satisfies Record<string, ModelSpec>;
export type ModelName = keyof typeof MODEL_SPECS;
/** Size on the board relative to the file, by token value: a patrol boat is about a third of a carrier's length. */
export const UNIT_SCALE: Record<number, number> = { 1: .62, 3: 1.15 };
export const isModelName = (name: string): name is ModelName => Object.hasOwn(MODEL_SPECS, name);

/** Blender appends ".001" to duplicates and the loader drops the dot. */
const plain = (name: string) => name.toLowerCase().replace(/[._]?\d+$/, '');
const isMesh = (o: THREE.Object3D): o is THREE.Mesh<THREE.BufferGeometry, THREE.Material> => (o as THREE.Mesh).isMesh;
export function meshesOf(root: THREE.Object3D) { const out: THREE.Mesh<THREE.BufferGeometry, THREE.Material>[] = []; root.traverse(o => { if (isMesh(o)) out.push(o); }); return out; }
export const isFaction = (m: THREE.Material) => plain(m.name) === 'faction';
/** Finds a part by mesh or node name; a node with several materials arrives as a group. */
export function findPart(root: THREE.Object3D, name: string): THREE.Object3D | null { let hit: THREE.Object3D | null = null; root.traverse(o => { if (!hit && plain(o.name) === name && meshesOf(o).length) hit = o; }); return hit; }

export interface Prepared { root: THREE.Group; errors: string[]; warnings: string[]; triangles: number; size: THREE.Vector3 }
/** Checks a loaded model and fits it to the board: right size, centred, standing on the ground. */
export function prepareModel(name: ModelName, scene: THREE.Object3D): Prepared {
  const spec: ModelSpec = MODEL_SPECS[name], errors: string[] = [], warnings: string[] = [], root = new THREE.Group(), meshes = meshesOf(scene);
  scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(scene, true), size = box.getSize(new THREE.Vector3());
  const triangles = Math.round(meshes.reduce((n, m) => n + (m.geometry.index?.count ?? m.geometry.attributes.position?.count ?? 0) / 3, 0));
  root.add(scene);
  const longest = Math.max(size.x, size.y, size.z);
  if (!meshes.length || !Number.isFinite(longest) || longest <= 0) { errors.push('tidak berisi bentuk 3D'); return { root, errors, warnings, triangles, size }; }

  for (const wanted of spec.materials ?? []) if (!meshes.some(m => [m.material].flat().some(x => plain(x.name) === wanted))) errors.push(`tidak ada material bernama "${wanted}"`);
  for (const wanted of spec.meshes ?? []) if (!findPart(scene, wanted)) errors.push(`tidak ada bagian bernama "${wanted}"`);
  if (spec.single && (meshes.length !== 1 || Array.isArray(meshes[0].material))) errors.push(`harus satu bagian dengan satu material, sekarang ${meshes.length} bagian`);
  if (triangles > spec.triangles * 1.25) warnings.push(`${triangles} segitiga, sarannya paling banyak ${spec.triangles}`);

  const scale = Math.max(...spec.size) / longest;
  if (scale < .8 || scale > 1.25) { scene.scale.multiplyScalar(scale); scene.position.multiplyScalar(scale); warnings.push(`ukuran disesuaikan ${scale.toPrecision(2)} kali`); scene.updateMatrixWorld(true); box.setFromObject(scene, true); box.getSize(size); }
  if (spec.size[0] > spec.size[2] * 1.5 && size.z > size.x * 1.2) warnings.push('tampaknya menghadap sumbu Z; bagian depan harus ke +X');
  const lift = spec.lift ?? 0, mid = box.getCenter(new THREE.Vector3());
  if (Math.abs(box.min.y - lift) > .03) { scene.position.y += lift - box.min.y; warnings.push(lift ? 'tinggi melayang disesuaikan' : 'diturunkan atau dinaikkan ke lantai'); }
  if (!spec.keepOrigin && Math.hypot(mid.x, mid.z) > .05) { scene.position.x -= mid.x; scene.position.z -= mid.z; warnings.push('digeser ke tengah'); }

  for (const m of meshes) {
    m.castShadow = true;
    // The scene has no environment map, so metallic surfaces would render almost black.
    for (const x of [m.material].flat()) if (x instanceof THREE.MeshStandardMaterial) x.metalness = Math.min(x.metalness, .3);
  }
  root.updateMatrixWorld(true);
  return { root, errors, warnings, triangles, size };
}
