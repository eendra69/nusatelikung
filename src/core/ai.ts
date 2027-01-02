import { FACTIONS } from './types';
import type { Faction, GameState, Observation, Order, Owner, Pact, Proposal, Token } from './types';
import { FACTION_META, TERRITORIES } from './data';
import { canPlace, completePlan, defenseBonus, intelReport, resourceCount, indonesiaCount, INDONESIA_WIN_THRESHOLD, legalTerritories, swapRussia, TOKENS } from './engine';
import { derivedSeed, RNG } from './rng';

/** How strongly the AI contests the labels; 0 ignores them. */
export const LABEL_WEIGHT = { value: 1 };

/** A deep public snapshot. There are no hidden plans/choices in GameState. */
export function observe(state:GameState,faction:Faction):Observation { return {faction,state:JSON.parse(JSON.stringify(state)) as GameState}; }

export function choosePlan(observation:Observation,seed=derivedSeed(observation.state.seed,observation.state.round,FACTIONS.indexOf(observation.faction)+1)):Order[] {
  const {state,faction}=observation,rng=new RNG(seed),chosen:Order[]=[];
  const own=state.lands.filter(l=>l.owner===faction).length;
  const reach=Object.fromEntries(FACTIONS.map(f=>[f,legalTerritories(state,f)])) as Record<Faction,number[]>;
  const idThreat=indonesiaCount(state)>=INDONESIA_WIN_THRESHOLD;
  const negotiations=(state.negotiations??[]).filter(n=>n.round===state.round);
  // A separate stream leaves existing no-negotiation replays unchanged. Promises
  // are soft incentives, so AI can lie without turning promises into a rule ban.
  const negotiationRng=new RNG(derivedSeed(seed,state.round,73));
  const safePromises=new Set(negotiations.filter(n=>n.kind==='janji'&&n.from===faction&&n.accepted&&negotiationRng.next()<0.78).map(n=>n.territory));
  const acceptedInvites=new Set(negotiations.filter(n=>n.kind==='ajak'&&n.to===faction&&n.accepted&&negotiationRng.next()<0.75).map(n=>n.territory));
  const threats=new Set(negotiations.filter(n=>n.kind==='ancam'&&n.to===faction).map(n=>n.territory));
  const opponentPressure=(territory:number)=>FACTIONS.filter(f=>f!==faction&&reach[f].includes(territory)).length;
  const sectorValue=(territory:number)=>{
    const sector=TERRITORIES[territory].sector;
    const counts=FACTIONS.map(f=>state.lands.filter(l=>l.owner===f&&TERRITORIES[l.id].sector===sector).length);
    return counts[FACTIONS.indexOf(faction)]>=Math.max(...counts)-1?0.45:0;
  };
  const intel=intelReport(state,faction);
  /** How much one territory decides who leads its label: winning it, keeping it, or taking it from the leader. */
  const labelValue=(territory:number)=>{
    const resource=TERRITORIES[territory].resource,owner=state.lands[territory].owner;
    const mine=resourceCount(state,faction,resource)+(owner===faction?0:1);
    const rivals=FACTIONS.filter(f=>f!==faction).map(f=>resourceCount(state,f,resource)-(f===owner?1:0)),best=Math.max(...rivals);
    return LABEL_WEIGHT.value*(mine>=2&&mine===best+1?0.4:mine>=2&&mine===best?0.2:mine<2&&best<2?0.1:0);
  };
  for(const token of TOKENS){
    const taken=chosen.map(o=>o.territory);
    const candidates=TERRITORIES.filter(t=>!taken.includes(t.id)&&canPlace(state,faction,[...taken,t.id]));
    const ratings=candidates.map(t=>{
      const land=state.lands[t.id],spotted=intel?.territory===t.id?intel.token:0,defense=defenseBonus(state,t.id)+(land.owner==='indonesia'?spotted:0),pressure=opponentPressure(t.id);
      const power=token+(token===3&&state.favored===faction?1:0);
      let value=0;
      if(token===0){
        // Bluff at accessible frontiers and past publicly revealed token-3 sites.
        value=pressure*0.3+(land.owner!=='indonesia'&&land.owner!==faction?0.15:0);
        const history=state.history.at(-1)?.battles.find(b=>b.territory===t.id);
        if(history&&FACTIONS.some(f=>f!==faction&&history.orders[f]===3))value+=0.25;
      }else if(land.owner===faction){
        const adjacentID=t.neighbors.some(n=>state.lands[n].owner==='indonesia');
        value=(adjacentID?0.5:0.1)+pressure*0.12+(own===1?0.2:0)-power*0.13;
        if(power===1)value+=0.4;
        value+=labelValue(t.id)*0.6;
        if(spotted)value+=power+defense>=spotted?0.7:-0.3;
      }else{
        const isID=land.owner==='indonesia';
        const chinaTie=faction==='china'&&isID;
        const baseCapture=power>defense?1:power===defense?(chinaTie?0.8:isID?0.05:0.5):0.01;
        value=baseCapture*(isID?(idThreat?2.05:1.5):1.55)+sectorValue(t.id)+baseCapture*labelValue(t.id);
        if(isID&&power>defense)value+=(power>=3?0.35:0.05);
        value-=pressure*(token===3?0.1:0.17);
        if(land.owner===state.strongest&&land.owner!==faction)value+=baseCapture*1.25;
        if(state.president==='bebas-aktif'&&state.strongest===faction&&isID)value-=0.35;
        if(state.round===6)value+=baseCapture*0.65;
        // Fragile enemies and a credible public grudge make retaliation plausible.
        if(!isID){const trust=state.players.find(p=>p.id===faction)!.trust[land.owner as Faction];value-=trust*0.045;}
      }
      if(token>0&&safePromises.has(t.id))value-=10;
      if(token>0&&acceptedInvites.has(t.id)&&land.owner==='indonesia')value+=1.3*power/3;
      if(token>0&&threats.has(t.id)&&land.owner===faction)value+=1.1;
      // Stochastic choice keeps AI readable, fallible, and factions from identical plans.
      return {territory:t.id,value:value+rng.next()*0.9};
    }).sort((a,b)=>b.value-a.value);
    chosen.push({territory:ratings[0].territory,token:token as Token});
  }
  return completePlan(state,faction,chosen,seed);
}

export function choosePacts(state:GameState,seed=derivedSeed(state.seed,state.round,91)):Pact[] {
  const rng=new RNG(seed),available=rng.shuffle(FACTIONS),pacts:Pact[]=[];
  while(available.length>=2){
    const a=available.pop()!,b=available.pop()!,pa=state.players.find(p=>p.id===a)!,pb=state.players.find(p=>p.id===b)!;
    const acceptA=0.72+pa.trust[b]*0.08,acceptB=0.72+pb.trust[a]*0.08;
    if(rng.next()<acceptA&&rng.next()<acceptB){
      const betray=(trust:number)=>rng.next()<(trust<0?0.58:0.24);
      pacts.push({a,b,choiceA:betray(pa.trust[b])?'khianat':'setia',choiceB:betray(pb.trust[a])?'khianat':'setia'});
    }
  }
  return pacts;
}

/** Russia sees token backs only; no opponent token values enter this interface. */
export function chooseRussiaSwap(observation:Observation,orders:Order[],backs:{faction:Owner;territory:number}[]):Order[] {
  if(observation.faction!=='rusia')return orders.map(o=>({...o}));
  const {state}=observation;
  const value=(plan:Order[])=>plan.reduce((sum,o)=>{
    const land=state.lands[o.territory],others=backs.filter(b=>b.territory===o.territory&&b.faction!=='rusia');
    if(o.token===0)return sum+others.filter(b=>b.faction!=='indonesia').length*0.3;
    const defense=defenseBonus(state,o.territory),power=o.token+(land.owner==='rusia'?defense:0);
    const rival=Math.max(land.owner!=='rusia'?defense:0,...others.map(b=>1.6+(land.owner===b.faction?defense:0)));
    const chance=Math.max(0,Math.min(1,0.5+(power-rival)*0.35));
    return sum+chance*(land.owner==='rusia'?0.7:land.owner==='indonesia'?1.7:1.4);
  },0);
  let best=orders.map(o=>({...o})),score=value(best);
  for(let a=0;a<orders.length;a++)for(let b=a+1;b<orders.length;b++){
    const candidate=swapRussia(orders,orders[a].territory,orders[b].territory),candidateScore=value(candidate);
    if(candidateScore>score+0.001){best=candidate;score=candidateScore;}
  }
  return best;
}

/** How likely an AI says yes to this player. Trust is public, so the screen may show it. */
export const acceptChance=(trust:number)=>Math.max(0.12,Math.min(0.9,0.66+trust*0.1));

export function aiReply(observation:Observation,from:Faction,kind:string,territory:number,seed=derivedSeed(observation.state.seed,observation.state.round,territory+FACTIONS.indexOf(from)*13+7)):{accepted:boolean;text:string} {
  const {faction,state}=observation,rng=new RNG(seed),trust=state.players.find(p=>p.id===faction)!.trust[from];
  const accepted=rng.next()<acceptChance(trust);
  const place=TERRITORIES[territory]?.short??'wilayah itu';
  if(trust<0&& !accepted)return {accepted,text:`${FACTION_META[faction].name}: Kami belum lupa pengkhianatan kalian. Tidak, terima kasih.`};
  if(kind==='pakta')return {accepted,text:`${FACTION_META[faction].name}: ${accepted?'Oke, kita berpakta. Semoga kamu setia.':'Nanti dulu. Kami belum yakin.'}`};
  if(kind==='ancam')return {accepted,text:`${FACTION_META[faction].name}: ${accepted?`Oke, kami dengar. ${place} akan kami jaga.`:`Coba saja rebut ${place} kalau berani.`}`};
  if(kind==='ajak')return {accepted,text:`${FACTION_META[faction].name}: ${accepted?`Boleh juga. Kami lirik ${place}, tapi tidak janji.`:'Kami punya rencana sendiri.'}`};
  return {accepted,text:`${FACTION_META[faction].name}: ${accepted?state.lands[territory]?.owner===faction?'Sepakat. Kami pegang kata-katamu.':`Sepakat. Kami juga janji tidak menyerang ${place}.`:'Ah, janji doang. Kami tidak percaya.'}`};
}

/**
 * One unsolicited approach from an AI to another player, built from public state only.
 * janji: "territory" belongs to the AI, "offered" to the receiver (mutual non-aggression).
 */
export function aiProposal(observation:Observation,to:Faction,pactAvailable:boolean,seed=derivedSeed(observation.state.seed,observation.state.round,FACTIONS.indexOf(observation.faction)*17+FACTIONS.indexOf(to)+301)):Proposal|null {
  const {faction:from,state}=observation;
  if(from===to)return null;
  const rng=new RNG(seed),trust=state.players.find(p=>p.id===from)!.trust[to];
  const mine=new Set(legalTerritories(state,from)),theirs=new Set(legalTerritories(state,to));
  const exposed=state.lands.filter(l=>l.owner===from&&theirs.has(l.id)).map(l=>l.id);
  const targets=state.lands.filter(l=>l.owner===to&&mine.has(l.id)).map(l=>l.id);
  const shared=state.lands.filter(l=>l.owner==='indonesia'&&mine.has(l.id)&&theirs.has(l.id)).map(l=>l.id);
  const options:{weight:number;make:()=>Proposal}[]=[];
  if(pactAvailable&&trust>-2)options.push({weight:3+trust*0.5,make:()=>({from,to,kind:'pakta',territory:0})});
  if(exposed.length&&targets.length&&trust>-3)options.push({weight:2.5,make:()=>({from,to,kind:'janji',territory:rng.pick(exposed),offered:rng.pick(targets)})});
  if(shared.length)options.push({weight:2.5,make:()=>({from,to,kind:'ajak',territory:rng.pick(shared)})});
  if(exposed.length)options.push({weight:trust<0?3:1.2,make:()=>({from,to,kind:'ancam',territory:rng.pick(exposed)})});
  const total=options.reduce((sum,o)=>sum+o.weight,0);
  if(!options.length)return null;
  let roll=rng.next()*total;
  for(const option of options){roll-=option.weight;if(roll<0)return option.make();}
  return options[options.length-1].make();
}
