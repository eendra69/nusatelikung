import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { performance } from 'node:perf_hooks';
import { choosePacts,choosePlan,chooseRussiaSwap,observe } from '../src/core/ai';
import { FACTION_META, PRESIDENTS, TERRITORIES } from '../src/core/data';
import { createGame,generateIndonesiaOrders,resolveRound,resourceHolders,RESOURCES } from '../src/core/engine';
import { FACTIONS } from '../src/core/types';
import type { Plans } from '../src/core/types';
const n=Math.max(1,Number(process.argv.find(a=>a.startsWith('--games='))?.split('=')[1]??1000));
const seedStart=Number(process.argv.find(a=>a.startsWith('--seed='))?.split('=')[1]??100000);
const output=process.argv.find(a=>a.startsWith('--out='))?.slice(6)??'artifacts/aksi-dan-negosiasi/simulation-results.json';
const held:Record<string,Record<string,number>>=Object.fromEntries(RESOURCES.map(r=>[r,{as:0,china:0,rusia:0,aus:0,none:0}]));
const start=performance.now();
const rows=PRESIDENTS.map(president=>{
  let indonesia=0,shared=0;const wins={as:0,china:0,rusia:0,aus:0};
  for(let i=0;i<n;i++){
    let state=createGame(seedStart+i,president);
    for(let round=0;round<6;round++){
      const plans=Object.fromEntries(FACTIONS.map(f=>[f,choosePlan(observe(state,f))])) as Plans;
      const backs=FACTIONS.flatMap(f=>plans[f].map(o=>({faction:f as import('../src/core/types').Owner,territory:o.territory})));
      backs.push(...generateIndonesiaOrders(state).map(o=>({faction:'indonesia' as const,territory:o.territory})));
      plans.rusia=chooseRussiaSwap(observe(state,'rusia'),plans.rusia,backs);
      state=resolveRound(state,plans,choosePacts(state)).state;
      const holders=resourceHolders(state);for(const r of RESOURCES)held[r][holders[r]??'none']++;
    }
    if(state.winners.includes('indonesia'))indonesia++;
    else {if(state.winners.length>1)shared++;for(const f of FACTIONS)if(state.winners.includes(f))wins[f]+=1/state.winners.length;}
  }
  const humanGames=n-indonesia;
  return {president,games:n,indonesiaWins:indonesia,indonesiaPercent:100*indonesia/n,sharedPlayerWins:shared,factionWins:wins,factionPercent:Object.fromEntries(FACTIONS.map(f=>[f,humanGames?100*wins[f]/humanGames:0]))};
});
const totalGames=n*PRESIDENTS.length,totalIndonesia=rows.reduce((a,r)=>a+r.indonesiaWins,0),humanGames=totalGames-totalIndonesia;
const factionWins=Object.fromEntries(FACTIONS.map(f=>[f,rows.reduce((a,r)=>a+r.factionWins[f],0)])) as Record<string,number>;
const factionPercent=Object.fromEntries(FACTIONS.map(f=>[f,humanGames?100*factionWins[f]/humanGames:0]));
const report={version:2,scenario:'nusantara-18',territoryCount:TERRITORIES.length,factionNames:Object.fromEntries(FACTIONS.map(f=>[f,FACTION_META[f].name])),gamesPerPresident:n,totalGames,totalIndonesia,indonesiaPercent:100*totalIndonesia/totalGames,factionPercent,labelHeldPercent:Object.fromEntries(RESOURCES.map(r=>[r,Object.fromEntries(Object.entries(held[r]).map(([k,v])=>[k,100*v/(totalGames*6)]))])),elapsedSeconds:(performance.now()-start)/1000,rows,method:'AI public-state only; plans/duels/pacts all seeded. No non-pact negotiation messages generated. Shared winners split one win equally. Seeds '+seedStart+'..'+(seedStart+n-1),ruleChanges:["Batas kemenangan Indonesia 5 wilayah (sebelumnya 4).","Koalisi Rapuh: token Indonesia 3,3,3,2,2 (sebelumnya 3,3,3,2).","Logistik, Intel, dan Dana memberi keunggulan kepada pemain terbanyak tunggal dengan minimal dua wilayah."],inheritedRules:['Nasionalis: captures only on rounds 3 and 6.','Pragmatis: Indonesia tokens 3,3,2,2.','Indonesia wins if holding at least five territories at the end of round 6.'],revision:'18 territories, three sectors, renamed factions, resource labels give their single leader an edge, ports are labels only. Threshold and one president preset retuned for the 18-territory map.'};
mkdirSync(dirname(output),{recursive:true});
writeFileSync(output,JSON.stringify(report,null,2));
console.table(rows.map(r=>({president:r.president,Indonesia:r.indonesiaPercent.toFixed(1)+'%',...Object.fromEntries(Object.entries(r.factionPercent).map(([f,p])=>[FACTION_META[f as import('../src/core/types').Faction].name,p.toFixed(1)+'%']))})));
console.log(JSON.stringify({totalGames,indonesiaPercent:report.indonesiaPercent,factionPercent,labelHeldPercent:report.labelHeldPercent,elapsedSeconds:report.elapsedSeconds},null,2));
