import './styles.css';
import { Board, COLORS, ICONS, type Mark, type Piece } from './board';
import { LIMIT, PARTS, SECTORS, byRank, goalBoxes, parts, raids, ranking, sectorView, threats } from './status';
import { abilityIcon, artUrl, emblem, mapIcon, picture } from './art';

const portrait=(name:string)=>picture(`presiden-${name.toLowerCase().replaceAll(' ','-')}`,'president-portrait');
/** Faction colours dark enough to read as ink on paper. The board keeps the brighter COLORS. */
const INK:Record<Owner,string>={as:'#1c628f',china:'#995008',rusia:'#6547a0',aus:'#14705a',indonesia:'#ac2f2a'};
import { Sfx, musicFor, type Channel } from './audio';
import { Coach, LESSON } from './tutorial';
import { awards, betrayals, quip, duelAngle, duelMiss, duelSwing } from './drama';
import { FACTIONS, type Faction, type Pact, type Plans, type President, type Token, type Battle, type Owner, type GameState, type Proposal, type ResourceLabel } from './core/types';
import { createGame, legalTerritories, canPlace, resourceHolders, resourceCount, intelReport, RESOURCES, RESOURCE_RULES, completePlan, resolveRound, scoreGame, indonesiaReach, indonesiaCount, generateIndonesiaOrders, swapRussia, defenseBonus, BALANCE_RULES, INDONESIA_WIN_THRESHOLD } from './core/engine';
import { TERRITORIES, FACTION_META, PRESIDENT_META, PRESIDENTS } from './core/data';
import { choosePlan, observe, choosePacts, acceptChance, aiReply, aiProposal, chooseRussiaSwap } from './core/ai';
import { SEA_ROUTES } from './core/map';

type Phase = 'menu' | 'news' | 'nego' | 'place' | 'russia' | 'duel' | 'reveal' | 'score' | 'finished';
interface Duel { a: Faction; b: Faction; territory: number; owner: Owner }
const PHASES = ['Kabar Istana','Nego','Pasang token','Tukar Konsorsium','Buka','Skor'];
const TOKEN_NAMES: Record<Token,string> = {3:'Kapal induk',2:'Jet',1:'Kapal patroli',0:'Gertak'};
const factionName=(f:Owner)=>f==='indonesia'?'Indonesia':FACTION_META[f].name;
const escape=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const territoryName=(id:number)=>TERRITORIES.find(t=>t.id===id)!.name;
const randomAt=(seed:number,...keys:number[])=>{let n=seed>>>0;for(const k of keys){n=Math.imul(n^k^0x9e3779b9,0x85ebca6b)>>>0;n^=n>>>13;}return(n>>>0)/4294967296;};

type Deal = 'pakta'|'janji'|'ajak'|'ancam';
const CARD:Record<Deal,string>={pakta:'kartu-pakta',janji:'kartu-janji',ajak:'kartu-ajakan',ancam:'kartu-ancaman'};
const DEALS:{kind:Deal;icon:string;label:string;send:string}[]=[
  {kind:'pakta',icon:'🤝',label:'Pakta',send:'Tawarkan Pakta ke'},
  {kind:'janji',icon:'🕊️',label:'Janji damai',send:'Berjanji ke'},
  {kind:'ajak',icon:'⚔️',label:'Ajak serang',send:'Ajak'},
  {kind:'ancam',icon:'😠',label:'Ancam',send:'Ancam'},
];
/** What leading a label gives, in the words the player reads. */
const EDGES:Record<ResourceLabel,string>={Logistik:'satu token boleh melompat sejauh 2 wilayah',Intel:'mengintip satu token Indonesia sebelum memasang token',Dana:`+${RESOURCE_RULES.fundPoints} poin selama dikuasai`};
const PATIENCE=3;
/** Held upright (or a very narrow window). The same query shows #rotate in styles.css. */
const UPRIGHT='(orientation:portrait) and (max-width:1000px),(max-width:700px) and (min-height:551px)';

class GeoGame {
  sfx=new Sfx(); stage:0|1|2=0; proposals:Proposal[]=[]; sent:Record<Faction,number>={as:0,china:0,rusia:0,aus:0};
  deal:{target:Faction;kind:Deal;land:number}={target:'china',kind:'pakta',land:0}; before:Record<Faction,number>={as:0,china:0,rusia:0,aus:0};
  private upright=false; private renderedPhase=''; private announceTimer=0;
  state=createGame(2030);
  phase:Phase='menu';
  humans:Faction[]=['as']; active:Faction='as'; turnIndex=0;
  plans:Plans={as:[],china:[],rusia:[],aus:[]};
  pacts:Pact[]=[]; offers:{from:Faction;to:Faction}[]=[];
  choices:Record<Faction,'setia'|'khianat'>={as:'setia',china:'setia',rusia:'setia',aus:'setia'};
  selectedToken:Token|null=null; selectedLand:number|null=null;
  chat:{from:Owner;text:string;ok?:boolean}[]=[]; notice=''; cover=false; timer=true; autoDuel=false; reduced=false;
  clock=0; deadline=0; paused=false; secondsFrame=0;
  result:ReturnType<typeof resolveRound>|null=null;
  revealGroups:Battle[][]=[]; revealIndex=0;
  /** Places before this round's reveal, and the length of the current phase for the time bar. */
  private placeBefore:Record<Faction,number>|null=null; private phaseTime=0;
  swaps:number[]=[]; swapUsed=false; postcard=true; coach:Coach|null=null;
  duels:Duel[]=[]; duelIndex=0; duelWinners=new Map<number,Faction>();
  duelStart=0; duelHits:[number|null,number|null]=[null,null]; duelPosition=0; duelPauseElapsed=0;
  lastSeed=2030; board:Board;
  root=document.querySelector<HTMLElement>('#app')!;
  constructor(){
    for(const [key,name] of [['kayu','tekstur-kayu'],['kertas','tekstur-kertas'],['menu','latar-menu'],['serah','serah-perangkat'],['bingkai','bingkai-kabar-istana']])document.documentElement.style.setProperty(`--art-${key}`,artUrl(name)?`url("${artUrl(name)}")`:'none');
    this.root.innerHTML=`<header class="topbar"><div class="brand">${picture('logo-nusa-telikung','brand-logo','<b>NUSA TELIKUNG</b>')}</div><nav id="phase-strip" aria-label="Fase permainan"></nav><div id="top-status"></div><div id="timer-slot"></div><button class="icon-button" id="mute-button" title="Suara" aria-expanded="false"></button><button class="icon-button" id="rules-button" title="Aturan dan bantuan">?</button><i id="time-bar" aria-hidden="true"></i></header>
    <div class="game-layout"><section id="board-area" aria-label="Peta wilayah Indonesia"><div id="land-slot"></div><div id="stage-card"></div><div id="sectors" aria-label="Penguasa sektor"></div><div id="battle-banner" aria-live="polite"></div><div id="announce" role="status"></div></section><aside id="control-panel" aria-live="polite"></aside></div><footer id="scoreboard"></footer><div id="modal-host"></div><div id="toast" role="status"></div><section id="rotate" role="dialog" aria-modal="true" aria-label="Putar layar"><i class="turn-phone" aria-hidden="true"></i><h2>Putar HP-mu</h2><p>Game ini dimainkan mendatar. Tenang, waktunya berhenti sampai kamu memutar layar.</p><button class="primary" id="go-wide" hidden>Main layar penuh</button></section>`;
    this.board=new Board(document.querySelector('#board-area')!, id=>this.selectLand(id));
    document.querySelector('#rules-button')!.addEventListener('click',()=>this.showRules());
    this.wireSound();this.wireTurn();
    document.addEventListener('pointerdown',()=>this.sfx.unlock(),{capture:true});
    document.addEventListener('keydown',()=>this.sfx.unlock(),{capture:true});
    document.addEventListener('keydown',e=>{if(this.phase==='duel'&&!this.cover){if(e.key.toLowerCase()==='a')this.hit(0);if(e.key.toLowerCase()==='l')this.hit(1);}});
    document.addEventListener('visibilitychange',()=>{this.sfx.background(document.hidden);if(document.hidden && this.phase!=='menu' && this.phase!=='finished') this.pauseForPrivacy();});
    setInterval(()=>this.tick(),100);
    this.board.onReady=()=>{if(this.phase==='place'&&!this.cover||this.coach&&this.coach.page!==null)this.render();else this.updateBoard();};
    this.render(); this.menu(); this.frame();
    if(import.meta.env.DEV || new URLSearchParams(location.search).has('qa')) {
      window.__NUSA_SFX__=this.sfx;
      window.__NUSA_PROJECT__=(lon,lat)=>this.board.screenAt(lon,lat);
      window.__THREE_GAME_TEST_HOOKS__={
        seed:(n)=>{this.lastSeed=n;},
        setState:async(name)=>{if(!['active-play','hub-inspection','label-edges'].includes(name))throw new Error(`Unknown state ${name}`);this.start(1,'as',this.lastSeed,undefined,false,true);if(name==='label-edges'){for(const id of [8,9,10])this.state.lands[id].owner='as';this.state.lands[4].owner='rusia';}this.beginNego(0,false);this.beginPlace(0,false);if(name==='hub-inspection')this.selectLand(10);return{state:name};},
        setPausedForScreenshot:(paused)=>{this.paused=paused;},
        setReducedMotion:(v)=>{this.reduced=v;},hideDebugUi:()=>{},
      };
    }
  }
  /** The game is played sideways only. While a phone is held upright everything stands still, clocks included. */
  private wireTurn(){
    const query=matchMedia(UPRIGHT);let duelElapsed=0;
    const turn=()=>{
      if(query.matches===this.upright)return;
      if(query.matches)duelElapsed=performance.now()-this.duelStart;
      this.upright=query.matches;
      if(!this.upright&&!this.cover&&!this.paused){this.deadline=performance.now()+this.clock*1000;if(this.phase==='duel')this.duelStart=performance.now()-duelElapsed;}
    };
    query.addEventListener('change',turn);turn();
    // Android can turn the screen by itself once it is full screen; iPhones have to be turned by hand.
    const wide=document.querySelector<HTMLButtonElement>('#go-wide')!,lock=(screen.orientation as ScreenOrientation&{lock?:(to:string)=>Promise<void>})?.lock;
    if(!lock||!document.documentElement.requestFullscreen||!matchMedia('(pointer:coarse)').matches)return;
    wide.hidden=false;
    wide.addEventListener('click',async()=>{try{await document.documentElement.requestFullscreen();await lock.call(screen.orientation,'landscape');}catch{wide.hidden=true;}});
  }
  /** One small panel for both volumes, opened from the top bar or from the menu. */
  private wireSound(){
    const panel=document.createElement('section');panel.id='sound-panel';panel.hidden=true;panel.setAttribute('aria-label','Pengaturan suara');
    const slider=(c:Channel,label:string)=>`<label>${label}<input type="range" min="0" max="100" step="5" data-volume="${c}" value="${Math.round(this.sfx.levels[c]*100)}"></label>`;
    panel.innerHTML=`${slider('music','Musik')}${slider('sfx','Efek suara')}<button id="mute-all" aria-pressed="false"></button>`;document.body.append(panel);
    const all=panel.querySelector<HTMLButtonElement>('#mute-all')!,openers=()=>document.querySelectorAll<HTMLElement>('#mute-button,#menu-sound');
    const show=()=>{all.textContent=this.sfx.muted?'🔇 Nyalakan suara':'🔊 Bisukan semua';all.setAttribute('aria-pressed',String(this.sfx.muted));panel.classList.toggle('silent',this.sfx.muted);openers().forEach(b=>{b.textContent=this.sfx.muted?'🔇':'🔊';b.setAttribute('aria-label','Pengaturan suara');b.setAttribute('aria-expanded',panel.hidden?'false':'true');});};
    const open=(on:boolean)=>{panel.hidden=!on;show();};this.showSound=show;show();
    document.addEventListener('click',e=>{const t=e.target as Element;if(t.closest('#mute-button,#menu-sound'))open(panel.hidden!==false);else if(!panel.hidden&&!t.closest('#sound-panel'))open(false);});
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden)open(false);});
    all.addEventListener('click',()=>{this.sfx.toggle();show();});
    panel.querySelectorAll<HTMLInputElement>('[data-volume]').forEach(el=>{
      el.addEventListener('input',()=>{this.sfx.setLevel(el.dataset.volume as Channel,Number(el.value)/100);if(this.sfx.muted){this.sfx.toggle();show();}});
      el.addEventListener('change',()=>{if(el.dataset.volume==='sfx')this.sfx.play('place');});
    });
  }
  private showSound=()=>{};
  private holdersBefore:ReturnType<typeof resourceHolders>|null=null;
  private frame=()=>{
    this.board.frozen=this.paused||this.cover||this.upright;
    this.sfx.duelClock(this.phase==='duel'&&!this.cover&&!this.paused&&!this.upright,Math.max(0,5-(performance.now()-this.duelStart)/1000));
    if(this.phase==='duel'&&!this.cover&&!this.paused&&!this.upright){
      this.duelPosition=duelSwing(performance.now()-this.duelStart);
      const needle=document.querySelector<HTMLElement>('#needle'); if(needle)needle.style.transform=`rotate(${duelAngle(this.duelPosition)}deg)`;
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
    document.querySelector('#modal-host')!.innerHTML=`<div class="screen-overlay menu-overlay"><button class="icon-button" id="menu-sound" title="Suara"></button><section class="menu-sheet"><div class="menu-intro"><h1>${picture('logo-nusa-telikung','menu-logo','Nusa Telikung').replace('alt=""','alt="Nusa Telikung"')}</h1><p class="lead"><b>Hari ini sekutu, besok ditelikung.</b> Umbar janji, pasang gertakan, lalu rebut kepulauan sebelum ronde 6 habis.</p><small class="fiction">Skenario fiksi. Bukan gambaran peristiwa atau kebijakan nyata.</small></div><form id="start-form"><fieldset class="seats"><legend>Pilih faksimu</legend>${FACTIONS.map((f,i)=>`<label style="--faction:${COLORS[f]}"><input type="radio" name="faction" value="${f}" ${i===0?'checked':''}>${emblem(f,`<b>${ICONS[f]}</b>`)}<span>${FACTION_META[f].name}</span></label>`).join('')}</fieldset><fieldset class="humans"><legend>Berapa orang yang main?</legend>${[1,2,3,4].map(n=>`<label><input type="radio" name="humans" value="${n}" ${n===1?'checked':''}><span>${n}</span></label>`).join('')}<small>Sisanya dimainkan AI.</small></fieldset><div class="settings"><label><input type="checkbox" name="timer" checked> Pakai timer</label><label><input type="checkbox" name="auto"> Duel otomatis</label><label><input type="checkbox" name="reduced"> Kurangi gerakan</label></div><details class="more-settings"><summary>Pengaturan lain</summary><div class="form-grid"><label>Presiden<select name="president"><option value="">Acak</option>${PRESIDENTS.map(p=>`<option value="${p}">${PRESIDENT_META[p].title}</option>`).join('')}</select></label><label>Nomor permainan<input name="seed" type="number" value="${this.lastSeed}" min="1" max="2147483647"></label></div></details><button class="primary start-button" type="submit">Mulai permainan →</button><div class="learn-row"><button class="secondary" id="start-tutorial" type="button">Baru pertama main? Ikuti tutorial</button><button class="text-button" id="quick-rules" type="button">Baca cara bermain</button></div></form></section></div>`;
    document.querySelector('#start-form')!.addEventListener('submit',e=>{e.preventDefault();const form=new FormData(e.target as HTMLFormElement);this.reduced=form.has('reduced');this.start(Number(form.get('humans')),form.get('faction') as Faction,Number(form.get('seed'))||2030,(form.get('president')||undefined) as President|undefined,form.has('timer'),form.has('auto'));});
    document.querySelector('#start-tutorial')!.addEventListener('click',()=>{this.reduced=new FormData(document.querySelector<HTMLFormElement>('#start-form')!).has('reduced');this.startTutorial();});
    document.querySelector('#quick-rules')!.addEventListener('click',()=>this.showRules());
    this.showSound();this.sfx.music(musicFor('menu',0));
    this.render();
  }
  start(count:number,first:Faction,seed:number,president:President|undefined,timer:boolean,auto:boolean){
    this.lastSeed=seed;this.state=createGame(seed,president);this.postcard=true;this.humans=[first,...FACTIONS.filter(f=>f!==first)].slice(0,count);
    this.active=first;this.board.cancelBattle();this.timer=timer;this.autoDuel=auto;this.result=null;this.chat=[];this.cover=false;this.paused=false;
    document.querySelector('#modal-host')!.innerHTML='';this.prepareRound();this.changePhase('news',15);
  }
  /** The lesson is an ordinary first round; only the rivals' choices are fixed. It can be played on from round 2. */
  private startTutorial(){
    const seed=this.lastSeed;
    this.coach=new Coach(document.querySelector('#board-area')!,{token:t=>this.miniature(t),emblem:o=>emblem(o,ICONS[o]),symbol:o=>ICONS[o],name:factionName,label:w=>mapIcon(w,w.charAt(0)),dial:picture('piringan-duel','dial-face')},()=>({phase:this.phase,stage:`Tahap ${this.phaseIndex()+1} dari ${PHASES.length} · ${PHASES[this.phaseIndex()]}`,pact:this.tied('as'),orders:this.plans.as,selected:this.selectedToken,betrayed:this.choices.as==='khianat',battles:(this.revealGroups[this.revealIndex]??[]).map(b=>b.territory),opened:this.stage===2}),()=>this.render(),stay=>this.endTutorial(stay));
    this.start(1,LESSON.seat,LESSON.seed,LESSON.president,false,true);this.lastSeed=seed;
  }
  private endTutorial(stay:boolean){
    this.coach?.close();this.coach=null;this.autoDuel=false;
    if(stay){this.advance();return;}
    this.board.cancelBattle();this.banner('');document.querySelector<HTMLElement>('#announce')!.className='';this.state=createGame(this.lastSeed);this.selectedLand=null;this.menu();
  }
  prepareRound(){
    this.plans={as:[],china:[],rusia:[],aus:[]};this.choices={as:'setia',china:'setia',rusia:'setia',aus:'setia'};
    this.pacts=choosePacts(this.state,this.state.seed+this.state.round*991).filter(p=>!this.humans.includes(p.a)&&!this.humans.includes(p.b));if(this.coach)this.pacts=[];
    this.proposals=[];this.sent={as:0,china:0,rusia:0,aus:0};this.stage=0;this.banner('');this.offers=[];this.chat=[];this.notice='';this.selectedLand=null;this.selectedToken=null;this.swaps=[];this.swapUsed=false;this.result=null;this.duelWinners.clear();
  }
  private changePhase(p:Phase,seconds:number){
    if(p==='news'&&this.state.round===6){this.announce('MALAM TERAKHIR','Ini ronde penutup. Wilayah yang kamu rebut sekarang bernilai 2 poin.','night');this.sfx.play('night');}
    else if(p==='news')this.sfx.play('news');
    // Resolving already moves the state to the next round; the reveal still belongs to the resolved one.
    this.sfx.music(musicFor(p,['reveal','score'].includes(p)?this.result?.result.round??this.state.round:this.state.round));
    this.phase=p;this.clock=this.phaseTime=seconds;this.deadline=performance.now()+seconds*1000;this.notice='';this.render();}
  private beginNego(index:number,cover=true){this.turnIndex=index;this.active=this.humans[index];this.prepareDeals();this.changePhase('nego',60);if(cover&&this.humans.length>1)this.handoff();}
  private beginPlace(index:number,cover=true){this.turnIndex=index;this.active=this.humans[index];this.selectedToken=null;this.selectedLand=null;this.changePhase('place',45);if(cover&&this.humans.length>1)this.handoff();}
  private beginRussia(){
    // Plans are chosen after public negotiations; no AI receives human plans.
    for(const f of FACTIONS)if(!this.humans.includes(f))this.plans[f]=choosePlan(observe(this.state,f),this.state.seed+this.state.round*721+FACTIONS.indexOf(f)*197);
    if(this.coach)Object.assign(this.plans,structuredClone(LESSON.rivals));
    this.selectedToken=null;this.selectedLand=null;this.active='rusia';this.changePhase('russia',10);
    if(this.humans.includes('rusia')){if(this.humans.length>1)this.handoff();}
    else { // AI reads positions of backs only, never opponents' token values.
      const backs=FACTIONS.flatMap(faction=>this.plans[faction].map(o=>({faction:faction as Owner,territory:o.territory})));
      backs.push(...generateIndonesiaOrders(this.state).map(o=>({faction:'indonesia' as Owner,territory:o.territory})));
      if(!this.coach)this.plans.rusia=chooseRussiaSwap(observe(this.state,'rusia'),this.plans.rusia,backs);this.swapUsed=true;
      this.clock=this.phaseTime=5;this.deadline=performance.now()+5000;
    }
    this.render();
  }
  private handoff(){
    this.cover=true;this.selectedToken=null;this.selectedLand=null;this.render();
    document.querySelector('#modal-host')!.innerHTML=`<div class="screen-overlay privacy-overlay"><section class="privacy-sheet"><span class="seat-mark">${emblem(this.active,ICONS[this.active])}</span><div class="eyebrow">Surat rahasia</div><h2>Oper ke pemain berikutnya</h2><p>Giliran <strong style="color:${INK[this.active]}">${factionName(this.active)}</strong>.<br>Yang lain jangan ngintip, ya.</p><button class="primary" id="uncover">Ini aku, ${factionName(this.active)} →</button></section></div>`;
    document.querySelector('#uncover')!.addEventListener('click',()=>{this.cover=false;document.querySelector('#modal-host')!.innerHTML='';this.deadline=performance.now()+this.clock*1000;this.render();});
  }
  private pauseForPrivacy(){
    if(this.cover||this.paused)return;
    this.clock=Math.max(0,Math.ceil((this.deadline-performance.now())/1000));this.duelPauseElapsed=performance.now()-this.duelStart;this.cover=true;this.render();
    document.querySelector('#modal-host')!.innerHTML=`<div class="screen-overlay privacy-overlay"><section class="privacy-sheet"><h2>Jeda dulu</h2><p>Waktunya berhenti sampai kamu kembali.</p><button class="primary" id="resume">Lanjut main</button></section></div>`;
    document.querySelector('#resume')!.addEventListener('click',()=>{this.cover=false;this.deadline=performance.now()+this.clock*1000;if(this.phase==='duel')this.duelStart=performance.now()-this.duelPauseElapsed;document.querySelector('#modal-host')!.innerHTML='';this.render();});
  }
  private timeBar(){const bar=document.querySelector<HTMLElement>('#time-bar')!,on=this.timer&&this.phaseTime>0&&!['menu','finished','duel'].includes(this.phase);bar.style.transform=`scaleX(${on?this.clock/this.phaseTime:0})`;bar.className=on&&this.clock<=10?'low':'';}
  private tick(){
    if(this.cover||this.paused||this.upright||!this.timer||['menu','finished','duel'].includes(this.phase))return;
    const next=Math.max(0,Math.ceil((this.deadline-performance.now())/1000));
    if(next!==this.clock){this.clock=next;this.timeBar();const el=document.querySelector('#timer-value');if(el)el.textContent=`${next} dtk`;
      if(next>0&&next<=5&&(this.phase==='nego'||this.phase==='place'||(this.phase==='russia'&&this.humans.includes('rusia'))))this.sfx.play('hurry');}
    if(next===0)this.advance();
  }
  advance(){
    if(this.cover||this.paused||this.upright)return;
    switch(this.phase){
      case 'news':this.beginNego(0,false);break;
      case 'nego':if(this.turnIndex+1<this.humans.length)this.beginNego(this.turnIndex+1);else this.beginPlace(0);break;
      case 'place':{
        this.plans[this.active]=completePlan(this.state,this.active,this.plans[this.active],this.state.seed+this.state.round*503+this.turnIndex);
        if(this.turnIndex+1<this.humans.length)this.beginPlace(this.turnIndex+1);else this.beginRussia();break;
      }
      case 'russia':this.prepareReveal();break;
      case 'reveal':this.nextBattle();break;
      case 'score':if(this.state.status==='finished'){this.changePhase('finished',0);this.sfx.play(this.state.winners.some(w=>w!=='indonesia'&&this.humans.includes(w))?'win':'lose');}else{this.prepareRound();this.changePhase('news',15);}break;
    }
  }
  selectLand(id:number){
    if(this.cover||this.phase==='menu')return;
    this.selectedLand=id;if(this.phase==='nego')this.deal.land=id;this.sfx.play('tap');
    if(this.phase==='place'&&this.selectedToken!==null)this.place(this.selectedToken,id);
    else if(this.phase==='russia'&&this.humans.includes('rusia')&&!this.swapUsed&&this.plans.rusia.some(o=>o.territory===id))this.toggleSwap(id);
    this.render();
  }
  private place(token:Token,id:number){
    const lesson=this.coach?.step.order;if(lesson&&(lesson.token!==token||lesson.territory!==id)){this.toast(`Untuk latihan ini, pasang dulu di ${territoryName(lesson.territory)}.`);return;}
    const current=this.plans[this.active];
    const next=current.filter(o=>o.token!==token&&o.territory!==id);next.push({token,territory:id});
    const filled=completePlan(this.state,this.active,next,this.state.seed+17);
    if(!next.every(o=>filled.some(v=>v.token===o.token&&v.territory===o.territory))){this.toast('Kejauhan! Token ini tidak sampai ke sana.');return;}
    this.plans[this.active]=next;this.selectedLand=id;this.selectedToken=null;this.sfx.play('place');this.notice=`Token ${token===0?'Gertak':token} siap di ${territoryName(id)}.`;this.render();
  }
  private legalForSelected(){
    if(this.phase!=='place'||this.cover)return[];
    if(this.coach)return this.coach.step.order?[this.coach.step.order.territory]:[];
    if(this.selectedToken===null)return legalTerritories(this.state,this.active);
    const rest=this.plans[this.active].filter(o=>o.token!==this.selectedToken).map(o=>o.territory);
    return TERRITORIES.map(t=>t.id).filter(id=>!rest.includes(id)&&canPlace(this.state,this.active,[...rest,id]));
  }
  private toggleSwap(id:number){if(this.swapUsed||this.plans.rusia.some(o=>o.territory===id&&o.token===0))return;this.swaps=this.swaps.includes(id)?this.swaps.filter(v=>v!==id):[...this.swaps.slice(-1),id];this.render();}
  private mood(from:Faction,to:Faction){const t=this.state.players.find(p=>p.id===from)!.trust[to];return t<=-2?{face:'😡',text:'Dendam'}:t<0?{face:'😒',text:'Curiga'}:t>=2?{face:'😄',text:'Percaya'}:{face:'😐',text:'Netral'};}
  private tied(f:Faction){return this.pacts.some(p=>p.a===f||p.b===f);}
  private say(from:Owner,text:string){this.chat.push({from,text});}
  private note(from:Faction,to:Faction,kind:'janji'|'ancam'|'ajak',territory:number,accepted=true){(this.state.negotiations??=[]).push({round:this.state.round,from,to,kind,territory,accepted});}
  private sealPact(from:Faction,ai:Faction){
    const trust=this.state.players.find(p=>p.id===ai)!.trust[from];
    this.pacts.push({a:from,b:ai,choiceA:'setia',choiceB:!this.coach&&randomAt(this.state.seed,this.state.round,FACTIONS.indexOf(ai),69)<(trust<0?.55:.23)?'khianat':'setia'});this.sfx.play('loyal');
  }
  /** AI seats approach the active human first; two visitors at most keeps the phase short. */
  private prepareDeals(){
    if(this.coach){this.proposals=[{...LESSON.proposal}];this.deal={target:'china',kind:'ajak',land:9};return;}
    const seats=FACTIONS.filter(f=>!this.humans.includes(f)).sort((a,b)=>randomAt(this.state.seed,this.state.round,FACTIONS.indexOf(a),this.turnIndex,41)-randomAt(this.state.seed,this.state.round,FACTIONS.indexOf(b),this.turnIndex,41));
    this.proposals=[];
    for(const ai of seats){
      if(this.proposals.length===2)break;
      const open=!this.tied(ai)&&!this.tied(this.active)&&!this.proposals.some(p=>p.kind==='pakta');
      const offer=aiProposal(observe(this.state,ai),this.active,open);if(offer)this.proposals.push(offer);
    }
    const target=FACTIONS.find(f=>f!==this.active&&!this.tied(f))??FACTIONS.find(f=>f!==this.active)!;
    this.deal={target,kind:this.tied(this.active)?'ajak':'pakta',land:this.suggested('ajak',target)[0]??0};
  }
  private suggested(kind:Deal,target:Faction):number[]{
    const mine=new Set(legalTerritories(this.state,this.active)),theirs=new Set(legalTerritories(this.state,target));
    const rank=(ids:number[])=>ids.sort((a,b)=>Number(mine.has(b)&&theirs.has(b))-Number(mine.has(a)&&theirs.has(a)));
    const ids=this.state.lands.filter(l=>l.owner===(kind==='ajak'?'indonesia':target)).map(l=>l.id);
    return rank(kind==='ajak'?ids.filter(id=>theirs.has(id)):ids);
  }
  /** The region a player leaves alone in return for our promise, if there is one. */
  private promised(target:Faction,land:number):number|undefined{
    const reach=legalTerritories(this.state,target);
    return this.state.lands[land].owner===target?this.state.lands.find(l=>l.owner===this.active&&reach.includes(l.id))?.id:land;
  }
  private pactOpen(target:Faction){return!this.tied(this.active)&&!this.tied(target);}
  /** Never leave a choice selected that can no longer be sent. */
  private fitDeal(){
    if(this.tied(this.active))this.proposals=this.proposals.filter(p=>p.kind!=='pakta');
    const d=this.deal;if(d.kind==='pakta'&&!this.pactOpen(d.target))d.kind='ajak';
    if(d.kind!=='pakta'&&!this.suggested(d.kind,d.target).includes(d.land))d.land=this.suggested(d.kind,d.target)[0]??d.land;
  }
  /** A region in running text: its number too on small screens, where the map shows numbers. */
  private spot(id:number){return`<b class="place-name"><i>${String(id+1).padStart(2,'0')}</i>${territoryName(id)}</b>`;}
  /** What answering an offer leads to, in the rules' own terms. */
  private proposalEffect(p:Proposal):[string,string]{
    const who=factionName(p.from);
    if(p.kind==='pakta')return['kalian bersekutu ronde ini. Mau Setia atau Khianat, pilih diam-diam nanti.','tidak jadi bersekutu.'];
    if(p.kind==='janji')return[`Kamu tidak menyerang ${this.spot(p.territory)}, mereka tidak menyerang ${this.spot(p.offered!)}.`,'tidak ada janji. Kalian bebas saling serang.'];
    if(p.kind==='ajak')return[`${who} kemungkinan besar ikut menyerbu ${this.spot(p.territory)}. Yang totalnya paling tinggi tetap dapat wilayahnya.`,'mereka jalan sendiri.'];
    return[`Kamu berjanji tidak menyerang ${this.spot(p.territory)}.`,`mereka kemungkinan besar menjaga ${this.spot(p.territory)}, jadi wilayah lainnya lebih lemah.`];
  }
  /** What the offer being composed would do. */
  private dealEffect():string{
    const {target,kind,land}=this.deal,who=factionName(target),owner=this.state.lands[land].owner,human=this.humans.includes(target);
    if(kind==='pakta')return`<p>Kalau diterima, kalian bersekutu ronde ini. Setia atau khianat? Pilih diam-diam saat memasang token:</p>${this.pactTable()}`;
    if(kind==='janji'){const back=this.promised(target,land);return`<p>Kamu berjanji tidak menyerang ${this.spot(land)}.</p><p>${human?'Dia tidak wajib membalas.':back===undefined?`${who} tidak bisa menjangkau wilayahmu, jadi tidak ada janji balasan.`:`Kalau setuju, ${who} juga janji tidak menyerang ${this.spot(back)}.`}</p><p class="muted">Boleh ingkar, tapi mereka jadi kurang percaya.</p>`;}
    if(kind==='ajak')return owner!=='indonesia'?`<p class="warn">${this.spot(land)} bukan milik Indonesia, jadi ajakan ini tidak ada gunanya.</p>`:!legalTerritories(this.state,target).includes(land)?`<p class="warn">${who} tidak bisa menjangkau ${this.spot(land)}, jadi ajakan ini tidak ada gunanya.</p>`:`<p>${human?`Mau ikut menyerbu ${this.spot(land)} atau tidak, terserah dia.`:`Kalau setuju, ${who} kemungkinan besar ikut menyerbu ${this.spot(land)}.`}</p><p class="muted">Yang totalnya paling tinggi tetap dapat wilayahnya, bisa kamu, bisa mereka.</p>`;
    return owner!==target?`<p class="warn">${this.spot(land)} bukan milik ${who}, jadi ancaman ini tidak ada gunanya.</p>`:`<p>${human?'Dia mungkin':`${who} kemungkinan besar`} menjaga ${this.spot(land)}, jadi wilayah lainnya lebih lemah.</p><p class="muted">Cuma menggertak juga boleh.</p>`;
  }
  private pactTable(){return`<ul class="pact-table"><li><span>Sama-sama Setia</span><b>+1</b></li><li><span>Khianat sendirian</span><b>+2</b></li><li><span>Setia, tapi dikhianati</span><b>0</b></li><li><span>Sama-sama Khianat</span><b>−1</b></li></ul>`;}
  /** Everything agreed with this seat this round, so nobody has to read it back from the talk. */
  private agreements():{with:Faction;kind:Deal;text:string}[]{
    const me=this.active,seen=new Set<string>(),list=this.partners(me).map(f=>({with:f,kind:'pakta' as Deal,text:`<b>Pakta</b> dengan ${factionName(f)}`}));
    for(const n of (this.state.negotiations??[]).filter(n=>n.round===this.state.round&&(n.from===me||n.to===me)&&(n.accepted||n.kind==='ancam'))){
      const mine=n.from===me,other=mine?n.to:n.from,key=`${n.kind}/${n.from}/${n.to}/${n.territory}`;if(seen.has(key))continue;seen.add(key);
      list.push({with:other,kind:n.kind,text:n.kind==='janji'?mine?`<b>Kamu</b> tidak menyerang ${this.spot(n.territory)}`:`<b>${factionName(other)}</b> tidak menyerang ${this.spot(n.territory)}`:n.kind==='ajak'?`Serang ${this.spot(n.territory)} bersama ${factionName(other)}`:mine?`Kamu mengancam ${this.spot(n.territory)}`:`${factionName(other)} mengancam ${this.spot(n.territory)}`});
    }
    return list;
  }
  private agreementsHtml(){
    const list=this.agreements();
    return`<section class="agreements"><h3 class="panel-head">Kesepakatanmu ronde ini</h3>${list.length?`<ul>${list.map(a=>`<li class="${a.kind}" style="--from:${INK[a.with]}">${emblem(a.with,ICONS[a.with])}<span>${a.text}</span></li>`).join('')}</ul>`:'<p class="muted">Belum ada.</p>'}</section>`;
  }
  private talkHtml(){return this.chat.length?`<h3 class="panel-head">Percakapan</h3><div class="chat-log">${this.chat.slice(-8).map(c=>`<p class="${c.from===this.active?'me':''}" style="--from:${c.from==='indonesia'?'#8a2b22':INK[c.from]}">${emblem(c.from,ICONS[c.from])}<span><b>${c.from===this.active?'Kamu':factionName(c.from)}${c.ok===undefined?'':c.ok?' <em class="yes">✓ setuju</em>':' <em class="no">✗ menolak</em>'}</b>${escape(c.text)}</span></p>`).join('')}</div>`:'';}
  private proposalText(p:Proposal){
    const place=territoryName(p.territory);
    if(p.kind==='pakta')return'Mari buat Pakta. Kami setia... selama kamu setia.';
    if(p.kind==='janji')return`Jangan sentuh ${place}, dan kami tidak menyentuh ${territoryName(p.offered!)}. Sepakat?`;
    if(p.kind==='ajak')return`Indonesia lengah di ${place}. Kita serbu bersama?`;
    return`Jauhi ${place}, atau kami balas!`;
  }
  private answerProposal(index:number,yes:boolean){
    const p=this.proposals[index];if(!p||p.to!==this.active)return;this.proposals.splice(index,1);this.sfx.play(yes?'message':'tap');
    this.say(p.from,this.proposalText(p));
    if(p.kind==='pakta'){
      if(yes&&(this.tied(p.from)||this.tied(p.to)))this.say(p.to,'Telat, sudah ada yang berpakta.');
      else if(yes){this.sealPact(p.to,p.from);this.fitDeal();this.say(p.to,'Oke, kita berpakta!');}
      else this.say(p.to,'Kali ini tidak dulu.');
    }else if(p.kind==='janji'){
      if(yes){this.note(p.to,p.from,'janji',p.territory);this.note(p.from,p.to,'janji',p.offered!);}
      this.say(p.to,yes?'Sepakat. Jangan ingkar.':'Kami tidak mau janji apa-apa.');
    }else if(p.kind==='ajak'){if(yes)this.note(p.to,p.from,'ajak',p.territory);this.say(p.to,yes?'Ayo, kita serbu bersama!':'Maju sendiri saja.');}
    else if(yes){this.note(p.to,p.from,'janji',p.territory);this.say(p.to,'Oke, kami mundur dari sana.');}
    else {this.note(p.to,p.from,'ancam',p.territory);this.say(p.to,'Coba saja hentikan kami!');}
    this.render();
  }
  private sendMessage(){
    const {target,kind,land}=this.deal,human=this.humans.includes(target);
    if(!human&&this.sent[target]>=PATIENCE){this.toast(`${factionName(target)} sudah bosan. Coba lagi ronde depan.`);return;}
    if(kind==='pakta'&&(this.tied(this.active)||this.tied(target))){this.toast('Salah satu dari kalian sudah terikat Pakta.');return;}
    this.sent[target]++;this.sfx.play('message');const pactsBefore=this.pacts.length;
    const name=factionName(target),place=territoryName(land);
    this.say(this.active,{pakta:`${name}, berpakta, yuk.`,janji:`${name}, kami tidak akan menyerang ${place}.`,ajak:`${name}, kami mau mengajak kalian menyerbu ${place}.`,ancam:`${name}, awas. Kami bakal menyerang ${place}!`}[kind]);
    const reply=human?null:aiReply(observe(this.state,target),this.active,kind,land,this.state.seed+this.chat.length*163+this.state.round);
    if(reply){this.chat.push({from:target,text:reply.text.replace(/^[^:]+: /,''),ok:kind==='ancam'?undefined:reply.accepted});if(kind!=='ancam')this.toast(reply.accepted?`✓ ${name} setuju.`:`✗ ${name} menolak.`);}
    if(kind==='pakta'){
      if(human){if(!this.offers.some(o=>o.from===this.active&&o.to===target))this.offers.push({from:this.active,to:target});this.toast(`Terkirim. ${name} akan menjawab saat gilirannya.`);}
      else if(reply!.accepted)this.sealPact(this.active,target);
    }else{
      this.note(this.active,target,kind,land,reply?.accepted??true);
      if(kind==='janji'&&reply?.accepted){
        // A promise about the target's own island is answered with one about ours.
        const back=this.promised(target,land);
        if(back!==undefined)this.note(target,this.active,'janji',back);
        if(back!==undefined&&back!==land)this.say(target,`Gantinya, ${territoryName(back)} aman dari kami.`);
      }
    }
    if(this.pacts.length>pactsBefore)this.fitDeal();
    this.render();
  }
  private acceptOffer(index:number,accepted:boolean){
    const offer=this.offers[index];if(!offer||offer.to!==this.active)return;
    if(accepted&&this.pacts.some(p=>[p.a,p.b].includes(offer.from)||[p.a,p.b].includes(offer.to))){this.toast('Tawaran ini hangus karena salah satu dari kalian sudah terikat Pakta.');this.offers.splice(index,1);this.render();return;}
    this.sfx.play(accepted?'loyal':'tap');
    if(accepted)this.pacts.push({a:offer.from,b:offer.to,choiceA:'setia',choiceB:'setia'});
    this.chat.push({from:this.active,text:accepted?`Kami terima Pakta dari ${factionName(offer.from)}.`:`Kami tolak Pakta dari ${factionName(offer.from)}.`,ok:accepted});this.offers.splice(index,1);this.render();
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
    if(this.phase!=='duel'||this.cover||this.paused||this.upright||this.duelHits[side]!==null)return;
    const duel=this.duels[this.duelIndex];if(!this.humans.includes(side===0?duel.a:duel.b))return;
    this.duelHits[side]=duelMiss(this.duelPosition);this.sfx.play('lock');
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
    const quiet=this.result.result.battles.filter(b=>Object.keys(b.orders).length===1);
    const busy=this.result.result.battles.filter(b=>Object.keys(b.orders).length>1).sort((a,b)=>Object.keys(a.orders).length-Object.keys(b.orders).length||Math.max(...Object.values(a.totals) as number[])-Math.max(...Object.values(b.totals) as number[]));
    this.revealGroups=[...(quiet.length?[quiet]:[]),...busy.map(b=>[b])];this.revealIndex=0;
    for(const s of scoreGame(this.state))this.before[s.faction]=s.total;
    this.placeBefore=ranking(scoreGame(this.state));
    this.openGroup();
  }
  private nextBattle(){
    if(this.revealIndex+1<this.revealGroups.length){this.revealIndex++;this.openGroup();}
    else this.showScore();
  }
  /** One reveal beat. The outcome stays hidden in the panel until the clash lands on the board. */
  private openGroup(){
    const group=this.revealGroups[this.revealIndex],last=this.revealIndex===this.revealGroups.length-1,single=group?.length===1;
    this.stage=this.reduced||!group?2:0;this.selectedLand=null;this.changePhase('reveal',this.reduced?6:12);
    if(!group)return;
    const title=single?territoryName(group[0].territory):'Wilayah tenang';
    if(this.reduced){this.battleResult(group);return;}
    this.banner(`<small>${last?'PERTEMPURAN PUNCAK':`BUKAAN ${this.revealIndex+1}/${this.revealGroups.length}`}</small><strong>${title}</strong>`,last?'hot':'');
    this.board.playBattles(group,last&&single,{
      suspense:lead=>{if(single)this.sfx.play('suspense',last?2:1,lead);},
      open:()=>{this.stage=1;this.sfx.play('flip');this.refreshBattle();},
      charge:()=>this.sfx.play('charge'),
      impact:popped=>{this.sfx.play('impact',single?last?3:2:0);if(popped)this.sfx.play('pop');},
      result:()=>{this.stage=2;this.battleResult(group);this.refreshBattle();},
      done:()=>{this.deadline=performance.now()+(last?2600:1500);},
    });
  }
  private battleResult(group:Battle[]){
    const taken=group.filter(b=>b.winner!==b.previousOwner),sound=taken.length?'capture':'hold';
    if(group.length!==1){this.sfx.play(sound);this.banner(`<small>Wilayah tenang</small><strong>${taken.length?`${taken.length} wilayah berpindah`:'Semua bertahan'}</strong>`);return;}
    const b=group[0],bluffer=FACTIONS.find(f=>b.orders[f]===0&&FACTIONS.some(o=>o!==f&&b.orders[o]===3));
    const line=quip(b,this.state.seed+this.state.round);this.sfx.play(bluffer?'bluff':sound);
    this.banner(`<small>${territoryName(b.territory)}</small><strong style="color:${COLORS[b.winner]}">${factionName(b.winner)} ${taken.length?'merebut!':'bertahan!'}</strong>${bluffer?`<em>🎈 Kena Gertak! ${factionName(bluffer)} +1 poin</em>`:`<q>${line}</q>`}`,taken.length?'hot':'');
  }
  private refreshBattle(){
    const list=document.querySelector('.battle-list');if(this.phase!=='reveal'||!list)return;
    list.innerHTML=this.battlesHtml();this.renderStatus();this.updateBoard();this.coach?.draw();
  }
  private battlesHtml(){
    const group=this.revealGroups[this.revealIndex]||[];
    return group.map(b=>{
      const sides=(Object.keys(b.totals) as Owner[]).sort((x,y)=>this.stage?b.totals[y]!-b.totals[x]!:0),done=this.stage===2,taken=b.winner!==b.previousOwner;
      return`<article class="battle ${done&&taken?'taken':''}"><header><strong>${territoryName(b.territory)}</strong>${done?`<b class="stamp ${taken?'won':''}" style="--faction:${INK[b.winner]}">${taken?'direbut':'bertahan'}</b>`:''}</header>${sides.map(f=>{const t=b.orders[f],total=b.totals[f]!,bonus=total-(t??0);return`<div class="side ${done?f===b.winner?'wins':'loses':''}" style="--faction:${COLORS[f]};--share:${this.stage?Math.min(1,total/5):0}">${emblem(f,ICONS[f])}<span>${factionName(f)}${f===b.previousOwner?'<small>pemilik</small>':''}</span><em>${this.stage===0?t===undefined?'':'▣':`${t===undefined?'':t===0?'Gertak':t}${bonus?`${t===undefined?'':' '}+${bonus}`:''}`}</em><b>${this.stage===0?'?':total}</b></div>`;}).join('')}${this.stage===0?'<small>Token masih tertutup...</small>':done?`<small>${factionName(b.winner)} ${taken?'merebut':'bertahan'}${b.duel?' lewat duel':''}. ${b.reason}</small>`:''}</article>`;}).join('');
  }
  /** Ownership as the audience has seen it so far; unopened results never leak early. */
  private shown():GameState{
    if(this.phase!=='reveal'||!this.result)return this.state;
    const seen=this.revealGroups.slice(0,this.revealIndex+(this.stage===2?1:0)).flat(),winners=new Map(seen.map(b=>[b.territory,b.winner]));
    return{...this.state,lands:this.state.lands.map(l=>winners.has(l.id)?{...l,owner:winners.get(l.id)!}:l)};
  }
  private banner(html:string,tone=''){const node=document.querySelector<HTMLElement>('#battle-banner')!;node.innerHTML=html;node.className=html?`visible ${tone}`:'';}
  private announce(title:string,text:string,tone:string){
    const node=document.querySelector<HTMLElement>('#announce')!;node.innerHTML=`${tone==='betray'?picture('pakta-khianat','announce-card'):tone==='loyal'?picture('pakta-setia','announce-card'):''}<strong>${title}</strong><span>${text}</span>`;node.className='';void node.offsetWidth;node.className=`visible ${tone}`;
    clearTimeout(this.announceTimer);this.announceTimer=window.setTimeout(()=>{node.className='';},3200);
  }
  private showScore(){
    if(!this.result)return;this.holdersBefore=resourceHolders(this.state);this.board.cancelBattle();this.banner('');this.state=this.result.state;this.selectedLand=null;this.changePhase('score',15);
    // A pact the players were part of always outranks gossip between AI seats.
    const ours=this.pacts.filter(p=>this.humans.includes(p.a)||this.humans.includes(p.b)),told=ours.length?ours:this.pacts;
    const stabs=betrayals(told),mutual=told.some(p=>p.choiceA==='khianat'&&p.choiceB==='khianat'),mine=stabs.find(x=>this.humans.includes(x.victim))??stabs.find(x=>this.humans.includes(x.traitor))??stabs[0];
    if(mine){this.announce('DITELIKUNG!',`${factionName(mine.traitor)} menusuk ${factionName(mine.victim)} dari belakang: +2 poin.`,'betray');this.sfx.play('betray');}
    else if(mutual){this.announce('SALING TELIKUNG!','Dua-duanya khianat, dua-duanya rugi 1 poin.','betray');this.sfx.play('betray');}
    else if(ours.length){this.announce('PAKTA DITEPATI','Dua-duanya setia, dua-duanya dapat 1 poin.','loyal');this.sfx.play('loyal');}
  }
  private toast(s:string){const node=document.querySelector<HTMLElement>('#toast')!;node.textContent=s;node.classList.add('visible');setTimeout(()=>node.classList.remove('visible'),3500);}
  private phaseIndex(){return this.phase==='news'?0:this.phase==='nego'?1:this.phase==='place'?2:this.phase==='russia'?3:['duel','reveal'].includes(this.phase)?4:5;}
  private renderStatus(){
    const round=this.phase==='score'?this.result?.result.round??this.state.round:this.state.round,count=indonesiaCount(this.shown()),safe=count<INDONESIA_WIN_THRESHOLD;
    const now=Math.min(6,round);
    document.querySelector('#top-status')!.innerHTML=`<span class="round-chip">RONDE <b>${now}</b>/6<i class="round-pips" aria-hidden="true">${[1,2,3,4,5,6].map(n=>`<i class="${n<now?'past':n===now?'now':''}"></i>`).join('')}</i></span><span class="id-warning ${safe?'safe':''}">${emblem('indonesia',ICONS.indonesia)} INDONESIA <b>${count}</b><small>${safe?'target aman':`rebut ${count-LIMIT} lagi`}</small>${this.goalBar(count)}</span>`;
    this.renderSectors();
  }
  private goalBar(count:number){return`<i class="goal-bar" aria-hidden="true">${goalBoxes(count).map(c=>`<i class="${c}"></i>`).join('')}</i>`;}
  /** Who holds each sector, always under the map. */
  private renderSectors(){
    const state=this.shown();
    document.querySelector('#sectors')!.innerHTML=this.phase==='menu'?'':SECTORS.map(name=>{const {owners,leader}=sectorView(state,name),say=leader?`${factionName(leader)} unggul${leader==='indonesia'?'':', +2 poin'}`:'belum ada yang unggul';
      return`<div class="sector ${leader&&leader!=='indonesia'?'led':''}" style="--owner:${leader?COLORS[leader]:'#8d7b5c'}" title="Sektor ${name}: ${say}"><b>${name}</b><span class="sector-cells" aria-hidden="true">${owners.map(o=>`<i style="--owner:${COLORS[o]}"></i>`).join('')}</span><span class="sector-lead">${leader?emblem(leader,ICONS[leader]):'<em>seri</em>'}${leader&&leader!=='indonesia'?'<em>+2</em>':''}</span><span class="sr">${say}</span></div>`;}).join('');
  }
  /** The seat whose point of view the screen may take, if there is exactly one. */
  private viewer():Faction|null{return this.phase==='menu'||this.cover?null:this.humans.length===1?this.humans[0]:['nego','place'].includes(this.phase)?this.active:null;}
  /** Standings as bars: how many points, and where they come from. */
  private ladder(){
    const scores=scoreGame(this.state),now=ranking(scores),top=Math.max(1,...scores.map(s=>parts(s).reduce((a,[,n])=>a+n,0))),me=this.viewer(),used=PARTS.filter(n=>scores.some(s=>parts(s).some(([p])=>p===n)));
    return`<ol class="ladder">${byRank(scores).map(s=>{const f=s.faction,step=this.placeBefore?this.placeBefore[f]-now[f]:0;return`<li class="${f===me?'mine':''}" style="--faction:${COLORS[f]}"><b class="place ${now[f]===1?'first':''}">${now[f]}</b>${emblem(f,ICONS[f])}<span class="ladder-name" style="color:${INK[f]}">${factionName(f)}${f===me?'<em class="you">Kamu</em>':''}</span><span class="ladder-move ${step>0?'up':step<0?'down':''}">${step>0?`▲${step}`:step<0?`▼${-step}`:''}</span><strong>${s.total}</strong><span class="ladder-bar" title="${parts(s).map(([n,v])=>`${n} ${v}`).join(', ')}${s.pactPoints<0?`, Pakta ${s.pactPoints}`:''}">${parts(s).map(([n,v])=>`<i class="part-${n.split(' ')[0].toLowerCase()}" style="width:${v/top*100}%"></i>`).join('')}</span></li>`;}).join('')}</ol><p class="ladder-key">${used.map(n=>`<span><i class="part-${n.split(' ')[0].toLowerCase()}"></i>${n}</span>`).join('')}</p>`;
  }
  /** Regions that changed hands this round, as old owner → new owner. */
  private moves(){
    const list=(this.result?.result.battles??[]).filter(b=>b.winner!==b.previousOwner);
    return list.length?`<h3 class="panel-head">Pindah tangan</h3><ul class="moves">${list.map(b=>`<li style="--faction:${COLORS[b.winner]}"><b>${TERRITORIES[b.territory].short}</b><span>${emblem(b.previousOwner,ICONS[b.previousOwner])}<i aria-hidden="true">→</i>${emblem(b.winner,ICONS[b.winner])}</span><span class="sr">dari ${factionName(b.previousOwner)} ke ${factionName(b.winner)}</span></li>`).join('')}</ul>`:'<p class="event-note">Ronde ini tidak ada wilayah yang berpindah.</p>';
  }
  private goalCard(text:string){const n=indonesiaCount(this.state);return`<div class="goal-card ${n<=LIMIT?'safe':''}">${emblem('indonesia',ICONS.indonesia)}<div><strong>${n<=LIMIT?'Target aman':`Rebut ${n-LIMIT} wilayah lagi`}</strong><small>${text}</small></div>${this.goalBar(n)}</div>`;}
  /** Who aims where, from the backs of the tokens. */
  private aims():{id:number;owners:Owner[]}[]{const own=generateIndonesiaOrders(this.state);return TERRITORIES.map(t=>({id:t.id,owners:[...FACTIONS.filter(f=>this.plans[f].some(o=>o.territory===t.id)),...(own.some(o=>o.territory===t.id)?['indonesia' as Owner]:[])]})).filter(a=>a.owners.length);}
  private hotspots(){
    const hot=this.aims().filter(a=>a.owners.length>1).sort((a,b)=>b.owners.length-a.owners.length);
    return hot.length?`<h3 class="panel-head">Jadi rebutan</h3><ul class="moves hot">${hot.map(a=>`<li><b>${TERRITORIES[a.id].short}</b><span>${a.owners.map(o=>emblem(o,ICONS[o])).join('')}</span><span class="sr">${a.owners.map(factionName).join(', ')}</span></li>`).join('')}</ul>`:'<p class="event-note">Tidak ada wilayah yang jadi rebutan.</p>';
  }
  render(){
    this.coach?.sync();
    const p=PRESIDENT_META[this.state.president],panel=document.querySelector<HTMLElement>('#control-panel')!,scroll=this.renderedPhase===this.phase+this.active?panel.scrollTop:0;
    this.renderStatus();
    document.querySelector('#phase-strip')!.innerHTML=`<div class="phase-steps">${PHASES.map((s,i)=>`<span class="${i===this.phaseIndex()?'current':i<this.phaseIndex()?'past':''}"><b>${i<this.phaseIndex()?'✓':i+1}</b><em>${s}</em></span>`).join('')}</div>`;
    document.querySelector('#timer-slot')!.innerHTML=`<div class="timer ${this.timer&&this.clock<=10&&this.clock>0?'low':''}"><span id="timer-value">${this.timer?`${this.clock} dtk`:'Timer mati'}</span><button id="timer-toggle" title="Nyalakan atau matikan timer">${this.timer?'◷':'∞'}</button></div>`;
    this.timeBar();
    document.querySelector('#timer-toggle')!.addEventListener('click',()=>{this.timer=!this.timer;this.deadline=performance.now()+this.clock*1000;this.render();});
    document.querySelector('#control-panel')!.innerHTML=this.cover?'<div class="eyebrow">Menunggu pemain</div><h2>Layar ditutup</h2><p>Token dan sikap Pakta disembunyikan.</p>':this.coach&&this.coach.page!==null?this.coach.pageHtml():this.panel(p);
    const land=!this.cover&&this.selectedLand!==null&&this.phase!=='reveal'?this.landInfo():'',wide=innerWidth>1000;
    document.querySelector('#land-slot')!.innerHTML=wide?land:'';if(!wide)panel.insertAdjacentHTML('afterbegin',land);
    this.renderStage();
    this.wirePanel();this.updateBoard();panel.scrollTop=scroll;{const log=document.querySelector('.chat-log');if(log)log.scrollTop=log.scrollHeight;}this.renderedPhase=this.phase+this.active;
    const scores=scoreGame(this.state),holders=resourceHolders(this.state),place=ranking(scores),top=Math.max(1,...scores.map(s=>s.total)),level=scores.every(s=>place[s.faction]===1),me=this.viewer();
    document.querySelector('#scoreboard')!.innerHTML=`${FACTIONS.map(f=>{const s=scores.find(v=>v.faction===f)!;return `<div class="faction-score ${this.humans.includes(f)?'human':''} ${f===me?'mine':''} ${f===this.active&&['nego','place','russia'].includes(this.phase)?'active':''}" style="--faction:${COLORS[f]};--share:${Math.max(0,s.total/top)}"><b class="faction-symbol">${emblem(f,ICONS[f])}${level||this.phase==='menu'?'':`<i class="place ${place[f]===1?'first':''}" title="Peringkat ${place[f]}">${place[f]}</i>`}</b><div><strong><i class="map-symbol" title="Simbol di peta">${ICONS[f]}</i> ${factionName(f)}</strong><small>${f===me?'<em class="you">Kamu</em>':this.humans.includes(f)?'Manusia ·':'AI ·'} ${s.territories} wilayah</small></div>${this.phase!=='menu'&&RESOURCES.some(r=>holders[r]===f)?`<span class="edges">${RESOURCES.filter(r=>holders[r]===f).map(r=>`<i title="Unggul ${r}: ${EDGES[r]}"><span class="sr">Unggul ${r}</span>${mapIcon(r,r.charAt(0))}</i>`).join('')}</span>`:''}${this.tied(f)&&!['menu','score','finished'].includes(this.phase)?`<span class="pact-mark" title="Pakta dengan ${this.partners(f).map(factionName).join(', ')}">${picture('ikon-pakta','pact-icon','🤝')}${this.partners(f).map(o=>emblem(o,'')).join('')}</span>`:''}<span>${s.total}${this.phase==='score'&&s.total!==this.before[f]?`<i class="delta ${s.total>this.before[f]?'up':'down'}">${s.total>this.before[f]?'+':'−'}${Math.abs(s.total-this.before[f])}</i>`:''}<small>poin</small></span></div>`;}).join('')}`;
    document.body.classList.toggle('reduced-motion',this.reduced);this.coach?.draw();
  }
  private partners(f:Faction):Faction[]{return this.pacts.filter(p=>p.a===f||p.b===f).map(p=>p.a===f?p.b:p.a);}
  private panel(p:typeof PRESIDENT_META[President]):string{
    const head=`<div class="eyebrow">${this.phase==='news'?'Siaran resmi':this.phase==='finished'?'Hasil akhir':this.phase==='reveal'?'Semua token dibuka':this.phase==='score'?'Laporan ronde':this.phase==='duel'?'Kekuatan seri':factionName(this.active)}</div>`;
    if(this.phase==='menu')return`${head}<h2>Ruang strategi</h2><p>Siapkan empat tokenmu. Nasib kepulauan ada di tangan kalian.</p>`;
    if(this.phase==='news')return`${head}<h2>Kabar Istana</h2><p class="rule-line"><b>${p.title}.</b> ${p.description.replace(/ Token Indonesia:.*$/,'')}</p><div class="fact"><span>Token Indonesia</span><b>${BALANCE_RULES.indonesiaTokens[this.state.president].map(t=>`<i>${t}</i>`).join('')}</b></div>${this.state.favored?`<p class="event-note">Kesayangan Istana: <b>${factionName(this.state.favored)}</b>. Token 3 mereka bernilai 4.</p>`:''}${this.state.strongest?`<div class="fact"><span>Pemain terkuat</span><b style="color:${INK[this.state.strongest]}">${factionName(this.state.strongest)}</b></div>`:'<div class="fact"><span>Pemain terkuat</span><b>Belum ada</b></div>'}${this.goalCard(`Indonesia memegang ${indonesiaCount(this.state)}, batasnya ${LIMIT}. Sisa ${7-this.state.round} ronde.`)}${this.state.round>1?this.ladder():''}${this.action('Mulai nego →')}`;
    if(this.phase==='nego'){
      const d=this.deal,info=DEALS.find(x=>x.kind===d.kind)!,near=this.suggested(d.kind,d.target),option=(id:number)=>`<option value="${id}" ${id===d.land?'selected':''}>${id+1}. ${TERRITORIES[id].name}</option>`,rest=TERRITORIES.map(t=>t.id).filter(id=>!near.includes(id));
      const answers:Record<Deal,[string,string]>={pakta:['Terima','Tolak'],janji:['Sepakat','Tolak'],ajak:['Serbu!','Tidak'],ancam:['Mundur','Tantang!']};
      const human=this.humans.includes(d.target),left=PATIENCE-this.sent[d.target],trust=this.state.players.find(p=>p.id===d.target)!.trust[this.active];
      const offers=this.proposals.map((p,i)=>{const [yes,no]=this.proposalEffect(p);return`<div class="proposal" style="--from:${INK[p.from]}">${picture(CARD[p.kind],'proposal-card')}<strong>${emblem(p.from,ICONS[p.from])} ${factionName(p.from)}</strong><p>“${this.proposalText(p)}”</p><ul class="effects"><li><b>${answers[p.kind][0].replace('!','')}:</b> ${yes}</li><li><b>${answers[p.kind][1].replace('!','')}:</b> ${no}</li></ul><div><button data-reply="${i}" data-yes="1">${answers[p.kind][0]}</button><button data-reply="${i}">${answers[p.kind][1]}</button></div></div>`;}).join('')+this.offersHtml();
      const step=(n:number,text:string)=>`<span class="deal-label"><i>${n}</i>${text}</span>`;
      return`${head}<h2>Semua boleh berjanji</h2><p class="muted nego-intro">Jawab tawaran atau ajukan sendiri. Malas bicara? Lewati saja.</p>${this.agreementsHtml()}${offers?`<h3 class="panel-head">Tawaran untukmu</h3>${offers}`:''}
      <div class="deal"><h3 class="panel-head">Ajukan tawaran</h3>${step(1,'Mau bicara dengan siapa?')}<div class="deal-targets">${FACTIONS.filter(f=>f!==this.active).map(f=>{const m=this.mood(f,this.active),ai=!this.humans.includes(f),ally=this.partners(f)[0];return`<button data-target="${f}" aria-pressed="${f===d.target}" style="--from:${INK[f]}">${emblem(f,`<b>${ICONS[f]}</b>`)}${factionName(f)}<small>${ai?this.sent[f]>=PATIENCE?'🥱 Bosan':`${m.face} ${m.text}`:'Manusia'}</small>${ally?`<small class="ally">${ally===this.active?'Paktamu':`Pakta ${emblem(ally,ICONS[ally])}<span class="sr">${factionName(ally)}</span>`}</small>`:''}</button>`;}).join('')}</div>
      ${step(2,'Mau apa?')}<div class="deal-kinds">${DEALS.map(k=>{const shut=k.kind==='pakta'&&!this.pactOpen(d.target);return`<button data-kind="${k.kind}" aria-pressed="${k.kind===d.kind}" ${shut?'aria-disabled="true"':''}>${picture(CARD[k.kind],'deal-card',`<b>${k.icon}</b>`)}${k.label}${shut?'<small>terikat</small>':''}</button>`;}).join('')}</div>
      ${d.kind==='pakta'?'':`<label>${step(3,'Wilayah mana? Boleh ketuk di peta')}<select id="nego-land">${near.length?`<optgroup label="Disarankan">${near.map(option).join('')}</optgroup>`:''}<optgroup label="Lainnya">${rest.map(option).join('')}</optgroup></select></label>`}
      <div class="deal-effect"><strong>Efeknya</strong>${this.dealEffect()}${human||d.kind==='ancam'?'':`<div class="chance"><span>Peluang mau</span><i style="--chance:${acceptChance(trust)}"></i><b>${Math.round(acceptChance(trust)*100)}%</b></div>`}</div>
      <button id="send-message" class="secondary">${info.icon} ${info.send} ${factionName(d.target)}</button>${human?'':`<small class="muted">${left>0?`Sisa ${left} pesan untuk ${factionName(d.target)} ronde ini.`:`${factionName(d.target)} sudah bosan. Coba lagi ronde depan.`}</small>`}</div>
      ${this.talkHtml()}${this.action('Selesai nego →')}`;
    }
    if(this.phase==='place'){
      const orders=this.plans[this.active],remaining=4-orders.length;
      return`${head}<h2>Pasang secara rahasia</h2><p>${remaining?`Ketuk atau seret token ke wilayah yang menyala. Sisa <b>${remaining}</b>.`:'Semua token sudah terpasang. Yakin?'}</p><div class="token-tray">${([3,2,1,0] as Token[]).map(t=>{const placed=orders.find(o=>o.token===t);return`<button class="token ${this.selectedToken===t?'chosen':''} ${placed?'placed':''}" data-token="${t}" aria-pressed="${this.selectedToken===t}" style="--token:${INK[this.active]}">${this.miniature(t)}<b>${t}</b><span>${TOKEN_NAMES[t]}<small>${placed?TERRITORIES[placed.territory].short:'siap'}</small></span></button>`;}).join('')}</div><div class="placement-list">${orders.map(o=>`<button data-remove="${o.token}" title="Ambil kembali token" aria-label="Ambil kembali token ${o.token} dari ${TERRITORIES[o.territory].name}"><b>${o.token}</b> ${TERRITORIES[o.territory].short} <span>×</span></button>`).join('')}</div>${this.notice?`<p class="placement-notice">${this.notice}</p>`:''}<div class="ability">${abilityIcon(this.active,ICONS[this.active])}<span>${FACTION_META[this.active].ability}</span></div>${this.edgesHtml()}${this.offersHtml()}${this.agreements().some(a=>a.kind!=='pakta')?this.agreementsHtml():''}${this.pactHtml()}<small class="muted">Cuma kamu yang bisa melihat angka tokenmu.</small>${this.action(remaining?'Siap, sisanya acak →':'Kunci token →')}`;
    }
    if(this.phase==='russia')return`${head}<h2>Satu kesempatan Konsorsium</h2><p>Kelihatan siapa mengincar apa, tapi angkanya masih rahasia.</p>${this.humans.includes('rusia')?`<p>Pilih dua tokenmu yang mau ditukar tempatnya.</p><div class="swap-options">${this.plans.rusia.map(o=>`<button data-swap="${o.territory}" class="secondary ${this.swaps.includes(o.territory)?'chosen':''}" ${this.swapUsed||o.token===0?'disabled':''}>▣ ${o.territory+1}. ${TERRITORIES[o.territory].short}${o.token===0?' · Gertak tidak bisa':''}</button>`).join('')}</div><button id="swap-russia" class="secondary" ${this.swaps.length!==2||this.swapUsed?'disabled':''}>${this.swapUsed?'Sudah ditukar ✓':'Tukar dua token'}</button>`:'<p class="event-note">Konsorsium sudah selesai. Tokennya ditukar atau tidak? Cuma mereka yang tahu.</p>'}${this.hotspots()}${this.action('Buka semua token →')}`;
    if(this.phase==='duel'){
      const d=this.duels[this.duelIndex];return`${head}<h2>Duel ketepatan</h2><p><b>${factionName(d.a)}</b> dan <b>${factionName(d.b)}</b> sama kuat di <b>${territoryName(d.territory)}</b>. Yang paling tepat dapat wilayahnya.</p><p>Tekan sekali tepat saat jarum menunjuk ke atas!</p><div class="duel-buttons">${[d.a,d.b].map((f,i)=>`<button class="secondary" id="duel-${i}" ${!this.humans.includes(f)?'disabled':''} style="border-color:${INK[f]}">${emblem(f,ICONS[f])}<b>${factionName(f)}</b>${this.humans.includes(f)?i===0?'A / sisi kiri':'L / sisi kanan':'AI sudah siap'}</button>`).join('')}</div><p class="muted">Tidak menekan berarti meleset. Kalau sama persis, pemilik lama bertahan. Kalau dua-duanya penyerang, diundi.</p>`;
    }
    if(this.phase==='reveal'){
      const group=this.revealGroups[this.revealIndex]||[];
      return`${head}<h2>${group.length>1?'Wilayah tenang':'Rebutan '+(group[0]?TERRITORIES[group[0].territory].short:'')}</h2><div class="reveal-count"><span>Bukaan ${this.revealIndex+1} / ${this.revealGroups.length}</span><button class="text-button" id="skip-reveal">Langsung ke skor</button></div><div class="battle-list">${this.battlesHtml()}</div>${this.action(this.revealIndex+1===this.revealGroups.length?'Lihat skor ronde →':'Wilayah berikutnya →')}`;
    }
    if(this.phase==='score')return`${head}<h2>Ronde ${this.result!.result.round} selesai</h2>${this.goalCard(`Indonesia memegang ${indonesiaCount(this.state)}, batasnya ${LIMIT}. ${this.state.status==='finished'?'Permainan selesai.':`${6-this.result!.result.round} ronde tersisa.`}`)}${this.pactReveal()}<h3 class="panel-head">Klasemen</h3>${this.ladder()}${this.moves()}${this.edgeNews()}<div class="round-log">${this.result!.result.messages.filter(s=>!/^Pakta /.test(s)).map(s=>`<p>${escape(s)}</p>`).join('')}</div>${this.action(this.state.status==='finished'?'Hasil akhir →':'Kabar ronde berikutnya →')}`;
    const idWon=this.state.winners.includes('indonesia');
    return`${head}<h2>${idWon?'Indonesia menang.':this.state.winners.map(factionName).join(' & ')+' menang!'}</h2><p>${idWon?'Kalian semua kalah. Indonesia masih memegang '+indonesiaCount(this.state)+' wilayah, padahal batasnya '+(INDONESIA_WIN_THRESHOLD-1)+'.':'Indonesia tinggal memegang '+indonesiaCount(this.state)+' wilayah. Ini hitungan akhirnya.'}</p>${this.ladder()}<div class="final-table">${scoreGame(this.state).sort((a,b)=>b.total-a.total).map(s=>`<div><b style="color:${INK[s.faction]}">${emblem(s.faction,ICONS[s.faction])} ${factionName(s.faction)}</b><strong>${s.total}</strong><small>${s.territories} wilayah + ${s.sectorPoints} sektor + ${s.fundPoints} Dana + ${s.bluffPoints} Gertak ${s.pactPoints<0?'−':'+'} ${Math.abs(s.pactPoints)} Pakta + ${s.lastNightPoints} Malam Terakhir</small></div>`).join('')}</div>${awards(this.state).length?`<div class="awards">${awards(this.state).map(a=>`<div><b>${a.icon}</b><span><strong>${a.title}</strong><small style="color:${INK[a.faction]}">${factionName(a.faction)} · ${a.detail}</small></span></div>`).join('')}</div>`:''}<button class="text-button" id="export-state">Unduh data permainan</button><div class="action-bar"><button class="primary" id="play-again">Main lagi →</button></div>`;
  }
  private action(label:string){return`<div class="action-bar"><button class="primary phase-action" id="advance">${label}</button></div>`;}
  private miniature(t:Token){const url=this.board.miniature(t,COLORS[this.active]);return`<img class="mini" alt="" draggable="false" src="${url||'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=='}">`;}
  /** Each Pakta of the round as two cards that turn over. */
  private pactReveal(){
    return this.pacts.length?`<div class="pact-reveal">${this.pacts.map(p=>`<div>${([[p.a,p.choiceA,p.choiceB],[p.b,p.choiceB,p.choiceA]] as const).map(([f,c,other])=>`<figure class="${c}"><span class="flip">${picture('pakta-punggung','back')}${picture(c==='setia'?'pakta-setia':'pakta-khianat','front')}</span><figcaption style="color:${INK[f]}">${factionName(f)}<b>${c==='setia'?'Setia':'Khianat'} ${c==='setia'?other==='setia'?'+1':'0':other==='setia'?'+2':'−1'}</b></figcaption></figure>`).join('')}</div>`).join('')}</div>`:'';
  }
  /** The large card over the map: palace news, the duel dial, or the closing picture. It never blocks the map underneath. */
  private renderStage(){
    const card=document.querySelector<HTMLElement>('#stage-card')!,p=PRESIDENT_META[this.state.president];let kind='',html='';
    const reading=this.coach!==null&&this.coach.page!==null;
    if(!this.cover&&this.phase==='news'&&this.selectedLand===null&&!reading){kind='news';html=`<article class="dispatch"><header>Kabar Istana</header>${portrait(p.name)}<strong>${p.name}<small>Presiden fiktif · ${p.title}</small></strong><blockquote>“${p.quote}”</blockquote></article>`;}
    if(!this.cover&&this.phase==='duel'){kind='duel';html=`<div class="dial">${picture('piringan-duel','dial-face')}<i class="dial-zone"></i><i id="needle"></i><strong class="duel-clock"><span id="duel-time">5.0</span><small>detik</small></strong></div>`;}
    if(this.phase==='finished'&&this.postcard){const lost=this.state.winners.includes('indonesia');kind='ending';html=`<article class="postcard">${picture(lost?'hasil-indonesia-menang':'hasil-pemain-menang','postcard-art')}<h3>${lost?'Nusantara bertahan':this.state.winners.map(factionName).join(' & ')+' berjaya'}</h3><button class="secondary" id="hide-postcard">Lihat peta akhir</button></article>`;}
    if(card.dataset.kind===kind&&kind!=='duel'&&card.dataset.round===String(this.state.round))return;
    card.dataset.kind=kind;card.dataset.round=String(this.state.round);card.className=kind;card.innerHTML=html;
    card.querySelector('#hide-postcard')?.addEventListener('click',()=>{this.postcard=false;this.renderStage();});
  }
  /** The label advantages of the seat on screen. Intel is secret, so this only ever sits in the private placement panel. */
  private edgesHtml(){
    const holders=resourceHolders(this.state),spy=intelReport(this.state,this.active);
    return RESOURCES.filter(r=>holders[r]===this.active).map(r=>`<div class="ability edge">${mapIcon(r,r.charAt(0))}<span><b>Unggul ${r}.</b> ${r==='Intel'&&spy?`Indonesia memasang token <b>${spy.token}</b> di <b>${territoryName(spy.territory)}</b> ronde ini.`:r==='Logistik'?'Satu token boleh melompat sejauh 2 wilayah.':`+${RESOURCE_RULES.fundPoints} poin selama kamu paling unggul.`}</span></div>`).join('');
  }
  /** Who gained or lost an advantage this round. */
  private edgeNews(){
    const now=resourceHolders(this.state),old=this.holdersBefore;
    return RESOURCES.filter(r=>old&&old[r]!==now[r]).map(r=>{const f=now[r];return`<div class="ability edge">${mapIcon(r,r.charAt(0))}<span>${f?`<b style="color:${INK[f]}">${factionName(f)}</b> kini unggul ${r}: ${EDGES[r]}.`:`<b>${factionName(old![r]!)}</b> kehilangan keunggulan ${r}.`}</span></div>`;}).join('');
  }
  private labelRace(r:ResourceLabel){
    const holder=resourceHolders(this.state)[r],counts=FACTIONS.map(f=>({f,n:resourceCount(this.state,f,r)})).filter(c=>c.n);
    return`<small class="label-race">${counts.map(c=>`<b style="color:${INK[c.f]}">${ICONS[c.f]} ${c.n}</b>`).join(' · ')||'Belum ada pemain yang punya'}${holder?` · ${factionName(holder)} unggul`:''}</small>`;
  }
  private landInfo(){
    if(this.selectedLand===null)return'';
    const t=TERRITORIES[this.selectedLand],owner=this.state.lands[this.selectedLand].owner;
    const routes=SEA_ROUTES.filter(r=>r.links.some(([a,b])=>a===t.id||b===t.id));
    return`<section class="land-info" aria-label="Detail wilayah"><div class="eyebrow">${t.id===10?'Pusat perebutan':`Wilayah ${String(t.id+1).padStart(2,'0')}`}</div><strong>${t.name}</strong><p>${t.sector} · ${mapIcon(t.resource)} <b>${t.resource}</b>${t.port?` · ${mapIcon('pelabuhan','⚓')} Pelabuhan`:''}</p>${this.labelRace(t.resource)}<small>${factionName(owner)} · ${t.neighbors.length} sambungan · bertahan +${defenseBonus(this.state,t.id)}</small>${this.threats(t.id)}<p class="neighbor-list"><i class="line-key"></i><b>Tetangga:</b> ${t.neighbors.map(id=>TERRITORIES[id].short).join(' · ')}</p>${routes.length?`<small class="route-names">${routes.map(r=>r.name).join(' / ')}</small>`:''}</section>`;
  }
  private threats(id:number){const list=FACTIONS.filter(f=>f!==this.state.lands[id].owner&&legalTerritories(this.state,f).includes(id)),names=[...(this.state.lands[id].owner!=='indonesia'&&indonesiaReach(this.state).has(id)?['indonesia' as Owner]:[]),...list];return names.length?`<small class="threats">Bisa diserang: ${names.map(f=>`<b style="color:${f==='indonesia'?'#8a2b22':INK[f]}">${ICONS[f]} ${factionName(f)}</b>`).join(', ')}</small>`:'';}
  private offersHtml(){return this.offers.map((o,i)=>o.to===this.active?`<div class="incoming"><strong>${factionName(o.from)} menawarkan Pakta.</strong><ul class="effects"><li><b>Terima:</b> kalian bersekutu ronde ini. Mau Setia atau Khianat, pilih diam-diam nanti.</li><li><b>Tolak:</b> tidak jadi bersekutu.</li></ul><div><button data-offer="${i}" data-accept="yes">Terima</button><button data-offer="${i}" data-accept="no">Tolak</button></div></div>`:'').join('');}
  private pactHtml(){
    const pact=this.pacts.find(p=>p.a===this.active||p.b===this.active);
    return`<div class="pact-info ${pact?'bound':''}"><strong>${pact?picture('ikon-pakta','pact-icon'):''}${pact?`Pakta dengan ${factionName(pact.a===this.active?pact.b:pact.a)}`:'Belum punya Pakta'}</strong><p>${pact?'Setia atau khianat? Diam-diam saja:':'Kalau nanti ada Pakta, kamu mau:'}</p><div class="pact-choice"><label><input type="radio" name="loyalty" value="setia" ${this.choices[this.active]==='setia'?'checked':''}>${picture('pakta-setia','pact-card')}<span>Setia</span></label><label><input type="radio" name="loyalty" value="khianat" ${this.choices[this.active]==='khianat'?'checked':''}>${picture('pakta-khianat','pact-card')}<span>Khianat</span></label></div>${pact?this.pactTable():''}</div>`;
  }
  private wirePanel(){
    document.querySelector('#advance')?.addEventListener('click',()=>this.advance());
    document.querySelectorAll<HTMLButtonElement>('[data-reply]').forEach(el=>el.addEventListener('click',()=>this.answerProposal(Number(el.dataset.reply),el.dataset.yes==='1')));
    const aim=()=>{this.fitDeal();this.sfx.play('tap');this.render();};
    document.querySelectorAll<HTMLButtonElement>('[data-target]').forEach(el=>el.addEventListener('click',()=>{this.deal.target=el.dataset.target as Faction;aim();}));
    document.querySelectorAll<HTMLButtonElement>('[data-kind]').forEach(el=>el.addEventListener('click',()=>{const {target}=this.deal;if(el.dataset.kind==='pakta'&&!this.pactOpen(target)){this.toast(this.tied(this.active)?'Kamu sudah terikat Pakta ronde ini.':`${factionName(target)} sudah terikat Pakta dengan ${factionName(this.partners(target)[0])}.`);return;}this.deal.kind=el.dataset.kind as Deal;aim();}));
    document.querySelector<HTMLSelectElement>('#nego-land')?.addEventListener('change',e=>{this.deal.land=Number((e.target as HTMLSelectElement).value);this.render();});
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
        if(e.button!==0)return;const token=Number(el.dataset.token) as Token;const sx=e.clientX,sy=e.clientY;let moved=false,ghost:HTMLElement|null=null,over:HTMLElement|null=null;
        el.setPointerCapture(e.pointerId);
        const move=(event:PointerEvent)=>{if(Math.hypot(event.clientX-sx,event.clientY-sy)>8){moved=true;el.classList.add('dragging');}
          if(!moved)return;
          if(!ghost){ghost=document.createElement('div');ghost.className='drag-ghost';ghost.style.setProperty('--token',COLORS[this.active]);ghost.textContent=token===0?'🎈':String(token);document.body.append(ghost);this.selectedToken=token;this.updateBoard();}
          ghost.style.transform=`translate(${event.clientX}px,${event.clientY}px)`;
          const id=this.board.regionAt(event.clientX,event.clientY),label=id===null?null:this.board.labels[id];
          if(label!==over){over?.classList.remove('drop-target');over=label;if(label?.classList.contains('legal'))label.classList.add('drop-target');}
        };
        const clean=()=>{el.removeEventListener('pointermove',move);el.removeEventListener('pointerup',up);el.removeEventListener('pointercancel',cancel);el.removeEventListener('lostpointercapture',cancel);el.classList.remove('dragging');ghost?.remove();ghost=null;over?.classList.remove('drop-target');};
        const up=(event:PointerEvent)=>{clean();if(moved){const id=this.board.regionAt(event.clientX,event.clientY);if(id!==null)this.place(token,id);else{this.selectedToken=token;this.render();}}};
        const cancel=()=>clean();el.addEventListener('pointermove',move);el.addEventListener('pointerup',up);el.addEventListener('pointercancel',cancel);el.addEventListener('lostpointercapture',cancel);
      });
    });
    document.querySelectorAll<HTMLButtonElement>('[data-swap]').forEach(el=>el.addEventListener('click',()=>this.toggleSwap(Number(el.dataset.swap))));
    document.querySelector('#swap-russia')?.addEventListener('click',()=>{if(this.swaps.length!==2||this.swapUsed)return;this.plans.rusia=swapRussia(this.plans.rusia,this.swaps[0],this.swaps[1]);this.swapUsed=true;this.swaps=[];this.render();});
    for(const side of [0,1] as const)document.querySelector(`#duel-${side}`)?.addEventListener('click',()=>this.hit(side));
  }
  private updateBoard(){
    const marks:Record<number,Mark>={},pieces:Piece[]=[],taken:number[]=[],mine=this.viewer();
    const backs=()=>{for(const f of FACTIONS)for(const o of this.plans[f])pieces.push({territory:o.territory,owner:f,token:null});for(const o of generateIndonesiaOrders(this.state))pieces.push({territory:o.territory,owner:'indonesia',token:null});};
    if(!this.cover){
      if(this.phase==='place')for(const o of this.plans[this.active])pieces.push({territory:o.territory,owner:this.active,token:o.token});
      const spy=this.phase==='place'?intelReport(this.state,this.active):null;if(spy)marks[spy.territory]={counters:[{owner:'indonesia',text:String(spy.token),say:`Token ${spy.token}`}]};
      if(this.phase==='russia')backs();
      if(this.phase==='place')for(const o of this.plans[this.active])(marks[o.territory]??={}).counters=[...(marks[o.territory].counters??[]),{owner:this.active,text:String(o.token),say:o.token===0?'Gertak':`Token ${o.token}`}];
      if(this.phase==='russia')for(const a of this.aims())marks[a.id]={counters:a.owners.map(owner=>({owner,text:'?',say:`token ${factionName(owner)}`}))};
      if(this.phase==='reveal'&&this.result){backs();const waiting=new Set(this.revealGroups.slice(this.revealIndex+1).flat().map(b=>b.territory));pieces.splice(0,pieces.length,...pieces.filter(p=>waiting.has(p.territory)));
        for(const group of this.revealGroups.slice(0,this.revealIndex+(this.stage===2?1:0)))for(const b of group){if(b.winner!==b.previousOwner)taken.push(b.territory);marks[b.territory]={note:b.winner!==b.previousOwner?'Direbut':'Bertahan'};}}
    }
    if(this.phase==='score')for(const b of this.result?.result.battles??[])if(b.winner!==b.previousOwner)taken.push(b.territory);
    this.board.setPieces(pieces,!this.reduced);this.board.setNight(this.phase!=='menu'&&(this.state.round===6||this.state.status==='finished'));
    this.board.update(this.shown(),this.legalForSelected(),this.cover?null:this.phase==='nego'&&!this.coach&&this.deal.kind!=='pakta'?this.deal.land:this.selectedLand,marks,{mine,taken,links:this.cover?null:this.coach?.links??this.selectedLand,raids:mine&&['nego','place'].includes(this.phase)?raids(this.state,mine):[],threats:mine&&['nego','place'].includes(this.phase)?threats(this.state,mine):{}});
  }
  private showRules(){
    const host=document.createElement('div');host.className='screen-overlay help-overlay';
    const wasPaused=this.paused,duelElapsed=performance.now()-this.duelStart;this.paused=true;
    host.innerHTML=`<section class="help-sheet"><div class="eyebrow">Contekan</div><h2>Cara bermain</h2><h3>1. Tujuan dan poin</h3><ul class="rules"><li><b>Tujuan bersama:</b> sampai akhir ronde 6, pangkas wilayah Indonesia jadi ${INDONESIA_WIN_THRESHOLD-1} atau kurang. Kalau gagal, semua pemain kalah. Kalau berhasil, poin tertinggi yang menang.</li><li><b>Poin:</b> +1 per wilayah, +2 kalau wilayahmu paling banyak di satu sektor (Indonesia ikut dihitung), +${RESOURCE_RULES.fundPoints} kalau unggul Dana, ditambah poin Gertak dan Pakta. Wilayah yang direbut di ronde 6 dapat +1 lagi. Kalau poin sama, lihat jumlah wilayah, lalu Gertak. Masih sama? Menang bareng.</li></ul><h3>2. Papan</h3><ul class="rules"><li><b>Tanda status:</b> lambang di pojok kartu wilayah adalah pemiliknya. Wilayahmu berbingkai warna faksimu, dan tanda merahnya menunjukkan siapa yang bisa menyerang: ⚔\uFE0E2 berarti dua pemain, dan lambang merah di sebelah pedang berarti Indonesia juga bisa. Baris di bawah peta menunjukkan penguasa tiap sektor. Angka di lambang papan skor adalah peringkat. Kotak merah di atas adalah wilayah yang masih harus direbut dari Indonesia.</li><li><b>Peta Nusantara:</b> ada 18 wilayah di tiga sektor: Barat, Tengah, dan Timur. Tiap sektor punya dua label Logistik, dua Dana, dan dua Intel. Jangkar cuma penanda pelabuhan. Sulawesi Selatan paling strategis karena terhubung ke enam wilayah.</li><li><b>Garis di peta:</b> <i class="line-key"></i> garis putih tebal muncul saat kamu mengetuk wilayah, menuju semua tetangganya. <i class="line-key sea"></i> Garis putus-putus menandai tetangga yang dipisahkan laut: Selat Malaka, Selat Sunda, Selat Makassar, dan Laut Banda. Tetangga lain tidak diberi garis. Di layar kecil, garis tipis berujung titik cuma menunjukkan letak kartu itu di daratan.</li><li><b>Keunggulan label:</b> kumpulkan minimal ${RESOURCE_RULES.minimum} wilayah berlabel sama dan jadilah yang terbanyak. Kalau seri, tidak ada yang dapat. Ikonnya muncul di papan skor.<ul class="ability-list">${RESOURCES.map(r=>`<li>${mapIcon(r,r.charAt(0))}<span><b>${r}:</b> ${EDGES[r]}.</span></li>`).join('')}</ul></li></ul><h3>3. Token</h3><ul class="rules"><li><b>Empat token:</b> 3, 2, 1, dan Gertak 0. Pilih token lalu wilayah yang menyala, atau seret saja. Satu wilayah cukup satu tokenmu. Mau batal? Ketuk nama wilayahnya di daftar token.</li><li><b>Jangkauan:</b> wilayah sendiri dan tetangganya. Kalau tempatnya kurang dari empat, jarak 2 wilayah ikut dibuka. Kalau wilayahmu habis, kamu bebas memasang di mana saja. Koalisi Utara punya satu token bebas, dan yang unggul Logistik punya satu token sejauh 2 wilayah.</li><li><b>Pertempuran:</b> total tertinggi menang. Pemilik wilayah biasanya dapat bonus bertahan +1, walaupun tidak memasang token. Jadi token 2 cukup untuk merebut wilayah kosong.</li><li><b>Indonesia:</b> tokennya biasanya 3, 3, 2, 1. Kalau presidennya Pragmatis jadi 3, 3, 2, 2, dan kalau Koalisi Rapuh jadi 3, 3, 3, 2, 2. Tokennya dipasang acak di wilayahnya sendiri dan tetangganya, jadi wilayahmu bisa direbut lagi.</li><li><b>Kalau seri:</b> dua pemain yang sama kuat berduel. Seri berdua lawan Indonesia di wilayahnya dimenangkan Perlawanan. Selain itu, pemilik lama bertahan. Semua wilayah dihitung bersamaan dari keadaan awal ronde.</li><li><b>Gertak:</b> tiap token 3 pemain lain yang bertemu token 0 milikmu memberimu 1 poin. Token 3 yang bernilai 4 juga dihitung.</li></ul><h3>4. Tahapan ronde</h3><ul class="rules"><li><b>Setiap ronde:</b> kabar presiden → negosiasi → token → tukar Konsorsium → buka → skor. Sudah siap? Tekan tombol emas untuk lanjut. Timer boleh dimatikan.</li><li><b>Pakta:</b> maksimal satu per ronde, dan dua-duanya harus setuju. Sama-sama setia, masing-masing +1. Khianat sendirian, +2. Sama-sama khianat, masing-masing −1. Hati-hati, AI ingat siapa yang pernah ingkar.</li><li><b>Duel:</b> tekan A atau L, atau tombol di layar, tepat saat jarum menunjuk ke atas. Waktunya 5 detik, cuma sekali tekan. Malas duel? Nyalakan Duel otomatis di menu, nanti pemenangnya diundi.</li><li><b>Main bareng di satu perangkat:</b> oper layarnya setelah penutup muncul, dan jangan ngintip. AI juga tidak bisa mengintip pilihanmu.</li></ul><h3>5. Faksi</h3><ul class="rules"><li><b>Kemampuan faksi:</b><ul class="ability-list">${FACTIONS.map(f=>`<li>${abilityIcon(f,ICONS[f])}<span><b>${factionName(f)}.</b> ${FACTION_META[f].ability}</span></li>`).join('')}</ul></li></ul><p class="muted">Semua presiden di sini fiktif, dan tidak ada peristiwa konflik nyata. Aturan semua wilayah sama.</p><div class="action-bar"><button class="primary" id="close-help">Oke, paham →</button></div></section>`;
    document.body.append(host);host.querySelector('#close-help')!.addEventListener('click',()=>{host.remove();this.paused=wasPaused;this.deadline=performance.now()+this.clock*1000;if(this.phase==='duel')this.duelStart=performance.now()-duelElapsed;});
  }
}

const game=new GeoGame();
if(import.meta.hot)import.meta.hot.dispose(()=>game.board.dispose());
