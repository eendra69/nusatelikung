import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { MODEL_SPECS, prepareModel, type ModelName, UNIT_SCALE } from '../src/model-spec';

const box = (x: number, y: number, z: number, material = 'faction', name = '') => { const m = new THREE.Mesh(new THREE.BoxGeometry(x, y, z), new THREE.MeshStandardMaterial({ name: material, metalness: 1 })); m.position.y = y / 2; m.name = name; return m; };
const scene = (...parts: THREE.Object3D[]) => new THREE.Group().add(...parts);
const bounds = (o: THREE.Object3D) => new THREE.Box3().setFromObject(o, true);
describe('pemeriksaan model GLB', () => {
  it('menerima model yang sesuai tanpa mengubahnya', () => {
    const r = prepareModel('kapal-induk', scene(box(1.25, .45, .36)));
    expect(r.errors).toEqual([]); expect(r.warnings).toEqual([]); expect(bounds(r.root).max.x).toBeCloseTo(.625);
  });
  it('memperbaiki skala, posisi tengah, dan lantai', () => {
    const part = box(125, 45, 36); part.position.set(300, -80, 40);
    const b = bounds(prepareModel('kapal-induk', scene(part)).root);
    expect(b.max.x - b.min.x).toBeCloseTo(1.25); expect(b.min.y).toBeCloseTo(0); expect(b.getCenter(new THREE.Vector3()).x).toBeCloseTo(0); expect(b.getCenter(new THREE.Vector3()).z).toBeCloseTo(0);
  });
  it('menjaga jet tetap melayang', () => { expect(bounds(prepareModel('jet', scene(box(.85, .23, .8))).root).min.y).toBeCloseTo(.4); });
  it('menolak model tanpa material faksi atau tanpa isi', () => {
    expect(prepareModel('jet', scene(box(.85, .23, .8, 'body'))).errors).toHaveLength(1);
    expect(prepareModel('jet', new THREE.Group()).errors).toHaveLength(1);
  });
  it('menolak bendera tanpa kain dan menerima nama bernomor dari Blender', () => {
    expect(prepareModel('bendera', scene(box(.2, .6, .2, 'a', 'base'))).errors).toHaveLength(1);
    expect(prepareModel('bendera', scene(box(.2, .6, .2, 'a', 'base001'), box(.3, .2, .02, 'b', 'cloth.001'))).errors).toEqual([]);
    expect(prepareModel('jet', scene(box(.85, .23, .8, 'faction.002'))).errors).toEqual([]);
  });
  it('memperingatkan arah yang salah dan model terlalu berat', () => {
    expect(prepareModel('kapal-patroli', scene(box(.26, .57, .74))).warnings.join()).toContain('+X');
    const heavy = new THREE.Mesh(new THREE.SphereGeometry(.34, 100, 60), new THREE.MeshStandardMaterial({ name: 'faction' }));
    expect(prepareModel('balon-gertak', scene(heavy)).warnings.join()).toContain('segitiga');
  });
  it('membatasi logam agar tidak tampak hitam', () => { const part = box(1.25, .45, .36); prepareModel('kapal-induk', scene(part)); expect(part.material.metalness).toBeLessThanOrEqual(.3); });
  it('hanya mengizinkan pohon satu bagian', () => { expect(prepareModel('pohon', scene(box(.1, .1, .1), box(.1, .16, .1))).errors).toHaveLength(1); });
  it('kapal patroli jauh lebih kecil dari kapal induk', () => { const size = (n: ModelName, t: number) => MODEL_SPECS[n].size.map(v => v * (UNIT_SCALE[t] ?? 1)), boat = size('kapal-patroli', 1), carrier = size('kapal-induk', 3); expect(boat[0] / carrier[0]).toBeLessThan(.4); expect(boat[1]).toBeLessThan(carrier[1]); });
  it('semua ukuran masuk akal', () => { for (const n of Object.keys(MODEL_SPECS) as ModelName[]) expect(Math.max(...MODEL_SPECS[n].size)).toBeLessThan(1.5); });
});
