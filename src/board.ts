import * as THREE from 'three';
import type { Battle, GameState, Owner } from './core/types';
import { NUSANTARA_TERRITORIES as MAP, SEA_ROUTES } from './core/map';
import { FACTION_META } from './core/data';
import { badge, Burst, disposeFx, makeDisc, makeUnit } from './fx';

// The tilted camera squashes depth, so the board stretches it back out.
const DEPTH = 1.4, ISLAND = 1.2, TOP = .36;
export const POSITIONS = MAP.map(t=>[t.x,t.z*DEPTH]);
/** A piece lying on the map. token=null is a face-down back whose value stays secret. */
export interface Piece { territory: number; owner: Owner; token: number | null }
export interface BattleHooks { suspense(): void; open(): void; charge(): void; impact(popped: boolean): void; result(): void; done(): void }
interface Actor { root: THREE.Group; disc: THREE.Object3D | null; unit: THREE.Group; tag: THREE.Sprite; from: THREE.Vector3; ring: THREE.Vector3; center: THREE.Vector3; wins: boolean; token: number; color: string; spin: number }
interface Show { t: number; battles: Battle[]; actors: Actor[]; hooks: BattleHooks; fired: number; openAt: number; chargeAt: number; hitAt: number; endAt: number; big: boolean }
const LAND_GREEN = '#6aa658';
const back = (k: number) => { const c = 1.70158, q = Math.min(1, Math.max(0, k)) - 1; return 1 + (c + 1) * q * q * q + c * q * q; };
const inside = (x: number, y: number, poly: number[][]) => { let hit = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [a,b] = poly[i], [c,d] = poly[j]; if ((b > y) !== (d > y) && x < (c - a) * (y - b) / (d - b) + a) hit = !hit; } return hit; };
// Offset small-screen labels from the coast; leader lines preserve their anchors.
// These slots guarantee a full 44px touch area for all 18 territories at 844×390.
const COMPACT_LABELS = [
  [.09,.16],[.20,.32],[.085,.53],[.20,.69],[.32,.82],[.415,.82],[.51,.82],[.615,.82],
  [.32,.20],[.43,.35],[.57,.52],[.57,.12],[.74,.82],[.73,.52],[.73,.16],[.865,.30],[.95,.50],[.865,.68],
];
export const COLORS: Record<Owner, string> = { as: '#64b6ed', china: '#f3aa54', rusia: '#bba3e4', aus: '#58c6a8', indonesia: '#ed6963' };
export const ICONS: Record<Owner, string> = { as: '▲', china: '◆', rusia: '✦', aus: '▼', indonesia: '●' };
const coast: number[][][] = [
  [[-.72,-.8],[-.2,-.93],[.44,-.23],[.58,.6],[.12,.85],[-.25,.18]],
  [[-.48,-.7],[.04,-.8],[.68,.02],[.52,.65],[-.18,.7],[-.5,.15]],
  [[-.35,-.8],[.1,-.74],[.52,.4],[.13,.75],[-.25,.5],[-.6,-.23]],
  [[-.7,-.7],[-.08,-.9],[.71,.3],[.55,.85],[-.1,.65],[-.5,.04]],
  [[-.85,-.26],[-.35,-.47],[.72,-.28],[.85,.28],[-.2,.4],[-.74,.15]],
  [[-.76,-.3],[.25,-.39],[.8,-.13],[.77,.28],[-.6,.31]],
  [[-.76,-.29],[.4,-.39],[.87,.12],[.48,.39],[-.7,.26]],
  [[-.75,-.15],[-.38,-.3],[.11,-.13],[.53,-.23],[.86,.1],[.52,.29],[-.15,.15],[-.76,.19]],
  [[-.81,-.63],[.12,-.91],[.8,-.21],[.71,.63],[-.12,.91],[-.73,.31]],
  [[-.64,-.69],[.2,-.83],[.8,-.23],[.68,.59],[.16,.86],[-.76,.27]],
  [[-.36,-.83],[.05,-.86],[.2,-.15],[.73,-.5],[.85,-.21],[.23,.18],[.45,.89],[.03,1.02],[-.16,.3],[-.59,.6],[-.7,.24],[-.29,-.12]],
  [[-.6,-.3],[-.31,-.64],[.06,-.22],[.72,-.42],[.8,-.12],[.16,.13],[-.1,.67],[-.48,.6],[-.25,.03]],
  [[-.9,-.13],[-.55,-.29],[-.08,-.12],[.5,-.3],[.97,-.05],[.92,.25],[.29,.16],[-.05,.34],[-.72,.19]],
  [[-.64,-.39],[-.22,-.65],[.09,-.27],[.7,-.21],[.8,.1],[.2,.24],[.33,.7],[-.12,.72],[-.38,.21],[-.72,.09]],
  [[-.21,-.73],[.17,-.68],[.29,-.15],[.55,.13],[.23,.58],[-.14,.68],[-.45,.26],[-.26,-.15]],
  [[-.96,-.38],[-.66,-.76],[-.07,-.43],[.48,-.64],[.86,-.05],[.61,.72],[.04,.36],[-.53,.42]],
  [[-.9,-.58],[-.22,-.74],[.89,-.12],[.82,.73],[.2,.69],[-.57,.2]],
  [[-.8,-.53],[-.07,-.7],[.76,-.14],[.78,.38],[.34,.67],[-.48,.44]],
];
export class Board {
  scene = new THREE.Scene();
  camera = new THREE.OrthographicCamera(-8, 8, 5, -5, .1, 100);
  renderer: THREE.WebGLRenderer;
  meshes: THREE.Mesh[] = [];
  labels: HTMLButtonElement[] = [];
  private observer: ResizeObserver;
  private pointer = new THREE.Vector2();
  private ray = new THREE.Raycaster();
  private disposed = false;
  private frame = 0;
  private routeLabels: HTMLSpanElement[] = [];
  private connections = new THREE.Group();
  private lastSelected: number | null = null;
  /** Set while a dialog covers the game so animation and timers stop together. */
  frozen = false;
  private flags: THREE.Mesh[] = [];
  private pieces = new THREE.Group();
  private pieceKey = '';
  private drops: { node: THREE.Object3D; t: number }[] = [];
  private known = new Set<string>();
  private show: Show | null = null;
  private stage = new THREE.Group();
  private burst = new Burst();
  private shock = new THREE.Mesh(new THREE.RingGeometry(.82, 1, 40), new THREE.MeshBasicMaterial({ color: 0xfff1c4, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
  private shake = 0;
  private bump = new Map<number, number>();
  private focus = new THREE.Vector3();
  private focusTo = new THREE.Vector3();
  private zoomTo = 1;
  private last = performance.now();
  private night = 0; private nightTo = 0;
  private sun = new THREE.DirectionalLight(0xfff1d2, 3.1);
  private sky = new THREE.HemisphereLight(0xe0f5ff, 0x3b6a5a, 2.3);
  private seaMaterial = new THREE.ShaderMaterial({ uniforms: { time: { value: 0 }, night: { value: 0 } },
    vertexShader: 'varying vec2 p; void main(){ vec4 w=modelMatrix*vec4(position,1.); p=w.xz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `varying vec2 p; uniform float time,night;
      void main(){
        float a=sin(p.x*1.1+time*.5+sin(p.y*.9-time*.3)*1.2)+sin(p.y*1.7-time*.42+sin(p.x*.7+time*.2)*1.4);
        float w=sin(p.x*5.2+time*.9+sin(p.y*3.1)*1.3)+sin(p.y*6.3-time*.7+sin(p.x*2.7)*1.5); float glint=smoothstep(1.45,1.95,w)*.55*smoothstep(-.4,1.4,a);
        vec3 day=mix(vec3(.012,.17,.25),vec3(.02,.33,.38),.5+a*.22)+glint*vec3(.07,.13,.12);
        vec3 dark=mix(vec3(.006,.022,.07),vec3(.018,.055,.13),.5+a*.22)+glint*vec3(.035,.05,.07);
        gl_FragColor=vec4(mix(day,dark,night),1.);
        #include <colorspace_fragment>
      }` });
  private leaderSvg = document.createElementNS('http://www.w3.org/2000/svg','svg');
  constructor(public host: HTMLElement, onRegion: (id: number) => void) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.8));
    this.renderer.setClearColor(0x173f4a, 1);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.domElement.id = 'game-canvas';
    this.renderer.domElement.setAttribute('aria-label', 'Papan 3D kepulauan Indonesia; pilih wilayah melalui tombol peta.');
    host.append(this.renderer.domElement);
    this.leaderSvg.classList.add('map-leaders');this.leaderSvg.setAttribute('aria-hidden','true');host.append(this.leaderSvg);
    this.camera.position.set(0, 11, 8.7);
    this.camera.lookAt(0, 0, .9);
    this.sun.position.set(-4, 10, 5); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 1024);
    Object.assign(this.sun.shadow.camera, { left: -11, right: 11, top: 7, bottom: -7, near: 1, far: 25 });
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene.add(this.sky, this.sun, this.pieces, this.stage, this.burst.mesh, this.shock);
    this.shock.rotation.x = -Math.PI / 2; this.shock.visible = false;
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(100,100), this.seaMaterial);
    sea.rotation.x = -Math.PI / 2; sea.position.y = -.18; this.scene.add(sea);
    this.scene.add(this.connections);
    SEA_ROUTES.forEach(route=>{
      for(const [a,b] of route.links){const t={x:POSITIONS[a][0],z:POSITIONS[a][1]},u={x:POSITIONS[b][0],z:POSITIONS[b][1]};const curve=new THREE.QuadraticBezierCurve3(new THREE.Vector3(t.x,.32,t.z),new THREE.Vector3((t.x+u.x)/2,.32,(t.z+u.z)/2-.22),new THREE.Vector3(u.x,.32,u.z));const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(18)),new THREE.LineDashedMaterial({color:0xc9b47a,transparent:true,opacity:.65,dashSize:.13,gapSize:.1}));line.computeLineDistances();this.scene.add(line);}
      const text=document.createElement('span');text.className='sea-label';text.textContent=route.name;host.append(text);this.routeLabels.push(text);
    });
    const sand = new THREE.MeshStandardMaterial({ color: 0xd9bf85, roughness: 1 }), hillGeo = new THREE.ConeGeometry(.2, .28, 5), treeGeo = new THREE.ConeGeometry(.08, .26, 5),
      hillMat = new THREE.MeshStandardMaterial({ color: 0x8d9a6a, flatShading: true }), treeMat = new THREE.MeshStandardMaterial({ color: 0x2f7a4c, flatShading: true }),
      poleGeo = new THREE.CylinderGeometry(.018, .018, .56, 5), flagGeo = new THREE.PlaneGeometry(.34, .2);
    POSITIONS.forEach(([x,z], id) => {
      const shape = new THREE.Shape(coast[id].map(([a,b]) => new THREE.Vector2(a*ISLAND,-b*ISLAND)));
      const geometry = new THREE.ExtrudeGeometry(shape, {depth:.24, bevelEnabled:true, bevelSegments:1, steps:1, bevelSize:.045, bevelThickness:.045});
      geometry.rotateX(-Math.PI/2);
      const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({color:0xeeeeee, roughness:.85, flatShading:true}));
      mesh.position.set(x,0,z); mesh.userData.id = id; this.scene.add(mesh); this.meshes.push(mesh);
      const outline = new THREE.LineSegments(new THREE.EdgesGeometry(geometry, 30), new THREE.LineBasicMaterial({color:0x152f38, transparent:true, opacity:.25}));
      mesh.add(outline); mesh.castShadow = mesh.receiveShadow = true;
      const beach = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, {depth:.05, bevelEnabled:true, bevelSegments:1, steps:1, bevelSize:.17, bevelThickness:.05}), sand);
      beach.rotation.x = -Math.PI/2; beach.position.set(x,-.13,z); beach.receiveShadow = true; this.scene.add(beach);
      // Two or three hills and a few palms, placed deterministically inside the coast.
      let seed = id * 97 + 13; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      for (let n = 0, tries = 0; n < 6 && tries < 60; tries++) {
        const a = rand() * 1.6 - .8, b = rand() * 1.6 - .8;
        if (!inside(a,b,coast[id]) || !inside(a*1.25,b*1.25,coast[id]) || Math.hypot(a,b) < .22) continue;
        const hill = n < 2, item = new THREE.Mesh(hill ? hillGeo : treeGeo, hill ? hillMat : treeMat);
        item.position.set(a*ISLAND, TOP - .06 + (hill ? .1 : .12), b*ISLAND); item.scale.setScalar(.75 + rand() * .5); item.castShadow = true; mesh.add(item); n++;
      }
      const pole = new THREE.Mesh(poleGeo, sand); pole.position.set(-.16, TOP + .24, -.1); mesh.add(pole);
      const flag = new THREE.Mesh(flagGeo, new THREE.MeshStandardMaterial({ color: '#fff', roughness: .7, side: THREE.DoubleSide })); flag.position.set(.02, TOP + .42, -.1); flag.castShadow = true; mesh.add(flag); this.flags.push(flag);
      const label = document.createElement('button'); label.className = 'region'; label.dataset.region = String(id);
      label.innerHTML = `<span class="region-name"><b>${String(id + 1).padStart(2,'0')}</b><span class="region-title">${MAP[id].short}</span></span><span class="region-detail"></span><span class="region-compact"></span>${MAP[id].port?'<span class="port-mark" aria-hidden="true">⚓</span>':''}`;
      label.onclick = () => onRegion(id); host.append(label); this.labels.push(label);
    });
    this.renderer.domElement.addEventListener('click', e => { const id = this.regionAt(e.clientX,e.clientY); if (id !== null) onRegion(id); });
    this.observer = new ResizeObserver(() => this.resize()); this.observer.observe(host); this.resize(); this.render();
  }
  resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight;
    if (!w || !h) return;
    this.camera.zoom = 1; this.focus.set(0,0,0); this.moveCamera();
    this.renderer.setSize(w,h,false);
    const aspect = w/h, halfW = Math.max(9.15, 4.75*aspect), halfH = halfW/aspect;
    this.camera.left = -halfW; this.camera.right=halfW; this.camera.top=halfH; this.camera.bottom=-halfH;
    this.camera.updateProjectionMatrix(); this.placeLabels();
  }
  placeLabels() {
    const w=this.host.clientWidth,h=this.host.clientHeight;
    this.camera.updateMatrixWorld();const compact=w<700&&h<350;
    this.leaderSvg.setAttribute('viewBox',`0 0 ${w} ${h}`);this.leaderSvg.innerHTML='';
    POSITIONS.forEach(([x,z],id) => {
      const p=new THREE.Vector3(x,.4,z).project(this.camera);
      const ax=(p.x+1)*w/2,ay=(-p.y+1)*h/2;
      const lx=compact?COMPACT_LABELS[id][0]*w:ax,ly=compact?COMPACT_LABELS[id][1]*h:ay;
      const label=this.labels[id]; label.style.left=`${lx}px`; label.style.top=`${compact?ly:ly+34}px`;
      if(compact&&Math.hypot(lx-ax,ly-ay)>10){const line=document.createElementNS('http://www.w3.org/2000/svg','line');for(const [k,v] of Object.entries({x1:ax,y1:ay,x2:lx,y2:ly}))line.setAttribute(k,String(v));this.leaderSvg.append(line);}
    });
    SEA_ROUTES.forEach((r,i)=>{const p=new THREE.Vector3(r.label.x,.35,r.label.z*DEPTH).project(this.camera);this.routeLabels[i].style.left=`${(p.x+1)*w/2}px`;this.routeLabels[i].style.top=`${(-p.y+1)*h/2}px`;});
  }
  update(state: GameState, legal: number[], selected: number | null, details: Record<number,string> = {}) {
    this.meshes.forEach((m,id) => {
      const owner=state.lands.find(l=>l.id===id)!.owner;
      const mat=m.material as THREE.MeshStandardMaterial;
      mat.color.set(owner==='indonesia'?LAND_GREEN:COLORS[owner]); (this.flags[id].material as THREE.MeshStandardMaterial).color.set(COLORS[owner]); mat.emissive.set(legal.includes(id) ? '#d9b452' : '#000000'); mat.emissiveIntensity = .32;
      const label=this.labels[id]; label.classList.toggle('legal',legal.includes(id)); label.classList.toggle('selected',selected===id);
      const name=owner==='indonesia'?'Indonesia':FACTION_META[owner].name;const t=MAP[id];
      label.style.setProperty('--owner',COLORS[owner]); label.setAttribute('aria-label',`${id+1}. ${t.name}, ${name}, ${t.sector}, ${t.resource}${t.port?', pelabuhan':''}${legal.includes(id)?', penempatan sah':''}`);
      label.querySelector('.region-detail')!.textContent=details[id] || `${ICONS[owner]} ${t.resource}`;
      const detail=details[id]??'';const token=detail.match(/Token (\d)/)?.[1];
      label.querySelector('.region-compact')!.textContent=token?`${detail.charAt(0)} ${token}`:detail.includes('Gertak')?`${detail.charAt(0)} ?`:detail.includes('▣')?detail.replaceAll(' ',''):`${ICONS[owner]} ${t.resource.charAt(0)}`;
      label.title=`${id+1}. ${t.name} — ${detail||name} · ${t.resource}${t.port?' · Pelabuhan':''}`;
    });
    if(this.lastSelected!==selected){
      this.lastSelected=selected;
      for(const line of [...this.connections.children]){(line as THREE.Line).geometry.dispose();((line as THREE.Line).material as THREE.Material).dispose();this.connections.remove(line);}
      if(selected!==null)for(const neighbor of MAP[selected].neighbors){const a={x:POSITIONS[selected][0],z:POSITIONS[selected][1]},b={x:POSITIONS[neighbor][0],z:POSITIONS[neighbor][1]};const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(a.x,.37,a.z),new THREE.Vector3(b.x,.37,b.z)]),new THREE.LineBasicMaterial({color:0xffe9a8,transparent:true,opacity:.85}));this.connections.add(line);}
    }
  }
  regionAt(x:number,y:number):number|null {
    const target=document.elementFromPoint(x,y)?.closest<HTMLElement>('[data-region]');
    if(target) return Number(target.dataset.region);
    const r=this.renderer.domElement.getBoundingClientRect();
    if(x<r.left||x>r.right||y<r.top||y>r.bottom)return null;
    this.pointer.set((x-r.left)/r.width*2-1,-(y-r.top)/r.height*2+1); this.ray.setFromCamera(this.pointer,this.camera);
    const hit=this.ray.intersectObjects(this.meshes,false)[0]; return hit ? hit.object.userData.id as number : null;
  }
  diagnostics() { return {drawCalls:this.renderer.info.render.calls,triangles:this.renderer.info.render.triangles, geometries:this.renderer.info.memory.geometries, textures:this.renderer.info.memory.textures}; }
  /** Pieces currently lying on the board. Newly added ones drop in from above. */
  setPieces(list: Piece[], animate = true) {
    const keys = list.map(p => `${p.territory}/${p.owner}/${p.token}`), key = keys.join('|');
    if (key === this.pieceKey) return;
    this.pieceKey = key; this.pieces.clear(); this.drops = [];
    const before = this.known; this.known = new Set(keys);
    const per = new Map<number, number>();
    list.forEach((p, i) => {
      const n = per.get(p.territory) ?? 0, total = list.filter(q => q.territory === p.territory).length; per.set(p.territory, n + 1);
      const node = p.token === null ? makeDisc(COLORS[p.owner], ICONS[p.owner]) : makeUnit(p.token, COLORS[p.owner]);
      if (p.token !== null) { const b = badge(p.token === 0 ? '0' : String(p.token), COLORS[p.owner], .44); b.position.y = p.token === 0 ? 1.3 : .95; node.add(b); }
      const [x,z] = POSITIONS[p.territory]; node.position.set(x + (n - (total - 1) / 2) * .58, TOP, z - .12); this.pieces.add(node);
      if (animate && !before.has(keys[i])) { node.position.y = TOP + 2.4; this.drops.push({ node, t: -i * .03 }); }
    });
  }
  setNight(on: boolean) { this.nightTo = on ? 1 : 0; }
  /** Plays one reveal: face-down tokens arrive, flip, clash, and the winner keeps the island. */
  playBattles(battles: Battle[], big: boolean, hooks: BattleHooks) {
    this.cancelBattle();
    const single = battles.length === 1, actors: Actor[] = [];
    for (const b of battles) {
      const [x,z] = POSITIONS[b.territory], center = new THREE.Vector3(x, TOP, z), owners = Object.keys(b.totals) as Owner[];
      owners.forEach((owner, i) => {
        const order = b.orders[owner], total = b.totals[owner]!, angle = Math.PI + i / owners.length * Math.PI * 2 + (owners.length === 2 ? 0 : .3), radius = single ? 1.5 : .5;
        const root = new THREE.Group(), token = order ?? -1, unit = makeUnit(token, COLORS[owner]), plus = total - (order ?? 0);
        const tag = badge(order === undefined ? `+${total}` : plus > 0 ? `${order}+${plus}` : String(order), COLORS[owner], single ? .5 : .42); tag.position.y = token === 0 ? 1.35 : 1.0;
        const disc = order === undefined ? null : makeDisc(COLORS[owner], ICONS[owner]);
        const ring = center.clone().add(new THREE.Vector3(Math.cos(angle) * radius, .05, Math.sin(angle) * radius * .85));
        unit.rotation.y = Math.PI - angle; unit.visible = tag.visible = !disc; root.add(unit, tag); if (disc) root.add(disc);
        const from = ring.clone().add(new THREE.Vector3(Math.cos(angle) * 2.5, 1.6, Math.sin(angle) * 2.5)); root.position.copy(from); this.stage.add(root);
        actors.push({ root, disc, unit, tag, from, ring, center, wins: owner === b.winner, token, color: COLORS[owner], spin: (i % 2 ? 1 : -1) * (5 + i) });
      });
    }
    const openAt = single ? big ? 1.75 : 1.15 : .8, chargeAt = openAt + (single ? .95 : .6), hitAt = chargeAt + .28;
    this.show = { t: 0, battles, actors, hooks, fired: 0, openAt, chargeAt, hitAt, endAt: hitAt + (single ? 1.5 : 1), big };
    if (single) { const [x,z] = POSITIONS[battles[0].territory]; this.focusTo.set(x, 0, z - (this.host.clientHeight < 350 ? .75 : .35)); this.zoomTo = big ? 2.9 : 2.35; this.host.classList.add('battle-focus'); }
  }
  cancelBattle() {
    this.show = null; this.stage.clear(); this.shock.visible = false; this.focusTo.set(0, 0, 0); this.zoomTo = 1; this.host.classList.remove('battle-focus');
  }
  private moveCamera() {
    const j = this.shake, sx = j ? (Math.random() - .5) * j : 0, sy = j ? (Math.random() - .5) * j : 0;
    // The resting view aims slightly south of the map origin; a battle aims at its island.
    const rest = .9 * (1 - Math.min(1, (this.camera.zoom - 1) / .8));
    this.camera.position.set(this.focus.x + sx, 11 + sy, 7.8 + rest + this.focus.z); this.camera.updateProjectionMatrix();
  }
  private animate(dt: number) {
    this.seaMaterial.uniforms.time.value += dt; this.night += (this.nightTo - this.night) * Math.min(1, dt * 1.6);
    this.seaMaterial.uniforms.night.value = this.night; this.sun.intensity = 3.1 - this.night * 1.7; this.sky.intensity = 2.3 - this.night * .9;
    const t = this.seaMaterial.uniforms.time.value as number;
    this.flags.forEach((f, i) => { f.rotation.y = Math.sin(t * 2.2 + i) * .28; });
    const ease = 1 - Math.exp(-dt * 6.5); this.focus.lerp(this.focusTo, ease); this.camera.zoom += (this.zoomTo - this.camera.zoom) * ease;
    this.shake = Math.max(0, this.shake - dt * .9); this.moveCamera();
    for (const d of this.drops) { d.t += dt; const k = Math.min(1, Math.max(0, d.t / .34)); d.node.position.y = TOP + 2.4 * (1 - k * k); const q = k >= 1 ? Math.exp(-(d.t - .34) * 9) * Math.sin((d.t - .34) * 26) * .22 : 0; d.node.scale.set(1 + q, 1 - q, 1 + q); }
    this.drops = this.drops.filter(d => d.t < 1);
    for (const [id, age] of this.bump) { const next = age + dt; this.meshes[id].scale.y = 1 + Math.exp(-next * 5) * Math.sin(next * 20) * .55; if (next > 1) { this.meshes[id].scale.y = 1; this.bump.delete(id); } else this.bump.set(id, next); }
    if (this.shock.visible) { const m = this.shock.material as THREE.MeshBasicMaterial; this.shock.scale.multiplyScalar(1 + dt * 4.5); m.opacity -= dt * 1.9; if (m.opacity <= 0) this.shock.visible = false; }
    this.burst.update(dt);
    const s = this.show; if (!s) return;
    s.t += dt; const fire = (order: number, at: number, run: () => void) => { if (this.show === s && s.fired === order && s.t >= at) { s.fired++; run(); } };
    for (const a of s.actors) {
      if (s.t < s.chargeAt) { a.root.position.lerpVectors(a.from, a.ring, back(s.t / .5)); if (a.token === 2 && !a.disc) a.root.position.y += Math.sin(t * 5) * .04; }
      if (a.disc && s.t < s.openAt) { const k = Math.max(0, (s.t - .5) / (s.openAt - .5)); a.disc.rotation.z = Math.sin(s.t * 42) * .2 * k; a.disc.scale.setScalar(1 + k * .14); }
      if (s.t >= s.openAt && s.t < s.chargeAt) a.unit.scale.setScalar(Math.max(.01, back((s.t - s.openAt) / .3)) * (s.battles.length === 1 ? 1.15 : .8));
      if (s.t >= s.chargeAt && s.t < s.hitAt) { const k = (s.t - s.chargeAt) / (s.hitAt - s.chargeAt); a.root.position.lerpVectors(a.ring, a.center, k * k * .78); a.root.position.y += Math.sin(k * Math.PI) * .25; }
      if (s.t >= s.hitAt) {
        const k = s.t - s.hitAt;
        if (a.wins) { a.root.position.lerp(a.center, Math.min(1, dt * 9)); a.root.position.y = a.center.y + Math.abs(Math.sin(k * 7)) * .3 * Math.max(0, 1 - k); }
        else if (a.token === 0) a.root.visible = false;
        else { a.root.position.addScaledVector(a.ring.clone().sub(a.center).normalize(), dt * 5); a.root.position.y = a.center.y + k * 4.2 - k * k * 5.5; a.unit.rotation.z += a.spin * dt; a.unit.rotation.x += a.spin * .6 * dt; a.tag.visible = false; a.unit.scale.setScalar(Math.max(.01, 1.1 - k)); }
      }
    }
    fire(0, .5, () => s.hooks.suspense());
    fire(1, s.openAt, () => { for (const a of s.actors) { if (a.disc) a.disc.visible = false; a.unit.visible = a.tag.visible = true; a.unit.scale.setScalar(.01); } s.hooks.open(); });
    fire(2, s.chargeAt, () => s.hooks.charge());
    fire(3, s.hitAt, () => {
      const contested = s.battles.length === 1; let popped = false;
      for (const b of s.battles) {
        const [x,z] = POSITIONS[b.territory], at = new THREE.Vector3(x, TOP + .3, z), here = s.actors.filter(a => a.center.x === x && a.center.z === z);
        for (const a of here) if (a.token === 0 && !a.wins) { popped = true; this.burst.emit(a.root.position.clone().setY(1.1), [a.color, '#fff4cf', '#ff8fa3'], 26, 2.6); }
        if (contested || b.winner !== b.previousOwner) this.burst.emit(at, [COLORS[b.winner], '#fff1c4', '#ffb347'], contested ? s.big ? 90 : 55 : 14, contested ? s.big ? 5 : 3.8 : 2);
        if (b.winner !== b.previousOwner) this.bump.set(b.territory, 0);
      }
      if (contested) { const [x,z] = POSITIONS[s.battles[0].territory]; this.shock.position.set(x, TOP + .05, z); this.shock.scale.setScalar(.35); (this.shock.material as THREE.MeshBasicMaterial).opacity = .9; this.shock.visible = true; this.shake = s.big ? .62 : .36; }
      s.hooks.impact(popped);
    });
    fire(4, s.hitAt + .22, () => s.hooks.result());
    fire(5, s.endAt, () => s.hooks.done());
  }
  private render = () => { if(this.disposed)return; const now=performance.now(),dt=Math.min(.05,Math.max(0,(now-this.last)/1000)); this.last=now; if(!this.frozen)this.animate(dt); this.renderer.render(this.scene,this.camera); this.frame=requestAnimationFrame(this.render); };
  dispose() { this.disposed=true; cancelAnimationFrame(this.frame); this.observer.disconnect(); this.scene.traverse(o=>{if(o instanceof THREE.Mesh || o instanceof THREE.Line){o.geometry.dispose();const ms=Array.isArray(o.material)?o.material:[o.material];ms.forEach(m=>m.dispose());}});disposeFx();this.seaMaterial.dispose();this.renderer.dispose(); }
}
