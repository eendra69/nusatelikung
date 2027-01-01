import * as THREE from 'three';
import { artUrl } from './art';
import { BOARD_D, BOARD_W, FOREIGN } from './geo';
import fieldsUrl from './assets/map/fields.png';
import idsUrl from './assets/map/ids.png';
import normalsUrl from './assets/map/normals.png';

const COUNT = 18, RELIEF = .42, SHORE = .05;

/** The baked relief map: one displaced plane whose shader colours land, sea and ownership. */
export class Terrain {
  mesh: THREE.Mesh;
  ready: Promise<void>;
  loaded = false;
  uniforms = {
    fields: { value: null as THREE.Texture | null }, ids: { value: null as THREE.Texture | null }, reliefNormals: { value: null as THREE.Texture | null },
    time: { value: 0 }, night: { value: 0 }, selected: { value: -1 },
    tint: { value: Array.from({ length: COUNT }, () => new THREE.Vector4(0, 0, 0, 0)) },
    legal: { value: new Float32Array(COUNT) }, flash: { value: new Float32Array(COUNT) },
  };
  private fieldData: ImageData | null = null;
  private idData: ImageData | null = null;
  constructor() {
    const material = new THREE.MeshStandardMaterial({ roughness: .9 });
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vMap;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvMap = uv;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
        varying vec2 vMap;
        uniform sampler2D fields, ids, reliefNormals;
        uniform float time, night, selected, legal[${COUNT}], flash[${COUNT}];
        uniform vec4 tint[${COUNT}];
        float grain(vec2 p){ return fract(sin(dot(floor(p), vec2(127.1,311.7))) * 43758.5453); }
        float soft(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(grain(i),grain(i+vec2(1,0)),f.x), mix(grain(i+vec2(0,1)),grain(i+vec2(1,1)),f.x), f.y); }
        float landness;`)
        .replace('#include <map_fragment>', `
        vec3 field = texture2D(fields, vMap).rgb; float shore = field.r - .502; landness = smoothstep(-.004, .008, shore);
        int id = int(texture2D(ids, vMap).r * 255. + .5); float h = field.b; vec2 q = vMap * vec2(${(BOARD_W).toFixed(2)}, ${(BOARD_D).toFixed(2)});
        // Sea: pale shelf near the coast, deep blue offshore, slow drifting swell.
        float off = clamp(-shore * 2.4, 0., 1.), swell = soft(q * 1.1 + time * .05) * .6 + soft(q * 2.7 - time * .07) * .4;
        vec3 sea = mix(vec3(.045,.34,.41), vec3(.012,.16,.285), smoothstep(.0, .62, off + (swell - .5) * .38));
        float wave = soft(q * vec2(7., 15.) + vec2(time * .35, time * .12)); sea += smoothstep(.72, .98, wave) * .035;
        sea = mix(sea, vec3(.42,.68,.68), (1. - smoothstep(.0, .026 + .007 * sin(time * 1.3 + q.x * 5.), -shore)) * .6);
        // Land: lowland green, forest, then bare highland, with a narrow sandy rim.
        float n = soft(q * 9.) * .6 + soft(q * 27.) * .4;
        vec3 land = mix(vec3(.19,.36,.075), vec3(.085,.215,.045), smoothstep(.1, .42, h + (n - .5) * .3));
        land = mix(land, vec3(.30,.25,.13), smoothstep(.5, .95, h + (n - .5) * .28)); land *= .84 + n * .32;
        land = mix(vec3(.62,.50,.27), land, smoothstep(.006, .05, shore));
        if (id == ${FOREIGN}) land = mix(vec3(.58,.53,.39), vec3(.44,.40,.29), smoothstep(.1, .7, h)) * (.9 + n * .16);
        else if (id > 0) {
          int t = id - 1; vec4 own = tint[t];
          land = mix(land, own.rgb * (.62 + n * .25 + h * .5), own.a);
          float edge = 1. - smoothstep(.06, .24, field.g), rim = 1. - smoothstep(.0, .045, shore);
          land = mix(land, vec3(.80,.70,.34), edge * .62);
          float pulse = .5 + .5 * sin(time * 3.2);
          land = mix(land, vec3(1.,.76,.2), legal[t] * (.16 + .1 * pulse + max(rim, edge) * .6));
          if (abs(selected - float(t)) < .5) land = mix(land, vec3(.95,.66,.08), .45 + max(rim, edge) * .5);
          land = mix(land, vec3(1.,.95,.75), flash[t]);
        }
        diffuseColor.rgb = mix(sea, land, landness);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.42,.5,.85), night);`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.42, .95, landness);')
        .replace('#include <normal_fragment_maps>', `
        vec2 slope = (texture2D(reliefNormals, vMap).rg - .502) * 2. * landness + (1. - landness) * (vec2(soft(q * 5. + time * .3), soft(q * 5. + 40. - time * .25)) - .5) * .12;
        normal = normalize((viewMatrix * vec4(normalize(vec3(slope.x, 1., slope.y)), 0.)).xyz);`);
    };
    const geometry = new THREE.PlaneGeometry(BOARD_W, BOARD_D, 256, 150); geometry.rotateX(-Math.PI / 2);
    this.mesh = new THREE.Mesh(geometry, material); this.mesh.receiveShadow = true; this.mesh.visible = false;
    this.ready = this.load();
  }
  private async load() {
    const [fields, ids, normals] = await Promise.all([fieldsUrl, idsUrl, normalsUrl].map(url => new THREE.TextureLoader().loadAsync(url)));
    for (const t of [fields, ids, normals]) { t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; }
    ids.minFilter = ids.magFilter = THREE.NearestFilter;
    this.uniforms.fields.value = fields; this.uniforms.ids.value = ids; this.uniforms.reliefNormals.value = normals;
    const read = (t: THREE.Texture) => { const img = t.image as HTMLImageElement, c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(img, 0, 0); return x.getImageData(0, 0, c.width, c.height); };
    this.fieldData = read(fields); this.idData = read(ids);
    const pos = this.mesh.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) pos.setY(i, this.heightAt(pos.getX(i), pos.getZ(i)));
    pos.needsUpdate = true; this.mesh.visible = true; this.loaded = true;
  }
  private offset(data: ImageData, x: number, z: number) {
    const u = Math.min(data.width - 1, Math.max(0, Math.floor((x / BOARD_W + .5) * data.width))), v = Math.min(data.height - 1, Math.max(0, Math.floor((z / BOARD_D + .5) * data.height)));
    return (v * data.width + u) * 4;
  }
  heightAt(x: number, z: number): number {
    if (!this.fieldData) return SHORE;
    const i = this.offset(this.fieldData, x, z); return this.fieldData.data[i] < 128 ? 0 : SHORE + this.fieldData.data[i + 2] / 255 * RELIEF;
  }
  /** Inland distance in the baked scale; used to keep scenery off beaches. */
  inland(x: number, z: number): number { return this.fieldData ? this.fieldData.data[this.offset(this.fieldData, x, z)] - 128 : -1; }
  territoryAt(x: number, z: number): number | null {
    if (!this.idData || Math.abs(x) > BOARD_W / 2 || Math.abs(z) > BOARD_D / 2) return null;
    const id = this.idData.data[this.offset(this.idData, x, z)]; return id > 0 && id < FOREIGN ? id - 1 : null;
  }
  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); for (const k of ['fields', 'ids', 'reliefNormals'] as const) this.uniforms[k].value?.dispose(); }
}

function woodTexture(repeatX: number, vertical = false) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d')!; x.fillStyle = '#7a4426'; x.fillRect(0, 0, 512, 128);
  for (let i = 0; i < 150; i++) { const y = Math.random() * 128; x.strokeStyle = `rgba(${Math.random() < .5 ? '48,22,10' : '176,112,66'},${.08 + Math.random() * .2})`; x.lineWidth = .6 + Math.random() * 1.8; x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(170, y + Math.random() * 12 - 6, 340, y + Math.random() * 12 - 6, 512, y); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(repeatX, 1); if (vertical) { t.rotation = Math.PI / 2; } return t;
}
/** Wooden tray, brass corners and the title plate. */
export function makeFrame(): THREE.Group {
  const g = new THREE.Group(), w = BOARD_W, d = BOARD_D, T = .62, tall = .5;
  const wood = new THREE.MeshStandardMaterial({ map: woodTexture(3), roughness: .62 }), side = new THREE.MeshStandardMaterial({ map: woodTexture(1, true), roughness: .62 }), brass = new THREE.MeshStandardMaterial({ color: 0xc79b4b, roughness: .42, metalness: .35 });
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  for (const s of [-1, 1]) { add(new THREE.BoxGeometry(w + T * 2, tall, T), wood, 0, tall / 2 - .15, s * (d + T) / 2); add(new THREE.BoxGeometry(T, tall, d), side, s * (w + T) / 2, tall / 2 - .15, 0); }
  // The supplied wood picture replaces the drawn grain once it has loaded.
  const woodUrl = artUrl('tekstur-kayu');
  if (woodUrl) new THREE.TextureLoader().load(woodUrl, t => {
    const use = (m: THREE.MeshStandardMaterial, x: number, y: number, turn: number, tint: number) => { const c = t.clone(); c.colorSpace = THREE.SRGBColorSpace; c.wrapS = c.wrapT = THREE.MirroredRepeatWrapping; c.repeat.set(x, y); c.rotation = turn; c.anisotropy = 4; m.map?.dispose(); m.map = c; m.color.set(tint); m.needsUpdate = true; };
    use(wood, 3, .25, 0, 0xa87858); use(side, 2, .25, Math.PI / 2, 0xa87858); use(table.material as THREE.MeshStandardMaterial, 10, 9, 0, 0x6b4a38);
  });
  const table = new THREE.Mesh(new THREE.PlaneGeometry(70, 50), new THREE.MeshStandardMaterial({ map: woodTexture(9), color: 0x8a7464, roughness: .85 })); (table.material as THREE.MeshStandardMaterial).map!.repeat.set(7, 16); table.rotation.x = -Math.PI / 2; table.position.y = -.2; table.receiveShadow = true; g.add(table);
  const corner = new THREE.Shape(); corner.moveTo(0, 0); corner.lineTo(1.5, 0); corner.lineTo(1.35, .3); corner.lineTo(.5, .42); corner.lineTo(.42, .5); corner.lineTo(.3, 1.35); corner.lineTo(0, 1.5); corner.closePath();
  const cg = new THREE.ExtrudeGeometry(corner, { depth: .05, bevelEnabled: true, bevelSize: .02, bevelThickness: .02, bevelSegments: 1 }); cg.rotateX(Math.PI / 2);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const o = add(cg, brass, sx * (w / 2 + T), tall - .1, sz * (d / 2 + T)); o.rotation.y = sx < 0 ? sz < 0 ? 0 : Math.PI / 2 : sz < 0 ? -Math.PI / 2 : Math.PI;
    for (const [a, b] of [[.28, .28], [1.1, .16], [.16, 1.1]]) add(new THREE.SphereGeometry(.055, 8, 6), brass, sx * (w / 2 + T - a), tall - .08, sz * (d / 2 + T - b));
  }
  const c = document.createElement('canvas'); c.width = 1024; c.height = 176; const x = c.getContext('2d')!; const fill = x.createLinearGradient(0, 0, 0, 176); fill.addColorStop(0, '#e0bd78'); fill.addColorStop(.5, '#c79d55'); fill.addColorStop(1, '#a87d3c'); x.fillStyle = fill; x.fillRect(0, 0, 1024, 176);
  x.strokeStyle = '#7d5826'; x.lineWidth = 6; x.strokeRect(12, 12, 1000, 152); x.fillStyle = '#3d2710'; x.textAlign = 'center'; x.font = '700 76px Georgia,serif'; x.fillText('NUSA TELIKUNG', 512, 92); x.font = '600 36px Georgia,serif'; x.fillText('ATLAS MAINAN NUSANTARA', 512, 142);
  const plateMap = new THREE.CanvasTexture(c); plateMap.colorSpace = THREE.SRGBColorSpace; plateMap.anisotropy = 4;
  const plate = add(new THREE.BoxGeometry(5.1, .08, .86), brass, 0, tall - .08, -(d + T) / 2), face = new THREE.Mesh(new THREE.PlaneGeometry(5, .8), new THREE.MeshStandardMaterial({ map: plateMap, roughness: .5 })); face.rotation.x = -Math.PI / 2; face.position.set(plate.position.x, tall - .035, plate.position.z); g.add(face);
  return g;
}
