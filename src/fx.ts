import * as THREE from 'three';
import { findPart, isFaction, meshesOf, type ModelName, UNIT_SCALE } from './model-spec';
import { cloneModel } from './models';

/** Procedural toy pieces. Geometry, materials and number textures are shared and cached. */
type Part = { geo: THREE.BufferGeometry; tint: 'faction' | 'light' | 'dark'; at?: [number,number,number]; rot?: [number,number,number] };
const geoCache = new Map<string, Part[]>();
const matCache = new Map<string, THREE.MeshStandardMaterial>();
const texCache = new Map<string, THREE.SpriteMaterial>();

function mat(color: string) {
  let m = matCache.get(color);
  if (!m) { m = new THREE.MeshStandardMaterial({ color, roughness: .45, metalness: .05, flatShading: true }); matCache.set(color, m); }
  return m;
}
function hull(length: number, width: number, height: number) {
  const s = new THREE.Shape();
  s.moveTo(-length / 2, -width / 2); s.lineTo(length * .22, -width / 2); s.lineTo(length / 2, 0); s.lineTo(length * .22, width / 2); s.lineTo(-length / 2, width / 2); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: height, bevelEnabled: true, bevelSize: .02, bevelThickness: .02, bevelSegments: 1 });
  g.rotateX(-Math.PI / 2); return g;
}
function wing(span: number, chord: number) {
  const s = new THREE.Shape(); s.moveTo(chord * .55, 0); s.lineTo(-chord * .45, span / 2); s.lineTo(-chord * .45, -span / 2); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: .035, bevelEnabled: false }); g.rotateX(-Math.PI / 2); return g;
}
function parts(token: number): Part[] {
  const key = String(token); const cached = geoCache.get(key); if (cached) return cached;
  let p: Part[];
  if (token === 3) p = [
    { geo: hull(1.25, .34, .16), tint: 'faction' },
    { geo: new THREE.BoxGeometry(1.0, .03, .36), tint: 'dark', at: [-.06, .2, 0] },
    { geo: new THREE.BoxGeometry(.2, .24, .1), tint: 'light', at: [.05, .33, .13] },
    { geo: wing(.17, .2), tint: 'light', at: [-.3, .23, -.05] }, { geo: wing(.17, .2), tint: 'light', at: [-.02, .23, -.07] },
  ];
  else if (token === 2) p = [
    { geo: new THREE.ConeGeometry(.1, .85, 7), tint: 'faction', at: [0, .42, 0], rot: [0, 0, -Math.PI / 2] },
    { geo: wing(.8, .52), tint: 'faction', at: [-.08, .4, 0] },
    { geo: new THREE.BoxGeometry(.2, .2, .03), tint: 'light', at: [-.34, .53, 0] },
    { geo: new THREE.SphereGeometry(.07, 7, 5), tint: 'dark', at: [.1, .48, 0] },
  ];
  else if (token === 1) p = [
    { geo: hull(.72, .26, .13), tint: 'faction' },
    { geo: new THREE.BoxGeometry(.24, .16, .17), tint: 'light', at: [-.06, .22, 0] },
    { geo: new THREE.CylinderGeometry(.012, .012, .3, 5), tint: 'dark', at: [-.06, .42, 0] },
  ];
  else if (token === 0) p = [
    { geo: new THREE.SphereGeometry(.34, 14, 10), tint: 'faction', at: [0, .72, 0] },
    { geo: new THREE.ConeGeometry(.07, .1, 8), tint: 'faction', at: [0, .36, 0] },
    { geo: new THREE.CylinderGeometry(.01, .01, .3, 4), tint: 'light', at: [0, .18, 0] },
    { geo: new THREE.BoxGeometry(.15, .1, .15), tint: 'dark', at: [0, .05, 0] },
  ];
  else p = [ // -1: the owner's fort, shown when an owner defends without a token
    { geo: new THREE.CylinderGeometry(.27, .32, .26, 8), tint: 'light', at: [0, .13, 0] },
    { geo: new THREE.ConeGeometry(.24, .22, 8), tint: 'faction', at: [0, .37, 0] },
  ];
  geoCache.set(key, p); return p;
}
const TINT = { light: '#f4ecd8', dark: '#31444c' };
/** Surface for the recoloured parts of GLB models, which carry their own smooth normals. */
function paint(color: string, original: THREE.Material) {
  // A textured part keeps its (greyscale) texture, which the faction colour then tints.
  const map = original instanceof THREE.MeshStandardMaterial ? original.map : null, key = `glb/${map?.uuid ?? ''}/${color}`; let m = matCache.get(key);
  if (!m) { m = new THREE.MeshStandardMaterial({ color, map, roughness: .45, metalness: .05 }); matCache.set(key, m); }
  return m;
}
/** A GLB from src/assets/models in the owner's colour, or null when there is none. */
function tinted(name: ModelName, color: string): THREE.Group | null {
  const g = cloneModel(name); if (!g) return null;
  for (const m of meshesOf(g)) if (isFaction(m.material)) m.material = paint(color, m.material);
  return g;
}
const UNIT_MODELS: Record<number, ModelName> = { 3: 'kapal-induk', 2: 'jet', 1: 'kapal-patroli', 0: 'balon-gertak', [-1]: 'benteng' };
export function makeUnit(token: number, color: string): THREE.Group {
  // Scaled on an inner group, because battles animate the scale of the outer one.
  const model = tinted(UNIT_MODELS[token], color), g = new THREE.Group(), root = new THREE.Group().add(g); g.scale.setScalar(UNIT_SCALE[token] ?? 1);
  if (model) { g.add(model); return root; }
  for (const p of parts(token)) {
    const m = new THREE.Mesh(p.geo, mat(p.tint === 'faction' ? color : TINT[p.tint]));
    if (p.at) m.position.set(...p.at); if (p.rot) m.rotation.set(...p.rot);
    m.castShadow = true; g.add(m);
  }
  return root;
}
export function badge(text: string, color: string, size = .62): THREE.Sprite {
  const key = `${text}/${color}`; let material = texCache.get(key);
  if (!material) {
    const c = document.createElement('canvas'); c.width = 192; c.height = 96; const x = c.getContext('2d')!;
    x.fillStyle = '#10262e'; x.strokeStyle = color; x.lineWidth = 8;
    x.beginPath(); x.roundRect(text.length > 2 ? 10 : 46, 8, text.length > 2 ? 172 : 100, 80, 38); x.fill(); x.stroke();
    x.fillStyle = '#fff8e6'; x.font = '800 56px "Segoe UI",Arial,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 96, 51);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    material = new THREE.SpriteMaterial({ map: t, depthTest: false }); texCache.set(key, material);
  }
  const s = new THREE.Sprite(material); s.scale.set(size * 2, size, 1); s.renderOrder = 10; return s;
}
const discGeo = new THREE.CylinderGeometry(.3, .33, .12, 20);
/** Face-down token. Every token of a faction has an identical back. */
export function makeDisc(color: string, icon: string, back: THREE.Texture | null = null): THREE.Group {
  const g = new THREE.Group(), model = tinted('cakram-token', color), face = model && back && findPart(model, 'face');
  if (face) {
    const key = `back/${back.uuid}`; let m = matCache.get(key); if (!m) { m = new THREE.MeshStandardMaterial({ map: back, roughness: .5, transparent: true }); matCache.set(key, m); }
    for (const mesh of meshesOf(face)) { mesh.material = m; mesh.renderOrder = 5; } // above the route lines, which ignore depth
  }
  if (model) { model.position.y = .02; g.add(model); } else { const m = new THREE.Mesh(discGeo, mat(color)); m.position.y = .08; m.castShadow = true; g.add(m); }
  if (!face) { const b = badge(icon, color, .36); b.position.y = .36; g.add(b); }
  return g;
}

export class Burst {
  mesh: THREE.InstancedMesh;
  private items: { p: THREE.Vector3; v: THREE.Vector3; life: number; size: number }[] = [];
  private next = 0; private dummy = new THREE.Object3D();
  constructor(private count = 180) {
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), count);
    this.mesh.frustumCulled = false;
    for (let i = 0; i < count; i++) { this.items.push({ p: new THREE.Vector3(), v: new THREE.Vector3(), life: 0, size: 0 }); this.mesh.setColorAt(i, new THREE.Color('#fff')); }
    this.update(0);
  }
  emit(at: THREE.Vector3, colors: string[], amount: number, force: number) {
    const color = new THREE.Color();
    for (let i = 0; i < amount; i++) {
      const id = this.next++ % this.count, item = this.items[id], a = Math.random() * Math.PI * 2, out = force * (.35 + Math.random() * .65);
      item.p.copy(at); item.v.set(Math.cos(a) * out, 1.6 + Math.random() * force, Math.sin(a) * out); item.life = .55 + Math.random() * .55; item.size = .05 + Math.random() * .09;
      this.mesh.setColorAt(id, color.set(colors[i % colors.length]));
    }
    this.mesh.instanceColor!.needsUpdate = true;
  }
  update(dt: number) {
    this.items.forEach((q, i) => {
      if (q.life > 0) { q.life -= dt; q.v.y -= 8.5 * dt; q.p.addScaledVector(q.v, dt); if (q.p.y < 0) { q.p.y = 0; q.v.y *= -.3; } }
      const s = q.life > 0 ? q.size * Math.min(1, q.life * 4) : 0;
      this.dummy.position.copy(q.p); this.dummy.rotation.set(q.life * 9, q.life * 7, 0); this.dummy.scale.setScalar(s); this.dummy.updateMatrix(); this.mesh.setMatrixAt(i, this.dummy.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
export function disposeFx() {
  for (const p of geoCache.values()) p.forEach(x => x.geo.dispose()); geoCache.clear();
  for (const m of matCache.values()) m.dispose(); matCache.clear();
  for (const m of texCache.values()) { m.map?.dispose(); m.dispose(); } texCache.clear();
}

/** Ownership marker standing on the map. Recoloured in place, so a GLB must contain parts named "cloth" and "base". */
export interface Flag { root: THREE.Group; cloth: THREE.Object3D; clothPaint: THREE.MeshStandardMaterial; basePaint: THREE.MeshStandardMaterial; setEmblem(art: THREE.Texture | null): void }
/** Sews an emblem onto both sides of the cloth, following its folds. */
function sewEmblem(cloth: THREE.Mesh) {
  const geometry = cloth.geometry.clone(), uv = geometry.attributes.uv as THREE.BufferAttribute | undefined; if (!uv) return () => {};
  // The cloth is about 1.6 times as wide as it is high; keep the round emblem round.
  const own = uv.clone(); for (let i = 0; i < own.count; i++) own.setXY(i, (uv.getX(i) - .5) * 1.95 + .5, (uv.getY(i) - .5) * 1.22 + .5); geometry.setAttribute('uv', own);
  const material = new THREE.MeshStandardMaterial({ transparent: true, side: THREE.DoubleSide, roughness: .6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false }), patch = new THREE.Mesh(geometry, material);
  patch.visible = false; cloth.add(patch);
  return (art: THREE.Texture | null) => { patch.visible = !!art; if (material.map !== art) { material.map = art; material.needsUpdate = true; } };
}
export function makeFlag(): Flag {
  const model = cloneModel('bendera');
  if (model) {
    const cloth = findPart(model, 'cloth')!, clothMeshes = meshesOf(cloth), rest = meshesOf(model).filter(m => !clothMeshes.includes(m)), painted = rest.some(m => isFaction(m.material)) ? rest.filter(m => isFaction(m.material)) : rest;
    const map = (m?: THREE.Mesh) => (m?.material as THREE.MeshStandardMaterial | undefined)?.map ?? null;
    const clothPaint = new THREE.MeshStandardMaterial({ roughness: .7, side: THREE.DoubleSide, map: map(clothMeshes[0]) }), basePaint = new THREE.MeshStandardMaterial({ roughness: .4, map: map(painted[0]) });
    for (const m of painted) m.material = basePaint;
    for (const m of clothMeshes) m.material = clothPaint;
    return { root: model, cloth, clothPaint, basePaint, setEmblem: sewEmblem(clothMeshes[0]) };
  }
  const root = new THREE.Group(), base = new THREE.Mesh(new THREE.CylinderGeometry(.11, .14, .07, 16), new THREE.MeshStandardMaterial({ roughness: .4 })), pole = new THREE.Mesh(new THREE.CylinderGeometry(.018, .022, .56, 6), base.material);
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(.36, .22, 6, 1), new THREE.MeshStandardMaterial({ roughness: .7, side: THREE.DoubleSide }));
  base.position.y = .035; pole.position.y = .32; cloth.geometry.translate(.18, 0, 0); cloth.position.set(.015, .48, 0);
  root.add(base, pole, cloth); for (const m of [base, pole, cloth]) m.castShadow = true;
  return { root, cloth, clothPaint: cloth.material, basePaint: base.material, setEmblem: () => {} };
}
/** Small jetty with a moored boat for the six port territories. */
export function makePort(): THREE.Group {
  const jetty = cloneModel('dermaga');
  if (jetty) { const g = new THREE.Group(), boat = makeUnit(1, '#a8522f'); boat.scale.setScalar(.5); boat.position.set(.3, 0, .04); boat.rotation.y = Math.PI / 2; return g.add(jetty, boat); }
  const g = new THREE.Group(), deck = new THREE.Mesh(new THREE.BoxGeometry(.34, .04, .1), mat('#8a5a34')), head = new THREE.Mesh(new THREE.BoxGeometry(.09, .04, .26), mat('#8a5a34')), boat = makeUnit(1, '#a8522f');
  deck.position.y = head.position.y = .06; head.position.x = .17; boat.scale.setScalar(.5); boat.position.set(.3, .0, .04); boat.rotation.y = Math.PI / 2; g.add(deck, head, boat); g.traverse(o => { o.castShadow = true; }); return g;
}
/** Popped balloon left on the map; only exists as a GLB. */
export const makeHusk = (color: string) => tinted('balon-kempis', color);
export const makeLighthouse = () => cloneModel('mercusuar');
/** Geometry for the instanced trees, standing on y = 0. */
export function makeTree(): { geometry: THREE.BufferGeometry; material: THREE.Material } {
  const model = cloneModel('pohon');
  if (model) { model.updateMatrixWorld(true); const [m] = meshesOf(model); return { geometry: m.geometry.clone().applyMatrix4(m.matrixWorld), material: m.material }; }
  return { geometry: new THREE.ConeGeometry(.045, .13, 5).translate(0, .05, 0), material: new THREE.MeshStandardMaterial({ color: 0x2c5a26, flatShading: true }) };
}
