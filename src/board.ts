import * as THREE from 'three';
import type { GameState, Owner } from './core/types';
import { NUSANTARA_TERRITORIES as MAP, SEA_ROUTES } from './core/map';
import { FACTION_META } from './core/data';

export const POSITIONS = MAP.map(t=>[t.x,t.z]);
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
    this.camera.position.set(0, 11, 8);
    this.camera.lookAt(0, 0, .2);
    this.scene.add(new THREE.HemisphereLight(0xe0f5ff, 0x34564a, 2.7));
    const sun = new THREE.DirectionalLight(0xfff1d2, 3.2); sun.position.set(-4, 10, 5); this.scene.add(sun);
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(100,100), new THREE.MeshStandardMaterial({color:0x173f4a, roughness:.95}));
    sea.rotation.x = -Math.PI / 2; sea.position.y = -.18; this.scene.add(sea);
    const grid = new THREE.GridHelper(32, 32, 0x32606a, 0x224e59); grid.position.y = -.16; this.scene.add(grid);
    this.scene.add(this.connections);
    SEA_ROUTES.forEach(route=>{
      for(const [a,b] of route.links){const t=MAP[a],u=MAP[b];const curve=new THREE.QuadraticBezierCurve3(new THREE.Vector3(t.x,.32,t.z),new THREE.Vector3((t.x+u.x)/2,.32,(t.z+u.z)/2-.22),new THREE.Vector3(u.x,.32,u.z));const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(18)),new THREE.LineDashedMaterial({color:0xc9b47a,transparent:true,opacity:.65,dashSize:.13,gapSize:.1}));line.computeLineDistances();this.scene.add(line);}
      const text=document.createElement('span');text.className='sea-label';text.textContent=route.name;host.append(text);this.routeLabels.push(text);
    });
    POSITIONS.forEach(([x,z], id) => {
      const shape = new THREE.Shape(coast[id].map(([a,b]) => new THREE.Vector2(a,-b)));
      const geometry = new THREE.ExtrudeGeometry(shape, {depth:.24, bevelEnabled:true, bevelSegments:1, steps:1, bevelSize:.045, bevelThickness:.045});
      geometry.rotateX(-Math.PI/2);
      const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({color:0xeeeeee, roughness:.85, flatShading:true}));
      mesh.position.set(x,0,z); mesh.userData.id = id; this.scene.add(mesh); this.meshes.push(mesh);
      const outline = new THREE.LineSegments(new THREE.EdgesGeometry(geometry, 30), new THREE.LineBasicMaterial({color:0x152f38, transparent:true, opacity:.25}));
      mesh.add(outline);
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
    this.renderer.setSize(w,h,false);
    const aspect = w/h, halfW = Math.max(9.15, 4.25*aspect), halfH = halfW/aspect;
    this.camera.left = -halfW; this.camera.right=halfW; this.camera.top=halfH; this.camera.bottom=-halfH;
    this.camera.updateProjectionMatrix(); this.placeLabels();
  }
  placeLabels() {
    const w=this.host.clientWidth,h=this.host.clientHeight;
    const compact=w<700&&h<350;
    this.leaderSvg.setAttribute('viewBox',`0 0 ${w} ${h}`);this.leaderSvg.innerHTML='';
    POSITIONS.forEach(([x,z],id) => {
      const p=new THREE.Vector3(x,.4,z).project(this.camera);
      const ax=(p.x+1)*w/2,ay=(-p.y+1)*h/2;
      const lx=compact?COMPACT_LABELS[id][0]*w:ax,ly=compact?COMPACT_LABELS[id][1]*h:ay;
      const label=this.labels[id]; label.style.left=`${lx}px`; label.style.top=`${ly}px`;
      if(compact&&Math.hypot(lx-ax,ly-ay)>10){const line=document.createElementNS('http://www.w3.org/2000/svg','line');for(const [k,v] of Object.entries({x1:ax,y1:ay,x2:lx,y2:ly}))line.setAttribute(k,String(v));this.leaderSvg.append(line);}
    });
    SEA_ROUTES.forEach((r,i)=>{const p=new THREE.Vector3(r.label.x,.35,r.label.z).project(this.camera);this.routeLabels[i].style.left=`${(p.x+1)*w/2}px`;this.routeLabels[i].style.top=`${(-p.y+1)*h/2}px`;});
  }
  update(state: GameState, legal: number[], selected: number | null, details: Record<number,string> = {}) {
    this.meshes.forEach((m,id) => {
      const owner=state.lands.find(l=>l.id===id)!.owner;
      const mat=m.material as THREE.MeshStandardMaterial;
      mat.color.set(COLORS[owner]); mat.emissive.set(legal.includes(id) ? '#4c7264' : '#000000'); mat.emissiveIntensity = .25;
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
      if(selected!==null)for(const neighbor of MAP[selected].neighbors){const a=MAP[selected],b=MAP[neighbor];const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(a.x,.37,a.z),new THREE.Vector3(b.x,.37,b.z)]),new THREE.LineBasicMaterial({color:0xead293,transparent:true,opacity:.5}));this.connections.add(line);}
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
  private render = () => { if(this.disposed)return; this.renderer.render(this.scene,this.camera); this.frame=requestAnimationFrame(this.render); };
  dispose() { this.disposed=true; cancelAnimationFrame(this.frame); this.observer.disconnect(); this.scene.traverse(o=>{if(o instanceof THREE.Mesh || o instanceof THREE.Line){o.geometry.dispose();const ms=Array.isArray(o.material)?o.material:[o.material];ms.forEach(m=>m.dispose());}});this.renderer.dispose(); }
}
