import './styles.css';
import { Board, COLORS, ICONS } from './board';
import { FACTIONS, type Faction, type Pact, type Plans, type President, type Token, type Battle, type Owner } from './core/types';
import { createGame, legalTerritories, completePlan, resolveRound, scoreGame, indonesiaCount, generateIndonesiaOrders, BALANCE_RULES } from './core/engine';
import { TERRITORIES, FACTION_META, PRESIDENT_META, PRESIDENTS } from './core/data';
import { choosePlan, observe, choosePacts, aiReply, chooseRussiaSwap } from './core/ai';
import { SEA_ROUTES } from './core/map';

type Phase = 'menu' | 'news' | 'nego' | 'place' | 'russia' | 'duel' | 'reveal' | 'score' | 'finished';
interface Duel { a: Faction; b: Faction; territory: number; owner: Owner }
const PHASES = ['Kabar Istana','Nego','Pasang token','Tukar Konsorsium','Buka','Skor'];
const TOKEN_NAMES: Record<Token,string> = {3:'Kapal induk',2:'Jet',1:'Kapal patroli',0:'Gertak'};
const factionName=(f:Owner)=>f==='indonesia'?'Indonesia':FACTION_META[f].name;
const escape=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const territoryName=(id:number)=>TERRITORIES.find(t=>t.id===id)!.name;
const randomAt=(seed:number,...keys:number[])=>{let n=seed>>>0;for(const k of keys){n=Math.imul(n^k^0x9e3779b9,0x85ebca6b)>>>0;n^=n>>>13;}return(n>>>0)/4294967296;};

class GeoGame {
  state=createGame(2030);
  phase:Phase='menu';
  humans:Faction[]=['as']; active:Faction='as'; turnIndex=0;
  plans:Plans={as:[],china:[],rusia:[],aus:[]};
  pacts:Pact[]=[]; offers:{from:Faction;to:Faction}[]=[];
  choices:Record<Faction,'setia'|'khianat'>={as:'setia',china:'setia',rusia:'setia',aus:'setia'};
  selectedToken:Token|null=null; selectedLand:number|null=null;
  chat:string[]=[]; notice=''; cover=false; timer=true; autoDuel=false; reduced=false;
  clock=0; deadline=0; paused=false; secondsFrame=0;
  result:ReturnType<typeof resolveRound>|null=null;
  revealGroups:Battle[][]=[]; revealIndex=0;
  swaps:number[]=[]; swapUsed=false;
  duels:Duel[]=[]; duelIndex=0; duelWinners=new Map<number,Faction>();
  duelStart=0; duelHits:[number|null,number|null]=[null,null]; duelPosition=0; duelPauseElapsed=0;
  lastSeed=2030; board:Board;
  root=document.querySelector<HTMLElement>('#app')!;
  constructor(){
    this.root.innerHTML=`<header class="topbar"><div class="brand"><span class="brand-mark">NT</span><span>GEO-POLITIK INDONESIA 2030<b>NUSA TELIKUNG</b></span><small>PROTOTIPE · TAHAP 2</small></div><div id="top-status"></div><button class="icon-button" id="rules-button" title="Aturan dan bantuan">?</button></header>
    <nav id="phase-strip" aria-label="Fase permainan"></nav><div class="game-layout"><section id="board-area" aria-label="Peta wilayah Indonesia"><div class="map-caption">KEPULAUAN INDONESIA <span>18 WILAYAH / 3 SEKTOR · SULAWESI PUSAT PEREBUTAN</span></div><div class="compass">U<br>↑</div><div class="map-key"><span style="--key:${COLORS.indonesia}"></span> Indonesia harus di bawah 4 wilayah di akhir ronde 6</div></section><aside id="control-panel" aria-live="polite"></aside></div><footer id="scoreboard"></footer><div id="modal-host"></div><div id="toast" role="status"></div>`;
    this.board=new Board(document.querySelector('#board-area')!, id=>this.selectLand(id));
    document.querySelector('#rules-button')!.addEventListener('click',()=>this.showRules());
    document.addEventListener('keydown',e=>{if(this.phase==='duel'&&!this.cover){if(e.key.toLowerCase()==='a')this.hit(0);if(e.key.toLowerCase()==='l')this.hit(1);}});
    document.addEventListener('visibilitychange',()=>{if(document.hidden && this.phase!=='menu' && this.phase!=='finished') this.pauseForPrivacy();});
    setInterval(()=>this.tick(),100);
    this.render(); this.menu(); this.frame();
    if(import.meta.env.DEV || new URLSearchParams(location.search).has('qa')) {
      window.__THREE_GAME_TEST_HOOKS__={
        seed:(n)=>{this.lastSeed=n;},
        setState:async(name)=>{if(!['active-play','hub-inspection'].includes(name))throw new Error(`Unknown state ${name}`);this.start(1,'as',this.lastSeed,undefined,false,true);this.beginNego(0,false);this.beginPlace(0,false);if(name==='hub-inspection')this.selectLand(10);return{state:name};},
        setPausedForScreenshot:(paused)=>{this.paused=paused;},
        setReducedMotion:(v)=>{this.reduced=v;},hideDebugUi:()=>{},
      };
    }
  }
  private frame=()=>{
    if(this.phase==='duel'&&!this.cover&&!this.paused){
      this.duelPosition=(1-Math.cos((performance.now()-this.duelStart)/370))/2;
      const needle=document.querySelector<HTMLElement>('#needle'); if(needle)needle.style.left=`${this.duelPosition*100}%`;
      const left=Math.max(0,5-(performance.now()-this.duelStart)/1000);
      const time=document.querySelector('#duel-time');if(time)time.textContent=left.toFixed(1);
      if(left<=0)this.finishDuel();
    }
    this.secondsFrame++;
    if(this.secondsFrame%30===0 && (import.meta.env.DEV||new URLSearchParams(location.search).has('qa'))){
      const info=this.board.diagnostics(),c=this.board.renderer.domElement;
      window.__THREE_GAME_DIAGNOSTICS__={frame:this.secondsFrame,elapsed:performance.now()/1000,score:this.state.round,targetScore:6,complete:this.state.status==='finished',player:{position:{x:0,y:0,z:0},speed:0},renderer:{calls:info.drawCalls,triangles:info.triangles,geometries:info.geometries,textures:info.textures},canvas:{clientWidth:c.clientWidth,clientHeight:c.clientHeight,width:c.width,height:c.height,dpr:this.board.renderer.getPixelRatio()}};
    }
    requestAnimationFrame(this.frame);
  };
  private menu(){
    this.phase='menu';this.cover=false;this.clock=0;
    document.querySelector('#modal-host')!.innerHTML=`<div class="screen-overlay menu-overlay"><section class="menu-sheet"><div class="eyebrow">STRATEGI RAHASIA · 1–4 MANUSIA · SATU PERANGKAT</div><h1>Nusa<br><em>Telikung</em></h1><p class="lead">Empat faksi. Empat token. Satu kepulauan.<br>Buat janji, pasang gertakan, dan rebut wilayah.</p><div class="fiction">Skenario fiksi. Bukan gambaran peristiwa atau kebijakan nyata.</div><form id="start-form"><div class="form-grid"><label>Manusia<select name="humans"><option value="1">1 manusia + 3 AI</option><option value="2">2 manusia + 2 AI</option><option value="3">3 manusia + 1 AI</option><option value="4">4 manusia</option></select></label><label>Kursi pertama<select name="faction">${FACTIONS.map(f=>`<option value="${f}">${FACTION_META[f].name}</option>`).join('')}</select></label><label>Presiden<select name="president"><option value="">Acak</option>${PRESIDENTS.map(p=>`<option value="${p}">${PRESIDENT_META[p].title}</option>`).join('')}</select></label><label>Seed permainan<input name="seed" type="number" value="${this.lastSeed}" min="1" max="2147483647"></label></div><div class="settings"><label><input type="checkbox" name="timer" checked> Timer fase</label><label><input type="checkbox" name="auto"> Duel otomatis</label><label><input type="checkbox" name="reduced"> Kurangi gerakan</label></div><button class="primary start-button" type="submit">Mulai permainan <span>→</span></button></form><button class="text-button" id="quick-rules">Baca cara bermain</button><small class="slice-note">18 wilayah · 3 sektor · Sulawesi pusat perebutan<br>Logistik / Dana / Intel hanya label. Versi uji aturan. Efek, suara, potret, dan tutorial interaktif menyusul setelah masukan Anda.</small></section><div class="menu-aside"><span class="big-coordinate">0° 47′ S<br>117° 19′ E</span><div class="menu-stamp">ARSIP FIKSI<br><strong>2030</strong></div></div></div>`;
    document.querySelector('#start-form')!.addEventListener('submit',e=>{e.preventDefault();const form=new FormData(e.target as HTMLFormElement);this.reduced=form.has('reduced');this.start(Number(form.get('humans')),form.get('faction') as Faction,Number(form.get('seed'))||2030,(form.get('president')||undefined) as President|undefined,form.has('timer'),form.has('auto'));});
    document.querySelector('#quick-rules')!.addEventListener('click',()=>this.showRules());
    this.render();
  }
  start(count:number,first:Faction,seed:number,president:President|undefined,timer:boolean,auto:boolean){
    this.lastSeed=seed;this.state=createGame(seed,president);this.humans=[first,...FACTIONS.filter(f=>f!==first)].slice(0,count);
    this.active=first;this.timer=timer;this.autoDuel=auto;this.result=null;this.chat=[];this.cover=false;this.paused=false;
    document.querySelector('#modal-host')!.innerHTML='';this.prepareRound();this.changePhase('news',15);
  }
  prepareRound(){
    this.plans={as:[],china:[],rusia:[],aus:[]};this.choices={as:'setia',china:'setia',rusia:'setia',aus:'setia'};
    this.pacts=choosePacts(this.state,this.state.seed+this.state.round*991).filter(p=>!this.humans.includes(p.a)&&!this.humans.includes(p.b));
    this.offers=[];this.chat=[];this.notice='';this.selectedLand=null;this.selectedToken=null;this.swaps=[];this.swapUsed=false;this.result=null;this.duelWinners.clear();
  }
  private changePhase(p:Phase,seconds:number){this.phase=p;this.clock=seconds;this.deadline=performance.now()+seconds*1000;this.notice='';this.render();}
  private beginNego(index:number,cover=true){this.turnIndex=index;this.active=this.humans[index];this.changePhase('nego',60);if(cover&&this.humans.length>1)this.handoff();}
  private beginPlace(index:number,cover=true){this.turnIndex=index;this.active=this.humans[index];this.selectedToken=null;this.selectedLand=null;this.changePhase('place',45);if(cover&&this.humans.length>1)this.handoff();}
  private beginRussia(){
    // Plans are chosen after public negotiations; no AI receives human plans.
    for(const f of FACTIONS)if(!this.humans.includes(f))this.plans[f]=choosePlan(observe(this.state,f),this.state.seed+this.state.round*721+FACTIONS.indexOf(f)*197);
    this.selectedToken=null;this.selectedLand=null;this.active='rusia';this.changePhase('russia',10);
    if(this.humans.includes('rusia')){if(this.humans.length>1)this.handoff();}
    else { // AI reads positions of backs only, never opponents' token values.
      const backs=FACTIONS.flatMap(faction=>this.plans[faction].map(o=>({faction:faction as Owner,territory:o.territory})));
      backs.push(...generateIndonesiaOrders(this.state).map(o=>({faction:'indonesia' as Owner,territory:o.territory})));
      this.plans.rusia=chooseRussiaSwap(observe(this.state,'rusia'),this.plans.rusia,backs);this.swapUsed=true;
    }
    this.render();
  }
  private handoff(){
    this.cover=true;this.selectedToken=null;this.selectedLand=null;this.render();
    document.querySelector('#modal-host')!.innerHTML=`<div class="screen-overlay privacy-overlay"><section class="privacy-sheet"><span class="lock-mark">▣</span><div class="eyebrow">LAYAR PRIVASI</div><h2>Serahkan ke pemain berikutnya</h2><p>Giliran <strong style="color:${COLORS[this.active]}">${factionName(this.active)}</strong>.<br>Pastikan pemain lain tidak melihat layar.</p><button class="primary" id="uncover">Saya pemain ${factionName(this.active)} →</button></section></div>`;
    document.querySelector('#uncover')!.addEventListener('click',()=>{this.cover=false;document.querySelector('#modal-host')!.innerHTML='';this.deadline=performance.now()+this.clock*1000;this.render();});
  }
  private pauseForPrivacy(){
    if(this.cover||this.paused)return;
    this.clock=Math.max(0,Math.ceil((this.deadline-performance.now())/1000));this.duelPauseElapsed=performance.now()-this.duelStart;this.cover=true;this.render();
    document.querySelector('#modal-host')!.innerHTML=`<div class="screen-overlay privacy-overlay"><section class="privacy-sheet"><h2>Permainan dijeda</h2><p>Waktu berhenti selama layar ditutup.</p><button class="primary" id="resume">Lanjutkan</button></section></div>`;
    document.querySelector('#resume')!.addEventListener('click',()=>{this.cover=false;this.deadline=performance.now()+this.clock*1000;if(this.phase==='duel')this.duelStart=performance.now()-this.duelPauseElapsed;document.querySelector('#modal-host')!.innerHTML='';this.render();});
  }
  private tick(){
    if(this.cover||this.paused||!this.timer||['menu','finished','duel'].includes(this.phase))return;
    const next=Math.max(0,Math.ceil((this.deadline-performance.now())/1000));
    if(next!==this.clock){this.clock=next;const el=document.querySelector('#timer-value');if(el)el.textContent=`${next} dtk`;}
    if(next===0)this.advance();
  }
  advance(){
    if(this.cover||this.paused)return;
    switch(this.phase){
      case 'news':this.beginNego(0,false);break;
      case 'nego':if(this.turnIndex+1<this.humans.length)this.beginNego(this.turnIndex+1);else this.beginPlace(0);break;
      case 'place':{
        this.plans[this.active]=completePlan(this.state,this.active,this.plans[this.active],this.state.seed+this.state.round*503+this.turnIndex);
        if(this.turnIndex+1<this.humans.length)this.beginPlace(this.turnIndex+1);else this.beginRussia();break;
      }
      case 'russia':this.prepareReveal();break;
      case 'reveal':this.nextBattle();break;
      case 'score':if(this.state.status==='finished'){this.changePhase('finished',0);}else{this.prepareRound();this.changePhase('news',15);}break;
    }
  }
  selectLand(id:number){
    if(this.cover||this.phase==='menu')return;
    this.selectedLand=id;
    if(this.phase==='place'&&this.selectedToken!==null)this.place(this.selectedToken,id);
    else if(this.phase==='russia'&&this.humans.includes('rusia')&&!this.swapUsed&&this.plans.rusia.some(o=>o.territory===id))this.toggleSwap(id);
    this.render();
  }
  private place(token:Token,id:number){
    const current=this.plans[this.active];
    const next=current.filter(o=>o.token!==token&&o.territory!==id);next.push({token,territory:id});
    const filled=completePlan(this.state,this.active,next,this.state.seed+17);
    if(!next.every(o=>filled.some(v=>v.token===o.token&&v.territory===o.territory))){this.toast('Wilayah di luar jangkauan. Koalisi Utara hanya punya satu penempatan jauh.');return;}
    this.plans[this.active]=next;this.selectedLand=id;this.selectedToken=null;this.notice=`Token ${token===0?'Gertak':token} dipasang di ${territoryName(id)}.`;this.render();
  }
  private legalForSelected(){
    if(this.phase!=='place'||this.cover)return[];
    const base=legalTerritories(this.state,this.active);
    if(this.selectedToken===null)return base;
    const rest=this.plans[this.active].filter(o=>o.token!==this.selectedToken);
    const remoteUsed=rest.some(o=>!base.includes(o.territory));
    return TERRITORIES.map(t=>t.id).filter(id=>!rest.some(o=>o.territory===id)&&(base.includes(id)||(this.active==='as'&&!remoteUsed)));
  }
  private toggleSwap(id:number){if(this.swapUsed)return;this.swaps=this.swaps.includes(id)?this.swaps.filter(v=>v!==id):[...this.swaps.slice(-1),id];this.render();}
  private sendMessage(){
    const target=(document.querySelector('#nego-target') as HTMLSelectElement).value as Faction;
    const kind=(document.querySelector('#nego-kind') as HTMLSelectElement).value;
    const id=Number((document.querySelector('#nego-land') as HTMLSelectElement).value);
    const phrase=kind==='pakta'?'menawarkan Pakta':`${kind==='janji'?'berjanji tidak menyerang':kind==='ancam'?'mengancam':'mengajak menyerang Indonesia di'} ${territoryName(id)}`;
    this.chat.push(`${factionName(this.active)} → ${factionName(target)}: ${phrase}.`);
    if(kind==='pakta'){
      if(this.pacts.some(p=>[p.a,p.b].includes(this.active)||[p.a,p.b].includes(target))){this.toast('Salah satu pemain sudah terikat Pakta.');this.render();return;}
      if(this.humans.includes(target)){if(!this.offers.some(o=>o.from===this.active&&o.to===target))this.offers.push({from:this.active,to:target});this.chat.push('Tawaran menunggu jawaban pada giliran penerima.');}
      else {const reply=aiReply(observe(this.state,target),this.active,kind,id,this.state.seed+this.chat.length*163+this.state.round);this.chat.push(`${factionName(target)}: ${reply.text}`);if(reply.accepted)this.pacts.push({a:this.active,b:target,choiceA:'setia',choiceB:randomAt(this.state.seed,this.state.round,FACTIONS.indexOf(target),69)<.23?'khianat':'setia'});}
    }else {
      const reply=!this.humans.includes(target)?aiReply(observe(this.state,target),this.active,kind,id,this.state.seed+this.chat.length*163):null;
      if(reply)this.chat.push(`${factionName(target)}: ${reply.text}`);
      this.state.negotiations??=[];
      this.state.negotiations.push({round:this.state.round,from:this.active,to:target,kind:kind as 'janji'|'ancam'|'ajak',territory:id,accepted:reply?.accepted??true});
      if(kind==='janji'&&reply?.accepted)this.state.negotiations.push({round:this.state.round,from:target,to:this.active,kind:'janji',territory:id,accepted:true});
    }
    this.render();
  }
  private acceptOffer(index:number,accepted:boolean){
    const offer=this.offers[index];if(!offer||offer.to!==this.active)return;
    if(accepted&&this.pacts.some(p=>[p.a,p.b].includes(offer.from)||[p.a,p.b].includes(offer.to))){this.chat.push(`Tawaran Pakta tidak lagi tersedia: salah satu pihak sudah terikat Pakta.`);this.offers.splice(index,1);this.render();return;}
    if(accepted)this.pacts.push({a:offer.from,b:offer.to,choiceA:'setia',choiceB:'setia'});
    this.chat.push(`${factionName(this.active)} ${accepted?'menerima':'menolak'} tawaran Pakta ${factionName(offer.from)}.`);this.offers.splice(index,1);this.render();
  }
  private prepareReveal(){
    this.pacts=this.pacts.map(p=>({...p,choiceA:this.humans.includes(p.a)?this.choices[p.a]:p.choiceA,choiceB:this.humans.includes(p.b)?this.choices[p.b]:p.choiceB}));
    this.duels=[];this.duelIndex=0;
    if(!this.autoDuel){
      resolveRound(this.state,this.plans,this.pacts,(a,b,territory,owner)=>{if(this.humans.includes(a)||this.humans.includes(b))this.duels.push({a,b,territory,owner});return randomAt(this.state.seed,this.state.round,territory,912)<.5?a:b;});
    }
    if(this.duels.length)this.beginDuel();else this.resolve();
  }
  private beginDuel(){
    this.duelHits=[null,null];this.duelPosition=0;this.changePhase('duel',5);this.duelStart=performance.now();
    const d=this.duels[this.duelIndex];
    [d.a,d.b].forEach((f,i)=>{if(!this.humans.includes(f))this.duelHits[i]=.05+randomAt(this.state.seed,this.state.round,d.territory,i+51)*.8;});
  }
  private hit(side:0|1){
    if(this.phase!=='duel'||this.cover||this.paused||this.duelHits[side]!==null)return;
    const duel=this.duels[this.duelIndex];if(!this.humans.includes(side===0?duel.a:duel.b))return;
    this.duelHits[side]=Math.abs(this.duelPosition-.5)*2;
    const btn=document.querySelector<HTMLButtonElement>(`#duel-${side}`);if(btn){btn.disabled=true;btn.textContent='Terkunci ✓';}
    if(this.duelHits.every(v=>v!==null))this.finishDuel();
  }
  private finishDuel(){
    if(this.phase!=='duel')return;
    const d=this.duels[this.duelIndex],a=this.duelHits[0]??2,b=this.duelHits[1]??2;
    const winner=a<b?d.a:b<a?d.b:d.owner===d.a||d.owner===d.b?d.owner:randomAt(this.state.seed,this.state.round,d.territory,13)<.5?d.a:d.b;
    this.duelWinners.set(d.territory,winner as Faction);this.duelIndex++;
    if(this.duelIndex<this.duels.length)this.beginDuel();else this.resolve();
  }
  private resolve(){
    this.cover=false;document.querySelector('#modal-host')!.innerHTML='';
    this.result=resolveRound(this.state,this.plans,this.pacts,this.autoDuel?undefined:(a,b,id)=>this.duelWinners.get(id)??(randomAt(this.state.seed,this.state.round,id,912)<.5?a:b));
    const quiet=this.result.result.battles.filter(b=>Object.keys(b.orders).length<=1);
    const busy=this.result.result.battles.filter(b=>Object.keys(b.orders).length>1).sort((a,b)=>Object.keys(a.orders).length-Object.keys(b.orders).length||Math.max(...Object.values(a.totals) as number[])-Math.max(...Object.values(b.totals) as number[]));
    this.revealGroups=[...(quiet.length?[quiet]:[]),...busy.map(b=>[b])];this.revealIndex=0;this.changePhase('reveal',Math.ceil(75/Math.max(1,this.revealGroups.length)));
  }
  private nextBattle(){
    if(this.revealIndex+1<this.revealGroups.length){this.revealIndex++;this.changePhase('reveal',Math.ceil(75/this.revealGroups.length));}
    else this.showScore();
  }
  private showScore(){if(!this.result)return;this.state=this.result.state;this.selectedLand=null;this.changePhase('score',15);}
  private toast(s:string){const node=document.querySelector<HTMLElement>('#toast')!;node.textContent=s;node.classList.add('visible');setTimeout(()=>node.classList.remove('visible'),3500);}
  private phaseIndex(){return this.phase==='news'?0:this.phase==='nego'?1:this.phase==='place'?2:this.phase==='russia'?3:['duel','reveal'].includes(this.phase)?4:5;}
  render(){
    const p=PRESIDENT_META[this.state.president],round=this.phase==='score'?this.result?.result.round??this.state.round:this.state.round;
    document.querySelector('#top-status')!.innerHTML=`<span class="round-chip">RONDE <b>${Math.min(6,round)}</b>/6</span><span class="id-warning">${ICONS.indonesia} INDONESIA <b>${indonesiaCount(this.state)}</b><small> / batas 4 di akhir</small></span>`;
    document.querySelector('#phase-strip')!.innerHTML=`<div class="phase-steps">${PHASES.map((s,i)=>`<span class="${i===this.phaseIndex()?'current':i<this.phaseIndex()?'past':''}"><b>${i+1}</b>${s}</span>`).join('')}</div><div class="timer"><span id="timer-value">${this.timer?`${this.clock} dtk`:'Timer mati'}</span><button id="timer-toggle" title="Aktifkan atau matikan timer">${this.timer?'◷':'∞'}</button></div>`;
    document.querySelector('#timer-toggle')!.addEventListener('click',()=>{this.timer=!this.timer;this.deadline=performance.now()+this.clock*1000;this.render();});
    document.querySelector('#control-panel')!.innerHTML=this.cover?'<div class="eyebrow">MENUNGGU PEMAIN</div><h2>Layar ditutup</h2><p>Token dan sikap Pakta disembunyikan.</p>':this.panel(p);
    if(!this.cover&&this.selectedLand!==null)document.querySelector('#control-panel')!.insertAdjacentHTML('afterbegin',this.landInfo());
    this.wirePanel();this.updateBoard();
    const scores=scoreGame(this.state);
    document.querySelector('#scoreboard')!.innerHTML=`<div class="score-title">PAPAN SKOR<small>sementara</small></div>${FACTIONS.map(f=>{const s=scores.find(v=>v.faction===f)!;return `<div class="faction-score ${this.humans.includes(f)?'human':''}" style="--faction:${COLORS[f]}"><b class="faction-symbol">${ICONS[f]}</b><div><strong>${factionName(f)}</strong><small>${this.humans.includes(f)?'MANUSIA':'AI'} · ${s.territories} wilayah</small></div><span>${s.total}<small>poin</small></span></div>`;}).join('')}`;
    document.body.classList.toggle('reduced-motion',this.reduced);
  }
  private panel(p:typeof PRESIDENT_META[President]):string{
    const head=`<div class="eyebrow">${this.phase==='news'?'SIARAN RESMI':this.phase==='finished'?'HASIL AKHIR':this.phase==='reveal'?'SEMUA TOKEN DIBUKA':this.phase==='score'?'LAPORAN RONDE':factionName(this.active).toUpperCase()}</div>`;
    if(this.phase==='menu')return`${head}<h2>Ruang strategi</h2><p>Siapkan empat token. Nasib kepulauan ada di tangan kalian.</p>`;
    if(this.phase==='news')return`${head}<h2>Kabar Istana</h2><div class="president-card"><div class="president-seal">RI</div><div><strong>${p.name}</strong><small>Presiden fiktif · ${p.title}</small></div></div><blockquote>“${p.quote}”</blockquote><p>${p.description}</p><p class="muted">Token Indonesia ronde ini: <b>${BALANCE_RULES.indonesiaTokens[this.state.president].join(" · ")}</b></p>${this.state.favored?`<p class="event-note">Memihak <b>${factionName(this.state.favored)}</b>. Token 3 mereka bernilai 4.</p>`:''}${this.state.strongest?`<p class="muted">Pemain terkuat: ${factionName(this.state.strongest)}</p>`:'<p class="muted">Belum ada satu pemain terkuat.</p>'}<div class="goal-note">Indonesia saat ini <b>${indonesiaCount(this.state)} wilayah</b>. Turunkan menjadi 3 atau kurang sebelum permainan berakhir.</div>${this.action('Mulai negosiasi →')}`;
    if(this.phase==='nego')return`${head}<h2>Semua boleh berjanji.</h2><p>Tak ada janji yang mengikat. AI bisa menerima, menolak, atau berbohong.</p><div class="nego-form"><label>Bicara dengan<select id="nego-target">${FACTIONS.filter(f=>f!==this.active).map(f=>`<option value="${f}">${factionName(f)}</option>`).join('')}</select></label><label>Pesan cepat<select id="nego-kind"><option value="janji">Janji tidak menyerang</option><option value="ancam">Ancam wilayah</option><option value="ajak">Ajak menyerang Indonesia</option><option value="pakta">Tawarkan Pakta</option></select></label><label>Wilayah<select id="nego-land">${TERRITORIES.map(t=>`<option value="${t.id}">${t.id+1}. ${t.name}</option>`).join('')}</select></label><button id="send-message" class="secondary">Kirim pesan ↗</button></div>${this.offersHtml()}${this.pactHtml(false)}<div class="chat-log">${this.chat.slice(-7).map(s=>`<p>${escape(s)}</p>`).join('')||'<p class="muted">Ruang negosiasi masih sunyi.</p>'}</div>${this.action('Selesai negosiasi →')}`;
    if(this.phase==='place'){
      const orders=this.plans[this.active],remaining=4-orders.length;
      return`${head}<h2>Pasang secara rahasia.</h2><p>Pilih atau seret token ke wilayah yang menyala. ${remaining?`Sisa <b>${remaining} token</b>.`:'Semua token siap dibuka.'}</p><div class="ability">${ICONS[this.active]} ${FACTION_META[this.active].ability}</div><div class="token-tray">${([3,2,1,0] as Token[]).map(t=>{const placed=orders.find(o=>o.token===t);return`<button class="token ${this.selectedToken===t?'chosen':''} ${placed?'placed':''}" data-token="${t}" aria-pressed="${this.selectedToken===t}" style="--token:${COLORS[this.active]}"><b>${t===0?'?':t}</b><span>${TOKEN_NAMES[t]}<small>${placed?`di wilayah ${placed.territory+1}`:'belum dipasang'}</small></span></button>`;}).join('')}</div>${this.notice?`<p class="placement-notice">${this.notice}</p>`:''}<div class="placement-list">${orders.map(o=>`<button data-remove="${o.token}" title="Ambil kembali token">${o.token===0?'?':o.token} → ${o.territory+1} <span>×</span></button>`).join('')}</div>${this.offersHtml()}${this.pactHtml(true)}${this.action(remaining?'Siap · isi sisa secara acak →':'Kunci empat token →')}<small class="muted">Angka token hanya terlihat oleh kursi ini.</small>`;
    }
    if(this.phase==='russia')return`${head}<h2>Satu kesempatan Konsorsium.</h2><p>Punggung token terlihat. Angkanya tetap rahasia.</p>${this.humans.includes('rusia')?`<p>Pilih dua wilayah token Konsorsium untuk menukar posisinya.</p><div class="swap-options">${this.plans.rusia.map(o=>`<button data-swap="${o.territory}" class="secondary ${this.swaps.includes(o.territory)?'chosen':''}" ${this.swapUsed?'disabled':''}>▣ ${o.territory+1}. ${TERRITORIES[o.territory].short}</button>`).join('')}</div><button id="swap-russia" class="secondary" ${this.swaps.length!==2||this.swapUsed?'disabled':''}>${this.swapUsed?'Pertukaran selesai ✓':'Tukar dua token'}</button>`:'<p class="event-note">Konsorsium (AI) telah memutuskan pertukaran dari posisi punggung token.</p>'}${this.action('Buka semua token →')}`;
    if(this.phase==='duel'){
      const d=this.duels[this.duelIndex];return`${head}<h2>Duel ketepatan</h2><p>${territoryName(d.territory)}. Tekan sekali saat jarum dekat tengah.</p><div class="duel-track"><div class="target-zone"></div><div id="needle"></div></div><strong class="duel-clock"><span id="duel-time">5.0</span> detik</strong><div class="duel-buttons">${[d.a,d.b].map((f,i)=>`<button class="secondary" id="duel-${i}" ${!this.humans.includes(f)?'disabled':''} style="border-color:${COLORS[f]}">${factionName(f)}<br>${this.humans.includes(f)?i===0?'A / sisi kiri':'L / sisi kanan':'AI sudah mengunci'}</button>`).join('')}</div><p class="muted">Tanpa tekanan = meleset. Seri tepat: pemilik lama bertahan, atau undian bagi dua penyerang.</p>`;
    }
    if(this.phase==='reveal'){
      const group=this.revealGroups[this.revealIndex]||[];
      return`${head}<h2>${group.length>1?'Wilayah sepi':'Benturan di wilayah '+((group[0]?.territory??0)+1)}</h2><p class="muted">Bukaan ${this.revealIndex+1} / ${this.revealGroups.length} · hasil dihitung serentak</p><div class="battle-list">${group.map(b=>`<article class="battle"><strong>${territoryName(b.territory)}</strong><div class="battle-orders">${Object.entries(b.orders).map(([f,t])=>`<span style="color:${COLORS[f as Owner]}">${ICONS[f as Owner]} ${t===0?'Gertak':t}</span>`).join('')||'<span>Tanpa token</span>'}</div><small>${Object.entries(b.totals).map(([f,t])=>`${factionName(f as Owner)} ${t}`).join(' · ')}</small><p><b style="color:${COLORS[b.winner]}">${factionName(b.winner)}</b> ${b.winner===b.previousOwner?'bertahan':'merebut'}${b.duel?' lewat duel':''}.</p><small>${b.reason}</small></article>`).join('')}</div>${this.action(this.revealIndex+1===this.revealGroups.length?'Lihat skor ronde →':'Wilayah berikutnya →')}<button class="text-button" id="skip-reveal">Lewati semua bukaan</button>`;
    }
    if(this.phase==='score')return`${head}<h2>Ronde ${this.result!.result.round} selesai.</h2><p class="goal-note">Indonesia menguasai <b>${indonesiaCount(this.state)} wilayah</b>. ${this.state.status==='finished'?'Lihat hasil akhir.':`${6-this.result!.result.round} ronde tersisa.`}</p><div class="round-log">${this.result!.result.messages.map(s=>`<p>${escape(s)}</p>`).join('')}${this.pacts.map(p=>`<p>Pakta ${factionName(p.a)} / ${factionName(p.b)}: <b>${p.choiceA} / ${p.choiceB}</b>.</p>`).join('')}</div>${this.action(this.state.status==='finished'?'Hasil akhir →':'Kabar ronde berikutnya →')}`;
    const idWon=this.state.winners.includes('indonesia');
    return`${head}<h2>${idWon?'Indonesia menang.':this.state.winners.map(factionName).join(' & ')+' menang!'}</h2><p>${idWon?'Semua pemain kalah: Indonesia memegang '+indonesiaCount(this.state)+' wilayah, melewati ambang 4.':'Indonesia tersisa '+indonesiaCount(this.state)+' wilayah. Gertak, Pakta, sektor, dan Malam Terakhir sudah dihitung.'}</p><div class="final-table">${scoreGame(this.state).sort((a,b)=>b.total-a.total).map(s=>`<div><b style="color:${COLORS[s.faction]}">${ICONS[s.faction]} ${factionName(s.faction)}</b><strong>${s.total}</strong><small>${s.territories} wilayah + ${s.sectorPoints} sektor + ${s.bluffPoints} Gertak + ${s.pactPoints} Pakta + ${s.lastNightPoints} Malam Terakhir</small></div>`).join('')}</div><button class="primary" id="play-again">Main lagi →</button><button class="secondary" id="export-state">Unduh state JSON</button><small class="slice-note">Tahap 2 selesai. Nilai keseruannya sebelum efek dan tampilan akhir dikerjakan.</small>`;
  }
  private action(label:string){return`<button class="primary phase-action" id="advance">${label}</button>`;}
  private landInfo(){
    if(this.selectedLand===null)return'';
    const t=TERRITORIES[this.selectedLand],owner=this.state.lands[this.selectedLand].owner;
    const routes=SEA_ROUTES.filter(r=>r.links.some(([a,b])=>a===t.id||b===t.id));
    return`<section class="land-info" aria-label="Detail wilayah"><div class="eyebrow">${t.id===10?'PUSAT PEREBUTAN':`WILAYAH ${String(t.id+1).padStart(2,'0')}`}</div><strong>${t.name}</strong><p>${t.sector} · <b>${t.resource}</b>${t.port?' · ⚓ Pelabuhan':''}</p><small>${factionName(owner)} · ${t.neighbors.length} sambungan</small><p class="neighbor-list">${t.neighbors.map(id=>TERRITORIES[id].short).join(' · ')}</p>${routes.length?`<small class="route-names">${routes.map(r=>r.name).join(' / ')}</small>`:''}</section>`;
  }
  private offersHtml(){return this.offers.map((o,i)=>o.to===this.active?`<div class="incoming"><strong>${factionName(o.from)} menawarkan Pakta.</strong><div><button data-offer="${i}" data-accept="yes">Terima</button><button data-offer="${i}" data-accept="no">Tolak</button></div></div>`:'').join('');}
  private pactHtml(choices:boolean){
    const pact=this.pacts.find(p=>p.a===this.active||p.b===this.active);
    return`<div class="pact-info"><strong>${pact?`Pakta dengan ${factionName(pact.a===this.active?pact.b:pact.a)}`:'Belum terikat Pakta'}</strong>${choices?`<p>Sikap rahasia jika Pakta terbentuk:</p><div class="pact-choice"><label><input type="radio" name="loyalty" value="setia" ${this.choices[this.active]==='setia'?'checked':''}> Setia</label><label><input type="radio" name="loyalty" value="khianat" ${this.choices[this.active]==='khianat'?'checked':''}> Khianat</label></div>`:'<small>Setia/Setia +1 masing-masing. Pengkhianat +2. Keduanya Khianat −1.</small>'}</div>`;
  }
  private wirePanel(){
    document.querySelector('#advance')?.addEventListener('click',()=>this.advance());
    document.querySelector('#send-message')?.addEventListener('click',()=>this.sendMessage());
    document.querySelector('#skip-reveal')?.addEventListener('click',()=>this.showScore());
    document.querySelector('#play-again')?.addEventListener('click',()=>{this.lastSeed++;this.state=createGame(this.lastSeed);this.menu();});
    document.querySelector('#export-state')?.addEventListener('click',()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(this.state,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=`nusa-telikung-${this.state.seed}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
    document.querySelectorAll<HTMLInputElement>('[name="loyalty"]').forEach(el=>el.addEventListener('change',()=>{this.choices[this.active]=el.value as 'setia'|'khianat';}));
    document.querySelectorAll<HTMLButtonElement>('[data-offer]').forEach(el=>el.addEventListener('click',()=>this.acceptOffer(Number(el.dataset.offer),el.dataset.accept==='yes')));
    document.querySelectorAll<HTMLButtonElement>('[data-remove]').forEach(el=>el.addEventListener('click',()=>{this.plans[this.active]=this.plans[this.active].filter(o=>o.token!==Number(el.dataset.remove));this.render();}));
    document.querySelectorAll<HTMLButtonElement>('[data-token]').forEach(el=>{
      el.addEventListener('click',()=>{this.selectedToken=Number(el.dataset.token) as Token;this.render();});
      el.addEventListener('pointerdown',e=>{
        if(e.button!==0)return;const token=Number(el.dataset.token) as Token;const sx=e.clientX,sy=e.clientY;let moved=false;
        el.setPointerCapture(e.pointerId);
        const move=(event:PointerEvent)=>{if(Math.hypot(event.clientX-sx,event.clientY-sy)>8){moved=true;el.classList.add('dragging');}};
        const clean=()=>{el.removeEventListener('pointermove',move);el.removeEventListener('pointerup',up);el.removeEventListener('pointercancel',cancel);el.removeEventListener('lostpointercapture',cancel);el.classList.remove('dragging');};
        const up=(event:PointerEvent)=>{clean();if(moved){const id=this.board.regionAt(event.clientX,event.clientY);if(id!==null)this.place(token,id);}};
        const cancel=()=>clean();el.addEventListener('pointermove',move);el.addEventListener('pointerup',up);el.addEventListener('pointercancel',cancel);el.addEventListener('lostpointercapture',cancel);
      });
    });
    document.querySelectorAll<HTMLButtonElement>('[data-swap]').forEach(el=>el.addEventListener('click',()=>this.toggleSwap(Number(el.dataset.swap))));
    document.querySelector('#swap-russia')?.addEventListener('click',()=>{if(this.swaps.length!==2||this.swapUsed)return;const a=this.plans.rusia.find(o=>o.territory===this.swaps[0])!,b=this.plans.rusia.find(o=>o.territory===this.swaps[1])!;[a.token,b.token]=[b.token,a.token];this.swapUsed=true;this.swaps=[];this.render();});
    for(const side of [0,1] as const)document.querySelector(`#duel-${side}`)?.addEventListener('click',()=>this.hit(side));
  }
  private updateBoard(){
    const details:Record<number,string>={};
    if(!this.cover){
      if(this.phase==='place')for(const o of this.plans[this.active])details[o.territory]=`${ICONS[this.active]} ${o.token===0?'? Gertak':`Token ${o.token}`}`;
      if(this.phase==='russia')for(const t of TERRITORIES){const backs:Owner[]=FACTIONS.filter(f=>this.plans[f].some(o=>o.territory===t.id));if(generateIndonesiaOrders(this.state).some(o=>o.territory===t.id))backs.push('indonesia');if(backs.length)details[t.id]=backs.map(f=>`${ICONS[f]}▣`).join(' ');}
      if(this.phase==='reveal'&&this.result){for(const group of this.revealGroups.slice(0,this.revealIndex+1))for(const b of group)details[b.territory]=`${ICONS[b.winner]} ${factionName(b.winner)}`;}
    }
    this.board.update(this.state,this.legalForSelected(),this.cover?null:this.selectedLand,details);
  }
  private showRules(){
    const host=document.createElement('div');host.className='screen-overlay help-overlay';
    const wasPaused=this.paused,duelElapsed=performance.now()-this.duelStart;this.paused=true;
    host.innerHTML=`<section class="help-sheet"><div class="eyebrow">PANDUAN SINGKAT · TAHAP 2</div><h2>Berani percaya?</h2><ol><li><b>Tujuan bersama:</b> turunkan Indonesia di bawah 4 wilayah pada akhir ronde 6. Jika gagal, semua pemain kalah.</li><li><b>Setiap ronde:</b> kabar presiden → negosiasi → token → tukar Konsorsium → buka → skor. Tombol utama mempercepat fase. Timer dapat dimatikan.</li><li><b>Empat token:</b> 3, 2, 1, dan Gertak 0. Pilih token lalu wilayah menyala, atau seret. Satu token per pemain per wilayah. Klik catatan token untuk mengambilnya kembali.</li><li><b>Jangkauan:</b> wilayah sendiri dan tetangga. Kurang dari empat tempat? Jarak 2 dibuka. Tanpa wilayah? Bebas di mana pun. Koalisi Utara boleh satu token jauh.</li><li><b>Pertempuran:</b> token + pertahanan pemilik (biasanya 1). Token Indonesia: biasanya 3,3,2,1; Pragmatis 3,3,2,2; Koalisi Rapuh 3,3,3,2. Penyesuaian keseimbangan: Nasionalis merebut wilayah hanya pada ronde 3 dan 6. Semua hasil memakai papan awal ronde. Perlawanan menang seri berdua melawan Indonesia; seri dua pemain lain diduelkan. Seri lain mempertahankan pemilik lama.</li><li><b>Gertak:</b> setiap token 3 lawan pemain yang bertemu token 0 Anda memberi Anda 1 poin, termasuk bila token 3 Pragmatis bernilai 4.</li><li><b>Pakta:</b> harus disetujui kedua pihak, maksimal satu. Setia/Setia +1 masing-masing; Khianat/Setia +2 untuk pengkhianat; Khianat/Khianat −1 masing-masing.</li><li><b>Peta Nusantara:</b> 18 wilayah dalam Barat, Tengah, dan Timur. Tiap sektor mempunyai dua label Logistik, dua Dana, dan dua Intel. Label tidak dikumpulkan atau dibelanjakan. Enam pelabuhan juga penanda peta; Koalisi Selatan tetap mendapat bonus +2 hanya di wilayah awal NTT. Sulawesi Selatan menghubungkan enam wilayah. Garis emas putus-putus menandai Selat Malaka, Selat Sunda, Selat Makassar, dan Laut Banda; pilih wilayah untuk melihat semua sambungannya.</li><li><b>Skor akhir:</b> 1 per wilayah, +2 untuk mayoritas tunggal tiap sektor (Indonesia ikut bersaing), ditambah Gertak dan Pakta. Wilayah direbut ronde 6 mendapat +1 lagi. Seri: jumlah wilayah, Gertak, lalu menang bersama.</li><li><b>Duel:</b> tombol A dan L atau dua tombol di layar. Tekan sekali dekat tengah dalam 5 detik. Opsi otomatis memakai undian ber-seed.</li><li><b>Satu perangkat:</b> serahkan layar hanya setelah penutup muncul. Jangan melihat pilihan pemain lain. AI hanya memakai informasi publik.</li></ol><p class="muted">Semua presiden fiktif. Aceh dan Papua memakai aturan wilayah yang sama; tidak ada kartu peristiwa konflik nyata. Prototipe belum memuat tutorial interaktif, audio, dan efek pertempuran.</p><button class="primary" id="close-help">Mengerti, kembali →</button></section>`;
    document.body.append(host);host.querySelector('#close-help')!.addEventListener('click',()=>{host.remove();this.paused=wasPaused;this.deadline=performance.now()+this.clock*1000;if(this.phase==='duel')this.duelStart=performance.now()-duelElapsed;});
  }
}

const game=new GeoGame();
if(import.meta.hot)import.meta.hot.dispose(()=>game.board.dispose());
