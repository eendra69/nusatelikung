import * as THREE from 'three';
import type { Battle, GameState, Owner } from './core/types';
import { NUSANTARA_TERRITORIES as MAP, SEA_ROUTES } from './core/map';
import { FACTION_META } from './core/data';
import { badge, Burst, disposeFx, makeDisc, makeFlag, makeHusk, makeLighthouse, makePort, makeTree, makeUnit, type Flag } from './fx';
import { modelsReady } from './models';
import { artReady, backTexture, emblem, emblemTexture, mapIcon } from './art';
import { BOARD_D, BOARD_W, PLACES, toBoard } from './geo';
import { makeFrame, Terrain } from './terrain';

/** Flag anchors: where pieces land and battles happen. */
/** Camera distance from the board and its lowest height angle (as a sine). */
const DISTANCE = Math.hypot(12, 7.5), LOW = 12 / DISTANCE;
export const POSITIONS = PLACES.map(p => toBoard(...p.flag));
const LABELS = PLACES.map(p => toBoard(...p.label));
const PORTS: Record<number, [number, number, number]> = { 1: [104.1, 1.1, 0], 4: [106.9, -5.95, 1.57], 6: [113.0, -6.75, 1.57], 10: [119.35, -5.15, 3.14], 13: [128.1, -3.75, -1.2], 15: [132.2, -.35, 1.57] };
/** Ribbon position and tilt for each named passage. */
const SEA_LABELS: Record<string, [number, number, number]> = { 'Selat Malaka': [100.0, 4.6, 42], 'Selat Sunda': [104.0, -6.9, -14], 'Selat Makassar': [118.0, -1.6, -68], 'Laut Banda': [125.6, -5.9, 8] };
/** Headlands for the optional lighthouse model. */
const LIGHTHOUSES: [number, number][] = [[95.3, 5.55], [105.15, -6.75], [125.15, 1.5], [141.0, -8.9]];
/** Piece scale relative to the battle stage, so four tokens fit on a small island. */
const ON_MAP = .72;
/** A piece lying on the map. token=null is a face-down back whose value stays secret. */
export interface Piece { territory: number; owner: Owner; token: number | null }
export interface BattleHooks { suspense(lead: number): void; open(): void; charge(): void; impact(popped: boolean): void; result(): void; done(): void }
interface Actor { root: THREE.Group; disc: THREE.Object3D | null; unit: THREE.Group; tag: THREE.Sprite; from: THREE.Vector3; ring: THREE.Vector3; center: THREE.Vector3; wins: boolean; husk?: boolean; token: number; color: string; spin: number }
interface Show { t: number; battles: Battle[]; actors: Actor[]; hooks: BattleHooks; fired: number; openAt: number; chargeAt: number; hitAt: number; endAt: number; big: boolean }
const back = (k: number) => { const c = 1.70158, q = Math.min(1, Math.max(0, k)) - 1; return 1 + (c + 1) * q * q * q + c * q * q; };
// Offset small-screen labels from the coast; leader lines preserve their anchors.
// These slots guarantee a full 44px touch area for all 18 territories at 844×390.
const COMPACT_LABELS = [
  [.09,.16],[.205,.17],[.085,.53],[.20,.75],[.32,.84],[.415,.84],[.51,.84],[.615,.84],
  [.285,.37],[.445,.15],[.522,.62],[.57,.12],[.74,.84],[.735,.62],[.73,.16],[.865,.27],[.95,.40],[.865,.76],
];
export const COLORS: Record<Owner, string> = { as: '#64b6ed', china: '#f3aa54', rusia: '#bba3e4', aus: '#58c6a8', indonesia: '#ed6963' };
export const ICONS: Record<Owner, string> = { as: '▲', china: '◆', rusia: '✦', aus: '▼', indonesia: '●' };
/** What lies on a region, shown as coloured counters on its card; `say` is read aloud. */
export interface Counter { owner: Owner; text: string; say: string }
export interface Mark { counters?: Counter[]; note?: string }
/** What the seat on screen should notice: its own regions, which rivals can reach them, and regions that just changed hands. */
export interface Outlook { mine: Owner | null; threats: Record<number, Owner[]>; raids: number[]; taken: number[]; /** Region whose neighbours are shown. */ links: number | null }
const SURFACE = new THREE.Plane(new THREE.Vector3(0, 1, 0), -.08);
export class Board {
  scene = new THREE.Scene();
  camera = new THREE.OrthographicCamera(-8, 8, 5, -5, .1, 100);
  renderer: THREE.WebGLRenderer;
  terrain = new Terrain();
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
  private flags: Flag[] = [];
  private pieces = new THREE.Group();
  private pieceKey = '';
  private drops: { node: THREE.Object3D; t: number; floor: number }[] = [];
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
  /** Sine of the camera's height angle: steeper where the screen is tall enough to show more of the map. */
  private tilt = LOW;
  private last = performance.now();
  private night = 0; private nightTo = 0;
  private sun = new THREE.DirectionalLight(0xfff1d2, 3.1);
  private sky = new THREE.HemisphereLight(0xe0f5ff, 0x3b6a5a, 2.3);
  private leaderSvg = document.createElementNS('http://www.w3.org/2000/svg','svg');
  constructor(public host: HTMLElement, onRegion: (id: number) => void) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.8));
    this.renderer.setClearColor(0x3a2418, 1);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.domElement.id = 'game-canvas';
    this.renderer.domElement.setAttribute('aria-label', 'Papan 3D kepulauan Indonesia; pilih wilayah melalui tombol peta.');
    host.append(this.renderer.domElement);
    this.leaderSvg.classList.add('map-leaders');this.leaderSvg.setAttribute('aria-hidden','true');host.append(this.leaderSvg);
    this.moveCamera();
    this.sun.position.set(-4, 10, 5); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 1024);
    Object.assign(this.sun.shadow.camera, { left: -12, right: 12, top: 9, bottom: -9, near: 1, far: 28 });
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene.add(this.sky, this.sun, this.pieces, this.stage, this.burst.mesh, this.shock);
    this.shock.rotation.x = -Math.PI / 2; this.shock.visible = false;
    this.scene.add(this.terrain.mesh, makeFrame());
    void Promise.all([this.terrain.ready, modelsReady, artReady]).then(() => { if (!this.disposed) this.dress(); });
    this.scene.add(this.connections);
    SEA_ROUTES.forEach(route=>{
      for (const [a,b] of route.links) { const line = this.arc(a, b, new THREE.LineDashedMaterial({ color: 0xf4fbf6, transparent: true, opacity: .8, dashSize: .13, gapSize: .1, depthTest: false })); line.computeLineDistances(); this.scene.add(line); }
      const text=document.createElement('span');text.className='sea-label';text.textContent=route.name;host.append(text);this.routeLabels.push(text);
    });
    POSITIONS.forEach((_, id) => {
      const label = document.createElement('button'); label.className = 'region'; label.dataset.region = String(id);
      label.innerHTML = `<span class="owner-coin" aria-hidden="true"></span><span class="region-alert" aria-hidden="true"></span><span class="region-name"><b>${String(id + 1).padStart(2,'0')}</b><span class="region-title">${MAP[id].short}</span></span><span class="region-detail"></span><span class="region-compact"></span>${MAP[id].port?'<span class="port-mark" aria-hidden="true">'+mapIcon('pelabuhan','⚓')+'</span>':''}`;
      label.onclick = () => onRegion(id); host.append(label); this.labels.push(label);
    });
    this.renderer.domElement.addEventListener('click', e => { const id = this.regionAt(e.clientX,e.clientY); if (id !== null) onRegion(id); });
    this.observer = new ResizeObserver(() => this.resize()); this.observer.observe(host); this.resize(); this.render();
  }
  /** The phone layout: numbered labels in fixed slots. Matches the phone rules in styles.css. */
  private small() { return this.host.clientWidth < 735 && this.host.clientHeight < 465; }
  resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w,h,false);
    const aspect = w/h, halfW = this.small() ? Math.max(9.5, 3.9*aspect) : Math.max(BOARD_W/2+.75, 5.9*aspect), halfH = halfW/aspect;
    this.tilt = Math.min(.95, Math.max(LOW, (halfH-.55)/(BOARD_D/2+.62)));
    this.camera.zoom = 1; this.focus.set(0,0,0); this.moveCamera();
    this.host.style.setProperty('--label', String(Math.min(1.3, Math.max(1, w/1100))));
    this.camera.left = -halfW; this.camera.right=halfW; this.camera.top=halfH; this.camera.bottom=-halfH;
    this.camera.updateProjectionMatrix(); this.placeLabels();
  }
  placeLabels() {
    const w=this.host.clientWidth,h=this.host.clientHeight;
    this.camera.updateMatrixWorld();const compact=this.small();
    this.leaderSvg.setAttribute('viewBox',`0 0 ${w} ${h}`);this.leaderSvg.innerHTML='';
    POSITIONS.forEach(([x,z],id) => {
      const p=new THREE.Vector3(x,.2,z).project(this.camera), card=new THREE.Vector3(LABELS[id][0],.1,LABELS[id][1]).project(this.camera);
      const ax=(p.x+1)*w/2,ay=(-p.y+1)*h/2;
      const lx=compact?COMPACT_LABELS[id][0]*w:(card.x+1)*w/2,ly=compact?COMPACT_LABELS[id][1]*h:(-card.y+1)*h/2;
      const label=this.labels[id]; label.style.left=`${lx}px`; label.style.top=`${ly}px`;
      if(compact&&Math.hypot(lx-ax,ly-ay)>10){const line=document.createElementNS('http://www.w3.org/2000/svg','line');for(const [k,v] of Object.entries({x1:ax,y1:ay,x2:lx,y2:ly}))line.setAttribute(k,String(v));const dot=document.createElementNS('http://www.w3.org/2000/svg','circle');for(const [k,v] of Object.entries({cx:ax,cy:ay,r:2.5}))dot.setAttribute(k,String(v));this.leaderSvg.append(line,dot);}
    });
    SEA_ROUTES.forEach((r,i)=>{const s=SEA_LABELS[r.name],p=new THREE.Vector3(toBoard(s[0],s[1])[0],.1,toBoard(s[0],s[1])[1]).project(this.camera),n=this.routeLabels[i].style;n.left=`${(p.x+1)*w/2}px`;n.top=`${(-p.y+1)*h/2}px`;n.setProperty('--tilt',`${s[2]}deg`);});
  }
  update(state: GameState, legal: number[], selected: number | null, marks: Record<number, Mark> = {}, outlook: Outlook = { mine: null, threats: {}, raids: [], taken: [], links: null }) {
    const links=outlook.links,u=this.terrain.uniforms; u.selected.value=selected??-1;
    MAP.forEach((_,id) => {
      const flag=this.flags[id], owner=state.lands.find(l=>l.id===id)!.owner, color=new THREE.Color(COLORS[owner]);
      // Indonesian land keeps its natural relief; a faction's land takes the faction colour.
      u.tint.value[id].set(color.r,color.g,color.b,owner==='indonesia'?0:.72); u.legal.value[id]=legal.includes(id)?1:0;
      if(flag){flag.clothPaint.color.copy(color);flag.basePaint.color.copy(color).multiplyScalar(.85);flag.setEmblem(emblemTexture(owner));}
      const label=this.labels[id]; label.classList.toggle('legal',legal.includes(id)); label.classList.toggle('selected',selected===id);label.classList.toggle('neighbor',links!==null&&MAP[links].neighbors.includes(id));
      const mark=marks[id]??{},counters=mark.counters??[],attackers:Owner[]=[...(outlook.raids.includes(id)?['indonesia' as Owner]:[]),...(outlook.threats[id]??[])];
      label.classList.toggle('mine',owner===outlook.mine); label.classList.toggle('foreign',owner==='indonesia'); label.classList.toggle('taken',outlook.taken.includes(id)); label.classList.toggle('contested',counters.length>1);
      const called=(o:Owner)=>o==='indonesia'?'Indonesia':FACTION_META[o].name,name=called(owner);const t=MAP[id];
      label.style.setProperty('--owner',COLORS[owner]); label.setAttribute('aria-label',`${id+1}. ${t.name}, ${name}, ${t.sector}, ${t.resource}${t.port?', pelabuhan':''}${legal.includes(id)?', token boleh dipasang di sini':''}${attackers.length?`, bisa diserang ${attackers.map(called).join(', ')}`:''}${counters.map(c=>`, ${c.say}`).join('')}`);
      // Rewritten only on change, so the icons do not flicker on every update.
      const write=(cls:string,html:string)=>{const e=label.querySelector<HTMLElement>(cls)!;if(e.dataset.html!==html){e.dataset.html=html;e.innerHTML=html;}};
      const row=counters.map(c=>`<i class="counter" style="--owner:${COLORS[c.owner]}"><span class="sr">${c.say}</span><span aria-hidden="true">${c.text}</span></i>`).join('');
      write('.owner-coin',emblem(owner,ICONS[owner])); write('.region-alert',attackers.length?`⚔\uFE0E${attackers.map(o=>emblem(o,ICONS[o])).join('')}`:'');
      write('.region-detail',row||mark.note||`${mapIcon(t.resource)} ${t.resource}`); write('.region-compact',row||mapIcon(t.resource,t.resource.charAt(0)));
      label.title=`${id+1}. ${t.name} — ${counters.map(c=>c.say).join(', ')||mark.note||name} · ${t.resource}${t.port?' · Pelabuhan':''}`;
    });
    if(this.lastSelected!==links){
      this.lastSelected=links;
      for(const line of [...this.connections.children] as THREE.Mesh[]){line.geometry.dispose();(line.material as THREE.Material).dispose();this.connections.remove(line);}
      // A dark edge under a white core keeps the line readable over sea and land alike.
      if(links!==null)for(const [color,radius,order] of [[0x14344a,.075,5],[0xffffff,.042,6]])for(const neighbor of MAP[links].neighbors){const m=new THREE.Mesh(new THREE.TubeGeometry(this.path(links,neighbor),24,radius,6),new THREE.MeshBasicMaterial({color,transparent:true,depthTest:false}));m.renderOrder=order;this.connections.add(m);}
    }
  }
  regionAt(x:number,y:number):number|null {
    const target=document.elementFromPoint(x,y)?.closest<HTMLElement>('[data-region]');
    if(target) return Number(target.dataset.region);
    const r=this.renderer.domElement.getBoundingClientRect();
    if(x<r.left||x>r.right||y<r.top||y>r.bottom)return null;
    this.pointer.set((x-r.left)/r.width*2-1,-(y-r.top)/r.height*2+1); this.ray.setFromCamera(this.pointer,this.camera);
    const hit=this.ray.ray.intersectPlane(SURFACE,new THREE.Vector3()); return hit ? this.terrain.territoryAt(hit.x,hit.z) : null;
  }
  diagnostics() { return {drawCalls:this.renderer.info.render.calls,triangles:this.renderer.info.render.triangles, geometries:this.renderer.info.memory.geometries, textures:this.renderer.info.memory.textures}; }
  /** Canvas pixel of a longitude/latitude; used by browser tests. */
  screenAt(lon: number, lat: number) { const [x,z] = toBoard(lon, lat), p = new THREE.Vector3(x, .08, z).project(this.camera); return { x: (p.x + 1) * this.host.clientWidth / 2, y: (1 - p.y) * this.host.clientHeight / 2 }; }
  private path(a: number, b: number) {
    const [ax,az] = POSITIONS[a], [bx,bz] = POSITIONS[b], bend = Math.hypot(ax-bx, az-bz) * .16;
    return new THREE.QuadraticBezierCurve3(new THREE.Vector3(ax,.3,az), new THREE.Vector3((ax+bx)/2,.3,(az+bz)/2+bend), new THREE.Vector3(bx,.3,bz));
  }
  private arc(a: number, b: number, material: THREE.Material) {
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(this.path(a, b).getPoints(28)), material); line.renderOrder = 4; return line;
  }
  /** Highest ground under a piece, so nothing sinks into a mountainside. */
  private rest(x: number, z: number) { let y = 0; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) y = Math.max(y, this.terrain.heightAt(x + a * .11, z + b * .11)); return y + .02; }
  private top(id: number) { const [x,z] = POSITIONS[id]; return this.terrain.heightAt(x, z) + .02; }
  /** Stands scenery on the relief once its heights are known. */
  private dress() {
    this.flags = POSITIONS.map(([x,z], id) => { const f = makeFlag(); f.root.position.set(x, this.top(id) - .02, z); this.scene.add(f.root); return f; });
    for (const [lon, lat] of LIGHTHOUSES) { const l = makeLighthouse(); if (!l) break; const [x,z] = toBoard(lon, lat); l.position.set(x, this.terrain.heightAt(x, z), z); this.scene.add(l); }
    for (const [lon, lat, turn] of Object.values(PORTS)) { const p = makePort(), [x,z] = toBoard(lon, lat); p.scale.setScalar(.75); p.position.set(x, .02, z); p.rotation.y = turn; this.scene.add(p); }
    let seed = 20301; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647, spots: [number, number][] = [];
    for (let i = 0; i < 24000 && spots.length < 620; i++) { const x = (rand() - .5) * BOARD_W, z = (rand() - .5) * BOARD_D; if (this.terrain.territoryAt(x, z) === null || this.terrain.inland(x, z) < 14 || this.terrain.heightAt(x, z) > .3 || POSITIONS.some(p => Math.hypot(p[0] - x, p[1] - z) < .3)) continue; spots.push([x, z]); }
    const tree = makeTree(), trees = new THREE.InstancedMesh(tree.geometry, tree.material, spots.length), o = new THREE.Object3D();
    spots.forEach(([x,z], i) => { o.position.set(x, this.terrain.heightAt(x, z), z); o.scale.setScalar(.7 + rand() * .7); o.updateMatrix(); trees.setMatrixAt(i, o.matrix); }); trees.castShadow = true; this.scene.add(trees);
    this.pieceKey = ''; this.ready = true; this.onReady?.();
  }
  /** Called once heights are loaded so pieces can be placed at the right level. */
  onReady: (() => void) | null = null;
  ready = false;
  private minis = new Map<string, string>();
  /** A small picture of a token's miniature in the faction colour, for the token tray. Empty until the models are in. */
  miniature(token: number, color: string): string {
    const key = `${token}/${color}`, known = this.minis.get(key); if (known !== undefined || !this.ready) return known ?? '';
    const size = 168, unit = makeUnit(token, color), scene = new THREE.Scene(), target = new THREE.WebGLRenderTarget(size, size, { samples: 4, colorSpace: THREE.SRGBColorSpace }), sun = new THREE.DirectionalLight(0xfff1d2, 3);
    unit.rotation.y = .5; sun.position.set(-4, 9, 6); scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7a66, 2.2), sun, unit); scene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(unit, true), middle = box.getCenter(new THREE.Vector3()), r = box.getSize(new THREE.Vector3()).length() * .46, camera = new THREE.OrthographicCamera(-r, r, r, -r, .1, 30);
    camera.position.set(0, 7, 9).add(middle); camera.lookAt(middle);
    const gl = this.renderer, clear = gl.getClearColor(new THREE.Color()), alpha = gl.getClearAlpha(), pixels = new Uint8Array(size * size * 4);
    gl.setClearColor(0, 0); gl.setRenderTarget(target); gl.clear(); gl.render(scene, camera); gl.readRenderTargetPixels(target, 0, 0, size, size, pixels); gl.setRenderTarget(null); gl.setClearColor(clear, alpha); target.dispose();
    const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d')!, image = x.createImageData(size, size);
    for (let y = 0; y < size; y++) image.data.set(pixels.subarray((size - 1 - y) * size * 4, (size - y) * size * 4), y * size * 4);
    x.putImageData(image, 0, 0); const url = c.toDataURL(); this.minis.set(key, url); return url;
  }
  /** Pieces currently lying on the board. Newly added ones drop in from above. */
  setPieces(list: Piece[], animate = true) {
    const keys = list.map(p => `${p.territory}/${p.owner}/${p.token}`), key = keys.join('|');
    if (key === this.pieceKey) return;
    this.pieceKey = key; this.pieces.clear(); this.drops = [];
    const before = this.known; this.known = new Set(keys);
    const per = new Map<number, number>();
    list.forEach((p, i) => {
      const n = per.get(p.territory) ?? 0, total = list.filter(q => q.territory === p.territory).length; per.set(p.territory, n + 1);
      const node = p.token === null ? makeDisc(COLORS[p.owner], ICONS[p.owner], backTexture(p.owner)) : makeUnit(p.token, COLORS[p.owner]);
      if (p.token !== null) { const b = badge(p.token === 0 ? '0' : String(p.token), COLORS[p.owner], .44); b.position.y = p.token === 0 ? 1.3 : p.token === 2 ? 1.25 : p.token === 1 ? .75 : 1; node.add(b); }
      const [x,z] = POSITIONS[p.territory]; const px = x + (n - (total - 1) / 2) * .46, floor = this.rest(px, z + .24) + (p.token === null ? .14 : 0); // face-down tokens rest on the treetops
       node.position.set(px, floor, z + .24); node.scale.setScalar(ON_MAP); this.pieces.add(node);
      if (animate && !before.has(keys[i])) { node.position.y = floor + 2.4; this.drops.push({ node, t: -i * .03, floor }); }
    });
  }
  setNight(on: boolean) { this.nightTo = on ? 1 : 0; }
  /** Plays one reveal: face-down tokens arrive, flip, clash, and the winner keeps the island. */
  playBattles(battles: Battle[], big: boolean, hooks: BattleHooks) {
    this.cancelBattle();
    const single = battles.length === 1, actors: Actor[] = [];
    for (const b of battles) {
      const [x,z] = POSITIONS[b.territory], center = new THREE.Vector3(x, this.rest(x, z), z), owners = Object.keys(b.totals) as Owner[];
      owners.forEach((owner, i) => {
        const order = b.orders[owner], total = b.totals[owner]!, angle = -Math.PI / 2 - (i + .5) / owners.length * Math.PI * 2 /* nobody at the top centre, under the banner */, radius = single ? 1.5 : .5;
        const root = new THREE.Group(), token = order ?? -1, unit = makeUnit(token, COLORS[owner]), plus = total - (order ?? 0);
        const tag = badge(order === undefined ? `+${total}` : plus > 0 ? `${order}+${plus}` : String(order), COLORS[owner], single ? .5 : .42); tag.position.y = token === 0 ? 1.35 : token === 2 ? 1.45 : token === 1 ? .78 : 1.05;
        const disc = order === undefined ? null : makeDisc(COLORS[owner], ICONS[owner], backTexture(owner));
        const ring = center.clone().add(new THREE.Vector3(Math.cos(angle) * radius, .05, Math.sin(angle) * radius * .85));
        unit.rotation.y = Math.PI - angle; unit.visible = tag.visible = !disc; root.add(unit, tag); if (disc) root.add(disc);
        const from = ring.clone().add(new THREE.Vector3(Math.cos(angle) * 2.5, 1.6, Math.sin(angle) * 2.5)); root.position.copy(from); this.stage.add(root);
        actors.push({ root, disc, unit, tag, from, ring, center, wins: owner === b.winner, token, color: COLORS[owner], spin: (i % 2 ? 1 : -1) * (5 + i) });
      });
    }
    const openAt = single ? big ? 1.75 : 1.15 : .8, chargeAt = openAt + (single ? .95 : .6), hitAt = chargeAt + .28;
    this.show = { t: 0, battles, actors, hooks, fired: 0, openAt, chargeAt, hitAt, endAt: hitAt + (single ? 1.5 : 1), big };
    if (single) { const [x,z] = POSITIONS[battles[0].territory]; this.focusTo.set(x, 0, z - (this.small() ? .75 : .35)); this.zoomTo = big ? 2.9 : 2.35; this.host.classList.add('battle-focus'); }
  }
  cancelBattle() {
    this.show = null; this.stage.clear(); this.shock.visible = false; this.focusTo.set(0, 0, 0); this.zoomTo = 1; this.host.classList.remove('battle-focus');
  }
  private moveCamera() {
    const j = this.shake, sx = j ? (Math.random() - .5) * j : 0, sy = j ? (Math.random() - .5) * j : 0;
    // Close-ups always return to the low angle, where the miniatures look their best.
    const close = Math.min(1, Math.max(0, this.camera.zoom - 1)), up = this.tilt + (LOW - this.tilt) * close;
    this.camera.rotation.set(-Math.asin(up), 0, 0);
    this.camera.position.set(this.focus.x + sx, DISTANCE * up + sy, DISTANCE * Math.sqrt(1 - up * up) + this.focus.z); this.camera.updateProjectionMatrix();
  }
  private animate(dt: number) {
    this.terrain.uniforms.time.value += dt; this.night += (this.nightTo - this.night) * Math.min(1, dt * 1.6);
    this.terrain.uniforms.night.value = this.night; this.sun.intensity = 3.1 - this.night * 1.7; this.sky.intensity = 2.3 - this.night * .9;
    const t = this.terrain.uniforms.time.value as number;
    this.flags.forEach((f, i) => { f.cloth.rotation.y = Math.sin(t * 2.2 + i) * .28; });
    const ease = 1 - Math.exp(-dt * 6.5); this.focus.lerp(this.focusTo, ease); this.camera.zoom += (this.zoomTo - this.camera.zoom) * ease;
    this.shake = Math.max(0, this.shake - dt * .9); this.moveCamera();
    for (const d of this.drops) { d.t += dt; const k = Math.min(1, Math.max(0, d.t / .34)); d.node.position.y = d.floor + 2.4 * (1 - k * k); const q = k >= 1 ? Math.exp(-(d.t - .34) * 9) * Math.sin((d.t - .34) * 26) * .22 : 0; d.node.scale.set((1 + q) * ON_MAP, (1 - q) * ON_MAP, (1 + q) * ON_MAP); }
    this.drops = this.drops.filter(d => d.t < 1);
    for (const [id, age] of this.bump) { const next = age + dt; this.terrain.uniforms.flash.value[id] = Math.max(0, .85 * (1 - next / .9)); if (next > .9) this.bump.delete(id); else this.bump.set(id, next); }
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
        else if (a.token === 0) { if (a.husk) a.root.position.y = a.center.y; else a.root.visible = false; }
        else { a.root.position.addScaledVector(a.ring.clone().sub(a.center).normalize(), dt * 5); a.root.position.y = a.center.y + k * 4.2 - k * k * 5.5; a.unit.rotation.z += a.spin * dt; a.unit.rotation.x += a.spin * .6 * dt; a.tag.visible = false; a.unit.scale.setScalar(Math.max(.01, 1.1 - k)); }
      }
    }
    fire(0, .5, () => s.hooks.suspense(s.openAt - .5));
    fire(1, s.openAt, () => { for (const a of s.actors) { if (a.disc) a.disc.visible = false; a.unit.visible = a.tag.visible = true; a.unit.scale.setScalar(.01); } s.hooks.open(); });
    fire(2, s.chargeAt, () => s.hooks.charge());
    fire(3, s.hitAt, () => {
      const contested = s.battles.length === 1; let popped = false;
      for (const b of s.battles) {
        const [x,z] = POSITIONS[b.territory], at = new THREE.Vector3(x, this.top(b.territory) + .3, z), here = s.actors.filter(a => a.center.x === x && a.center.z === z);
        for (const a of here) if (a.token === 0 && !a.wins) { popped = true; this.burst.emit(a.root.position.clone().setY(1.1), [a.color, '#fff4cf', '#ff8fa3'], 26, 2.6); const husk = makeHusk(a.color); if (husk) { a.husk = true; a.root.visible = true; a.unit.visible = a.tag.visible = false; a.root.add(husk); } }
        if (contested || b.winner !== b.previousOwner) this.burst.emit(at, [COLORS[b.winner], '#fff1c4', '#ffb347'], contested ? s.big ? 90 : 55 : 14, contested ? s.big ? 5 : 3.8 : 2);
        if (b.winner !== b.previousOwner) this.bump.set(b.territory, 0);
      }
      if (contested) { const [x,z] = POSITIONS[s.battles[0].territory]; this.shock.position.set(x, this.top(s.battles[0].territory) + .08, z); this.shock.scale.setScalar(.35); (this.shock.material as THREE.MeshBasicMaterial).opacity = .9; this.shock.visible = true; this.shake = s.big ? .62 : .36; }
      s.hooks.impact(popped);
    });
    fire(4, s.hitAt + .22, () => s.hooks.result());
    fire(5, s.endAt, () => s.hooks.done());
  }
  private render = () => { if(this.disposed)return; const now=performance.now(),dt=Math.min(.05,Math.max(0,(now-this.last)/1000)); this.last=now; if(!this.frozen)this.animate(dt); this.renderer.render(this.scene,this.camera); this.frame=requestAnimationFrame(this.render); };
  dispose() { this.disposed=true; cancelAnimationFrame(this.frame); this.observer.disconnect(); this.scene.traverse(o=>{if(o instanceof THREE.Mesh || o instanceof THREE.Line){o.geometry.dispose();const ms=Array.isArray(o.material)?o.material:[o.material];ms.forEach(m=>m.dispose());}});disposeFx();this.terrain.dispose();this.renderer.dispose(); }
}
