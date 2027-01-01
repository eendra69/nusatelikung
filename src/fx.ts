import * as THREE from 'three';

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
export function makeUnit(token: number, color: string): THREE.Group {
  const g = new THREE.Group();
  for (const p of parts(token)) {
    const m = new THREE.Mesh(p.geo, mat(p.tint === 'faction' ? color : TINT[p.tint]));
    if (p.at) m.position.set(...p.at); if (p.rot) m.rotation.set(...p.rot);
    m.castShadow = true; g.add(m);
  }
  return g;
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
export function makeDisc(color: string, icon: string): THREE.Group {
  const g = new THREE.Group(), m = new THREE.Mesh(discGeo, mat(color)); m.position.y = .08; m.castShadow = true; g.add(m);
  const b = badge(icon, color, .36); b.position.y = .36; g.add(b); return g;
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
