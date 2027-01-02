import { FACTIONS } from './types';
import type { Battle, DuelResolver, Faction, GameState, Order, Owner, Pact, Plans, President, ResourceLabel, RoundResult, Score, Token } from './types';
import { FACTION_META, PRESIDENTS, TERRITORIES } from './data';
import { derivedSeed, RNG } from './rng';

export const INDONESIA_TOKENS: readonly Token[] = [3,3,2,1];
export const BASE_RULES = { indonesiaTokens: [3,3,2,1] as readonly Token[], nationalistRounds: [1,2,3,4,5,6] as readonly number[] };
export const BALANCE_RULES = {
  indonesiaTokens: {
    'bebas-aktif': [3,3,2,1], nasionalis: [3,3,2,1], pragmatis: [3,3,2,2], populis: [3,3,2,1], 'koalisi-rapuh': [3,3,3,2,2],
  } as Record<President, readonly Token[]>,
  nationalistRounds: [3,6] as readonly number[],
};
/** Batas proporsional terhadap peta 18 wilayah (versi 12 wilayah memakai 4). */
export const INDONESIA_WIN_THRESHOLD = 5;
export const TOKENS: readonly Token[] = [3,2,1,0];
const OWNERS: Owner[] = [...FACTIONS,'indonesia'];
const clone = <T>(x:T):T => JSON.parse(JSON.stringify(x)) as T;
export function indonesiaCount(state:GameState):number { return state.lands.filter(x=>x.owner==='indonesia').length; }
export function createGame(seed:number, president?:President):GameState {
  const rng=new RNG(seed);
  const state:GameState={version:2,scenario:'nusantara-18',seed:seed>>>0,rng:rng.state,round:1,president:president??rng.pick(PRESIDENTS),strongest:null,favored:null,
    lands:TERRITORIES.map(t=>({id:t.id,owner:t.initialOwner,capturedRound:0})),
    players:FACTIONS.map(id=>({id,bluffPoints:0,pactPoints:0,trust:{as:0,china:0,rusia:0,aus:0}})),history:[],status:'playing',winners:[]};
  state.strongest=strongestPlayer(state);
  if(state.president==='pragmatis')state.favored=rng.pick(FACTIONS);
  state.rng=rng.state; return state;
}
export function legalTerritories(state:GameState,faction:Faction):number[] {
  const own=state.lands.filter(t=>t.owner===faction).map(t=>t.id);
  if(!own.length)return TERRITORIES.map(t=>t.id);
  const allowed=new Set(own); for(const id of own)for(const n of TERRITORIES[id].neighbors)allowed.add(n);
  if(allowed.size<4)for(const id of [...allowed])for(const n of TERRITORIES[id].neighbors)allowed.add(n);
  return [...allowed].sort((a,b)=>a-b);
}
export const RESOURCES: readonly ResourceLabel[] = ['Logistik','Intel','Dana'];
export const RESOURCE_RULES = { minimum: 2, fundPoints: 2 };
export function resourceCount(state:GameState,faction:Faction,resource:ResourceLabel):number { return state.lands.filter(l=>l.owner===faction&&TERRITORIES[l.id].resource===resource).length; }
/** The one player with at least two territories of a label and more than every other player. Indonesia does not compete. */
export function resourceHolders(state:GameState):Record<ResourceLabel,Faction|null> {
  return Object.fromEntries(RESOURCES.map(resource=>{
    const counts=FACTIONS.map(f=>resourceCount(state,f,resource)),max=Math.max(...counts);
    return [resource,max>=RESOURCE_RULES.minimum&&counts.filter(c=>c===max).length===1?FACTIONS[counts.indexOf(max)]:null];
  })) as Record<ResourceLabel,Faction|null>;
}
/** Everything within two steps of a faction's land. */
function withinTwo(state:GameState,faction:Faction):Set<number> {
  const near=new Set(state.lands.filter(l=>l.owner===faction).map(l=>l.id));
  for(let step=0;step<2;step++)for(const id of [...near])for(const n of TERRITORIES[id].neighbors)near.add(n);
  return near;
}
/** Whether these territories can be used together in one plan: normal reach, one far token for AS, one two-step token for Logistik. */
export function canPlace(state:GameState,faction:Faction,territories:number[]):boolean {
  const allowed=legalTerritories(state,faction),remote=territories.filter(id=>!allowed.includes(id));
  if(!remote.length)return true;
  const anywhere=faction==='as'?1:0;
  if(remote.length<=anywhere)return true;
  if(resourceHolders(state).Logistik!==faction||remote.length>anywhere+1)return false;
  const near=withinTwo(state,faction);
  return remote.filter(id=>!near.has(id)).length<=anywhere;
}
/** Intel: where one Indonesian token will stand this round, and its value. */
export function intelReport(state:GameState,faction:Faction):Order|null {
  if(state.status==='finished'||resourceHolders(state).Intel!==faction)return null;
  const orders=generateIndonesiaOrders(state);
  return orders.length?new RNG(derivedSeed(state.seed,state.round,57)).pick(orders):null;
}
export function validatePlan(state:GameState,faction:Faction,orders:Order[]):string[] {
  const errors:string[]=[];
  if(orders.length!==4)errors.push('Pasang empat token.');
  if(new Set(orders.map(o=>o.token)).size!==4 || orders.some(o=>!TOKENS.includes(o.token)))errors.push('Gunakan token 3, 2, 1, dan 0 masing-masing sekali.');
  if(new Set(orders.map(o=>o.territory)).size!==orders.length)errors.push('Maksimal satu token per wilayah.');
  if(orders.some(o=>!TERRITORIES[o.territory]))errors.push('Wilayah tidak ada.');
  if(!errors.includes('Wilayah tidak ada.')&&!canPlace(state,faction,orders.map(o=>o.territory)))errors.push('Token di luar jangkauan.');
  return errors;
}
export function completePlan(state:GameState,faction:Faction,orders:Order[],seed=derivedSeed(state.seed,state.round,FACTIONS.indexOf(faction)+21)):Order[] {
  const rng=new RNG(seed), result:Order[]=[], fits=(id:number)=>canPlace(state,faction,[...result.map(o=>o.territory),id]);
  for(const o of orders){
    if(!TOKENS.includes(o.token)||!TERRITORIES[o.territory]||result.some(p=>p.token===o.token||p.territory===o.territory))continue;
    if(!fits(o.territory))continue;
    result.push({...o});
  }
  for(const token of TOKENS){
    if(result.some(o=>o.token===token))continue;
    const available=TERRITORIES.filter(t=>!result.some(o=>o.territory===t.id)&&fits(t.id));
    result.push({token,territory:rng.pick(available).id});
  }
  return result;
}
/** Where Indonesia may place its tokens: its own regions and their neighbours. */
export function indonesiaReach(state:GameState):Set<number> {
  const own=state.lands.filter(l=>l.owner==='indonesia').map(l=>l.id);
  return new Set([...own,...own.flatMap(id=>TERRITORIES[id].neighbors)]);
}
export function generateIndonesiaOrders(state:GameState,rng=new RNG(state.rng)):Order[] {
  const allowed=indonesiaReach(state);
  // With no foothold Indonesia cannot legally deploy. At fewer than four legal sites,
  // deploy only available tokens; never invent an illegal resurgence.
  const targets=rng.shuffle([...allowed]);
  return BALANCE_RULES.indonesiaTokens[state.president].slice(0,targets.length).map((token,i)=>({token,territory:targets[i]}));
}
export function defenseBonus(state:GameState,territory:number):number {
  const land=state.lands[territory];
  if(state.president==='populis'&&land.owner!=='indonesia'&&land.capturedRound===state.round-1&&land.capturedRound>0)return 0;
  if(land.owner==='indonesia'&&state.president==='koalisi-rapuh'&&state.round>=4)return 0;
  const home=land.owner===TERRITORIES[territory].initialOwner;
  return home&&land.owner==='aus'?2:home&&land.owner==='rusia'?0:1;
}
/** The owner with most regions in a sector, Indonesia included; null when shared. */
export function sectorLeader(state:GameState,sector:string):Owner|null {
  const counts=OWNERS.map(owner=>({owner,count:state.lands.filter(l=>l.owner===owner&&TERRITORIES[l.id].sector===sector).length}));
  const max=Math.max(...counts.map(c=>c.count)),leaders=counts.filter(c=>c.count===max);
  return max>0&&leaders.length===1?leaders[0].owner:null;
}
export function scoreGame(state:GameState):Score[] {
  const sectors=[...new Set(TERRITORIES.map(t=>t.sector))];
  const fund=resourceHolders(state).Dana;
  return FACTIONS.map(faction=>{
    const fundPoints=faction===fund?RESOURCE_RULES.fundPoints:0;
    const player=state.players.find(p=>p.id===faction)!;
    const territories=state.lands.filter(t=>t.owner===faction).length;
    const sectorPoints=2*sectors.filter(sector=>sectorLeader(state,sector)===faction).length;
    const lastNightPoints=state.lands.filter(t=>t.owner===faction&&t.capturedRound===6).length;
    return {faction,total:territories+sectorPoints+fundPoints+player.bluffPoints+player.pactPoints+lastNightPoints,territories,sectorPoints,fundPoints,bluffPoints:player.bluffPoints,pactPoints:player.pactPoints,lastNightPoints};
  });
}
export function strongestPlayer(state:GameState):Faction|null {
  const scores=scoreGame(state).sort((a,b)=>b.total-a.total||b.territories-a.territories);
  return scores[0].total===scores[1].total&&scores[0].territories===scores[1].territories?null:scores[0].faction;
}
export function finalWinners(state:GameState):Owner[] {
  if(indonesiaCount(state)>=INDONESIA_WIN_THRESHOLD)return ['indonesia'];
  const ranked=scoreGame(state).sort((a,b)=>b.total-a.total||b.territories-a.territories||b.bluffPoints-a.bluffPoints),best=ranked[0];
  return ranked.filter(s=>s.total===best.total&&s.territories===best.territories&&s.bluffPoints===best.bluffPoints).map(s=>s.faction);
}
/** Gertak stays where it is: moving it after seeing every token's back was a near-certain point. */
export function swapRussia(orders:Order[],first:number,second:number):Order[] {
  const result=orders.map(o=>({...o})),a=result.find(o=>o.territory===first),b=result.find(o=>o.territory===second);
  if(a&&b&&a.token!==0&&b.token!==0)[a.token,b.token]=[b.token,a.token];return result;
}
export function resolveDuelAccuracy(a:Faction,b:Faction,pressA:number,pressB:number,previousOwner:Owner,rng:RNG):Faction {
  const distanceA=Math.abs(pressA-0.5),distanceB=Math.abs(pressB-0.5);
  if(Math.abs(distanceA-distanceB)<1e-9)return previousOwner===a?a:previousOwner===b?b:rng.pick([a,b]);
  return distanceA<distanceB?a:b;
}

/** Resolve a single territory from the same immutable start-of-round state. */
export function resolveBattle(state:GameState,territory:number,orders:Partial<Record<Owner,number>>,rng:RNG,duel?:DuelResolver):Battle {
  const previousOwner=state.lands[territory].owner, totals:Partial<Record<Owner,number>>={};
  for(const owner of OWNERS){
    if(orders[owner]!==undefined||owner===previousOwner){
      const token=orders[owner]??0;
      totals[owner]=token+(owner===previousOwner?defenseBonus(state,territory):0)+(owner===state.favored&&token===3?1:0);
    }
  }
  // The extra point is a matchup against the leader, never a buff against a
  // third faction. It matters only if that leader is Indonesia's strongest rival.
  if(previousOwner==='indonesia'&&state.president==='bebas-aktif'&&state.strongest){
    const id=totals.indonesia??0, strong=totals[state.strongest];
    const otherMax=Math.max(-1,...FACTIONS.filter(f=>f!==state.strongest).map(f=>totals[f]??-1));
    if(strong!==undefined&&strong>=id&&otherMax<=id)totals.indonesia=id+1;
  }
  const max=Math.max(...Object.values(totals));
  const tied=OWNERS.filter(o=>totals[o]===max);
  const result:Battle={territory,previousOwner,winner:previousOwner,totals,orders:{...orders},tied,reason:'Seri: pemilik lama bertahan.'};
  if(tied.length===1){result.winner=tied[0];result.reason=result.winner===previousOwner?'Pertahanan tertinggi.':'Total tertinggi merebut wilayah.';}
  else if(previousOwner==='indonesia'&&tied.includes('indonesia')){
    if(tied.length===2&&tied.includes('china')){result.winner='china';result.reason=`Kemampuan ${FACTION_META.china.name} memenangkan seri melawan Indonesia.`;}
    else result.reason='Indonesia mempertahankan seri.';
  }else if(tied.length===2&&!tied.includes('indonesia')){
    const [a,b]=tied as Faction[];const winner=duel?duel(a,b,territory,previousOwner):rng.pick([a,b]);
    if(winner!==a&&winner!==b)throw new Error('Pemenang duel tidak sah.');
    result.winner=winner;result.duel={a,b,winner};result.reason='Duel dua pemain menentukan pemilik.';
  }
  return result;
}
function applyPacts(state:GameState,pacts:Pact[],messages:string[]):void {
  const seen=new Set<Faction>();
  for(const pact of pacts){
    if(pact.a===pact.b||seen.has(pact.a)||seen.has(pact.b)||!FACTIONS.includes(pact.a)||!FACTIONS.includes(pact.b))throw new Error('Pakta tidak sah: satu pasangan per pemain.');
    if(!['setia','khianat'].includes(pact.choiceA)||!['setia','khianat'].includes(pact.choiceB))throw new Error('Pilihan Pakta tidak sah.');
    seen.add(pact.a);seen.add(pact.b);
    const a=state.players.find(p=>p.id===pact.a)!,b=state.players.find(p=>p.id===pact.b)!;
    if(pact.choiceA==='setia'&&pact.choiceB==='setia'){a.pactPoints++;b.pactPoints++;}
    else if(pact.choiceA==='khianat'&&pact.choiceB==='khianat'){a.pactPoints--;b.pactPoints--;}
    else if(pact.choiceA==='khianat')a.pactPoints+=2;else b.pactPoints+=2;
    a.trust[pact.b]=Math.max(-6,Math.min(3,a.trust[pact.b]+(pact.choiceB==='khianat'?-2:1)));
    b.trust[pact.a]=Math.max(-6,Math.min(3,b.trust[pact.a]+(pact.choiceA==='khianat'?-2:1)));
    messages.push(`Pakta ${FACTION_META[pact.a].name} / ${FACTION_META[pact.b].name}: ${pact.choiceA} / ${pact.choiceB}.`);
  }
}
export function resolveRound(input:GameState,plans:Plans,pacts:Pact[]=[],duel?:DuelResolver):{state:GameState;result:RoundResult} {
  if(input.status==='finished')throw new Error('Permainan sudah selesai.');
  for(const faction of FACTIONS){const errors=validatePlan(input,faction,plans[faction]);if(errors.length)throw new Error(`${FACTION_META[faction].name}: ${errors.join(' ')}`);}
  const state=clone(input),rng=new RNG(state.rng),indonesia=generateIndonesiaOrders(input,rng),messages:string[]=[];
  const battles=TERRITORIES.map(t=>{
    const orders:Partial<Record<Owner,number>>={};
    for(const faction of FACTIONS){const order=plans[faction].find(o=>o.territory===t.id);if(order)orders[faction]=order.token;}
    const order=indonesia.find(o=>o.territory===t.id);if(order)orders.indonesia=order.token;
    return resolveBattle(input,t.id,orders,rng,duel);
  });
  // Gertak counts original token identity, including a favored 3, never Indonesia.
  for(const faction of FACTIONS){
    const bluff=plans[faction].find(o=>o.token===0)!;
    const points=FACTIONS.filter(f=>f!==faction&&plans[f].some(o=>o.territory===bluff.territory&&o.token===3)).length;
    state.players.find(p=>p.id===faction)!.bluffPoints+=points;
    if(points)messages.push(`${FACTION_META[faction].name} mendapat ${points} poin Gertak.`);
  }
  for(const battle of battles)if(battle.winner!==battle.previousOwner){state.lands[battle.territory].owner=battle.winner;state.lands[battle.territory].capturedRound=input.round;}
  if(input.president==='nasionalis'&&input.strongest&&BALANCE_RULES.nationalistRounds.includes(input.round)){
    const owned=state.lands.filter(l=>l.owner===input.strongest);
    if(owned.length>1){const land=rng.pick(owned);land.owner='indonesia';land.capturedRound=input.round;messages.push(`Nasionalis: Indonesia mengambil ${TERRITORIES[land.id].name} dari ${FACTION_META[input.strongest].name}.`);}
  }
  applyPacts(state,pacts,messages);
  const checkedPromises=new Set<string>();
  for(const promise of input.negotiations??[]){
    if(promise.round!==input.round||promise.kind!=='janji'||!promise.accepted||promise.from===promise.to)continue;
    const key=`${promise.from}/${promise.to}/${promise.territory}`;
    if(checkedPromises.has(key))continue;checkedPromises.add(key);
    const receiver=state.players.find(p=>p.id===promise.to);
    if(!receiver||!FACTIONS.includes(promise.from))continue;
    const broken=plans[promise.from].some(o=>o.territory===promise.territory&&o.token>0);
    receiver.trust[promise.from]=Math.max(-6,Math.min(3,receiver.trust[promise.from]+(broken?-2:1)));
    if(broken)messages.push(`${FACTION_META[promise.from].name} melanggar janji tidak menyerang ${TERRITORIES[promise.territory]?.name??promise.territory}; kepercayaan ${FACTION_META[promise.to].name} berkurang.`);
  }
  battles.sort((a,b)=>Object.keys(a.orders).length-Object.keys(b.orders).length||Math.max(...Object.values(a.totals))-Math.max(...Object.values(b.totals))||a.territory-b.territory);
  const result:RoundResult={round:input.round,battles,pacts:clone(pacts),messages,scores:scoreGame(state),indonesiaCount:indonesiaCount(state)};
  state.history.push(result);
  if(input.round===6){
    state.status='finished';
    state.winners=finalWinners(state);
  }else{state.round++;state.strongest=strongestPlayer(state);state.favored=state.president==='pragmatis'?rng.pick(FACTIONS):null;}
  state.rng=rng.state;
  return {state,result};
}
