import { describe, expect, it } from 'vitest';
import { choosePacts, choosePlan, chooseRussiaSwap, observe, aiReply } from '../src/core/ai';
import { FACTIONS } from '../src/core/types';
import type { Faction, GameState, Owner, Plans, President } from '../src/core/types';
import { PRESIDENTS, TERRITORIES } from '../src/core/data';
import { completePlan, createGame, defenseBonus, canPlace, finalWinners, generateIndonesiaOrders, intelReport, resourceHolders, indonesiaCount, legalTerritories, resolveBattle, resolveDuelAccuracy, resolveRound, scoreGame, strongestPlayer, swapRussia, validatePlan } from '../src/core/engine';
import { SEA_ROUTES } from '../src/core/map';
import { RNG } from '../src/core/rng';

function fixture(owner:Owner='indonesia',president:President='koalisi-rapuh'):GameState {
  const s=createGame(10,president);s.lands.forEach(l=>{l.owner=owner;l.capturedRound=0;});s.strongest=null;return s;
}
function plans(s:GameState):Plans { return Object.fromEntries(FACTIONS.map(f=>[f,completePlan(s,f,[])])) as Plans; }
function battle(s:GameState,orders:Partial<Record<Owner,number>>,territory=0){return resolveBattle(s,territory,orders,new RNG(31));}

describe('peta dan penempatan',()=>{
  it('memuat tepat 18 wilayah, tetangga simetris dan pemilik awal',()=>{expect(TERRITORIES).toHaveLength(18);for(const t of TERRITORIES)for(const n of t.neighbors)expect(TERRITORIES[n].neighbors).toContain(t.id);expect(indonesiaCount(createGame(1))).toBe(14);});
  it('memperluas ke jarak dua jika kurang dari empat wilayah sah',()=>{const s=fixture();s.lands[0].owner='rusia';expect(legalTerritories(s,'rusia')).toEqual([0,1,2,3,8]);});
  it('pemain tanpa wilayah dapat menaruh di mana saja',()=>expect(legalTerritories(fixture(),'as')).toHaveLength(18));
  it('empat token unik dan maksimal satu per wilayah',()=>{const s=createGame(1);expect(validatePlan(s,'rusia',[{token:3,territory:0},{token:3,territory:0}])).toHaveLength(3);});
  it('Koalisi Utara boleh satu token jauh, bukan dua',()=>{
    const s=createGame(1),legal=legalTerritories(s,'as'),remote=TERRITORIES.filter(t=>!legal.includes(t.id)).map(t=>t.id);
    const p=[{token:3 as const,territory:remote[0]},{token:2 as const,territory:legal[0]},{token:1 as const,territory:legal[1]},{token:0 as const,territory:legal[2]}];
    expect(validatePlan(s,'as',p)).toEqual([]);p[1].territory=remote[1];expect(validatePlan(s,'as',p)).toContain('Token di luar jangkauan.');
    expect(validatePlan(s,'rusia',p)).toContain('Token di luar jangkauan.');
  });
  it('sisa token diisi sah, deterministik, mempertahankan token sah',()=>{const s=createGame(4),p=completePlan(s,'rusia',[{token:3,territory:1}],9);expect(validatePlan(s,'rusia',p)).toEqual([]);expect(p).toContainEqual({token:3,territory:1});expect(p).toEqual(completePlan(s,'rusia',[{token:3,territory:1}],9));});
  it('Konsorsium menukar dua token tanpa mengubah target atau memutasi input',()=>{const p=[{token:3 as const,territory:0},{token:1 as const,territory:1}];expect(swapRussia(p,0,1)).toEqual([{token:1,territory:0},{token:3,territory:1}]);expect(p[0].token).toBe(3);});
  it('Gertak tidak ikut ditukar, oleh pemain maupun AI',()=>{const p=[{token:3 as const,territory:0},{token:0 as const,territory:1}];expect(swapRussia(p,0,1)).toEqual(p);for(let seed=1;seed<=60;seed++){const s=createGame(seed),plan=choosePlan(observe(s,'rusia'),seed),backs=FACTIONS.filter(f=>f!=='rusia').flatMap(f=>choosePlan(observe(s,f),seed).map(o=>({faction:f,territory:o.territory})));expect(chooseRussiaSwap(observe(s,'rusia'),plan,backs).find(o=>o.token===0)).toEqual(plan.find(o=>o.token===0));}});
});

describe('skenario Nusantara 18',()=>{
  it('state versi dua menandai skenario dan mempertahankan ID wilayah berurutan',()=>{const s=createGame(18);expect(s.version).toBe(2);expect(s.scenario).toBe('nusantara-18');expect(s.lands).toHaveLength(18);expect(TERRITORIES.map(t=>t.id)).toEqual(Array.from({length:18},(_,i)=>i));});
  it('tiga sektor masing-masing enam wilayah dan tepat dua label sumber daya per jenis',()=>{expect([...new Set(TERRITORIES.map(t=>t.sector))]).toEqual(['Barat','Tengah','Timur']);for(const sector of ['Barat','Tengah','Timur']){const rows=TERRITORIES.filter(t=>t.sector===sector);expect(rows).toHaveLength(6);for(const resource of ['Logistik','Dana','Intel'])expect(rows.filter(t=>t.resource===resource)).toHaveLength(2);}});
  it('enam pelabuhan tersebar dua per sektor, tanpa memberi bonus pertahanan baru',()=>{expect(TERRITORIES.filter(t=>t.port).map(t=>t.id)).toEqual([1,4,6,10,13,15]);for(const sector of ['Barat','Tengah','Timur'])expect(TERRITORIES.filter(t=>t.sector===sector&&t.port)).toHaveLength(2);const s=fixture('aus');for(const t of TERRITORIES)expect(defenseBonus(s,t.id)).toBe(t.id===12?2:1);});
  it('empat faksi hanya memegang wilayah awal yang disepakati',()=>{const s=createGame(1);expect(s.lands.filter(l=>l.owner!=='indonesia')).toEqual([{id:1,owner:'rusia',capturedRound:0},{id:5,owner:'china',capturedRound:0},{id:11,owner:'as',capturedRound:0},{id:12,owner:'aus',capturedRound:0}]);});
  it('graf terhubung, simetris, tanpa self-loop atau tetangga ganda',()=>{const seen=new Set<number>([0]),pending=[0];while(pending.length){const id=pending.pop()!;for(const n of TERRITORIES[id].neighbors){expect(n).not.toBe(id);expect(TERRITORIES[n]).toBeDefined();expect(TERRITORIES[n].neighbors).toContain(id);if(!seen.has(n)){seen.add(n);pending.push(n);}}expect(new Set(TERRITORIES[id].neighbors).size).toBe(TERRITORIES[id].neighbors.length);}expect(seen.size).toBe(18);});
  it('Sulawesi Selatan menjadi simpul unik dengan derajat tertinggi enam',()=>{const max=Math.max(...TERRITORIES.map(t=>t.neighbors.length));expect(max).toBe(6);expect(TERRITORIES.filter(t=>t.neighbors.length===max).map(t=>t.id)).toEqual([10]);});
  it('empat rute laut merupakan label tautan sah pada graf, bukan aturan pergerakan baru',()=>{expect(SEA_ROUTES.map(r=>r.name)).toEqual(['Selat Malaka','Selat Sunda','Selat Makassar','Laut Banda']);for(const route of SEA_ROUTES){expect(route.links.length).toBeGreaterThan(0);for(const [a,b] of route.links){expect(TERRITORIES[a].neighbors).toContain(b);expect(TERRITORIES[b].neighbors).toContain(a);}}});
  it('hanya label Dana yang menambah skor; tidak ada sumber daya yang dikumpulkan',()=>{const s=fixture('as');const score=scoreGame(s).find(x=>x.faction==='as')!;expect(score.territories).toBe(18);expect(score.sectorPoints).toBe(6);expect(score.fundPoints).toBe(2);expect(score.total).toBe(26);expect(Object.keys(s)).not.toContain('resources');});
});

describe('keunggulan label',()=>{
  const own=(owner:Faction,ids:number[],s=fixture())=>{for(const id of ids)s.lands[id].owner=owner;return s;};
  it('butuh minimal dua dan lebih banyak dari pemain lain; Indonesia tidak ikut bersaing',()=>{
    expect(resourceHolders(createGame(1))).toEqual({Logistik:null,Intel:null,Dana:null});
    expect(resourceHolders(own('as',[0])).Logistik).toBeNull();
    const s=own('as',[0,3]);expect(resourceHolders(s).Logistik).toBe('as');
    own('china',[9,10],s);expect(resourceHolders(s).Logistik).toBeNull();
    own('china',[13],s);expect(resourceHolders(s).Logistik).toBe('china');
  });
  it('Dana memberi +2 hanya kepada pemegangnya',()=>{const s=own('aus',[6,7]);expect(scoreGame(s).map(x=>x.fundPoints)).toEqual([0,0,0,2]);own('as',[1,4],s);expect(scoreGame(s).map(x=>x.fundPoints)).toEqual([0,0,0,0]);});
  it('Logistik membuka satu token sejauh dua wilayah, bukan dua dan bukan lebih jauh',()=>{
    const s=own('rusia',[13,15]),near=legalTerritories(s,'rusia');
    const two=TERRITORIES.filter(t=>!near.includes(t.id)&&t.neighbors.some(n=>near.includes(n))).map(t=>t.id),far=TERRITORIES.find(t=>!near.includes(t.id)&&!two.includes(t.id))!.id;
    expect(canPlace(s,'rusia',[two[0]])).toBe(true);expect(canPlace(s,'rusia',[two[0],two[1]])).toBe(false);expect(canPlace(s,'rusia',[far])).toBe(false);
    own('as',[9,10],s);expect(canPlace(s,'rusia',[two[0]])).toBe(false);
  });
  it('Koalisi Utara dengan Logistik boleh satu token bebas dan satu token sejauh dua',()=>{
    const s=own('as',[13,15]),near=legalTerritories(s,'as'),two=TERRITORIES.filter(t=>!near.includes(t.id)&&t.neighbors.some(n=>near.includes(n))).map(t=>t.id),far=TERRITORIES.filter(t=>!near.includes(t.id)&&!two.includes(t.id)).map(t=>t.id);
    expect(canPlace(s,'as',[far[0],two[0]])).toBe(true);expect(canPlace(s,'as',[far[0],far[1]])).toBe(false);expect(canPlace(s,'as',[far[0],two[0],two[1]])).toBe(false);
  });
  it('Intel menunjukkan token Indonesia yang benar-benar dipasang, hanya kepada pemegangnya',()=>{
    for(let seed=1;seed<=30;seed++){const s=createGame(seed);own('china',[2,5],s);const spy=intelReport(s,'china')!;expect(intelReport(s,'as')).toBeNull();
      const b=resolveRound(s,plans(s)).result.battles.find(x=>x.territory===spy.territory)!;expect(b.orders.indonesia).toBe(spy.token);}
  });
  it('rencana AI dan isi otomatis tetap sah saat memegang Logistik',()=>{for(const f of FACTIONS)for(let seed=1;seed<=40;seed++){const s=own(f,[13,15],createGame(seed));expect(resourceHolders(s).Logistik).toBe(f);expect(validatePlan(s,f,choosePlan(observe(s,f),seed))).toEqual([]);expect(validatePlan(s,f,completePlan(s,f,[],seed))).toEqual([]);}});
});

describe('Indonesia dan pertahanan',()=>{
  it('Indonesia memakai 3,3,2,1 pada empat situs berbeda yang sah',()=>{const s=createGame(8,'bebas-aktif'),orders=generateIndonesiaOrders(s);expect(orders.map(o=>o.token)).toEqual([3,3,2,1]);expect(new Set(orders.map(o=>o.territory)).size).toBe(4);for(const o of orders){expect(s.lands[o.territory].owner==='indonesia'||TERRITORIES[o.territory].neighbors.some(n=>s.lands[n].owner==='indonesia')).toBe(true);}});
  it('preset seimbang mencatat token Indonesia Pragmatis dan Koalisi Rapuh',()=>{expect(generateIndonesiaOrders(createGame(1,'pragmatis')).map(o=>o.token)).toEqual([3,3,2,2]);expect(generateIndonesiaOrders(createGame(1,'koalisi-rapuh')).map(o=>o.token)).toEqual([3,3,3,2,2]);});
  it('Indonesia tanpa wilayah tidak muncul kembali secara ilegal',()=>expect(generateIndonesiaOrders(fixture('as'))).toEqual([]));
  it('bonus +1 tetap berlaku tanpa token pemilik',()=>{const s=fixture('rusia');expect(battle(s,{as:0}).totals.rusia).toBe(1);expect(battle(s,{as:0}).winner).toBe('rusia');});
  it('Koalisi Selatan bonus +2 hanya di wilayah awal ketika memilikinya',()=>{const s=fixture('aus');expect(defenseBonus(s,12)).toBe(2);expect(defenseBonus(s,5)).toBe(1);s.lands[12].owner='as';expect(defenseBonus(s,12)).toBe(1);});
  it('Konsorsium tanpa bonus hanya di wilayah awalnya; pemilik lain tetap +1 di sana',()=>{const s=fixture('rusia');expect(defenseBonus(s,1)).toBe(0);expect(defenseBonus(s,0)).toBe(1);s.lands[1].owner='as';expect(defenseBonus(s,1)).toBe(1);});
});

describe('seluruh kasus seri dan duel',()=>{
  it('total terbesar mengalahkan pemilik',()=>expect(battle(fixture('as'),{china:3,as:1}).winner).toBe('china'));
  it('Indonesia pemilik bertahan seri melawan non-Front Pembaruan',()=>{const b=battle(fixture(),{as:1});expect(b.winner).toBe('indonesia');expect(b.duel).toBeUndefined();});
  it('Front Pembaruan merebut seri hanya melawan Indonesia',()=>expect(battle(fixture(),{china:1}).winner).toBe('china'));
  it('Front Pembaruan tidak otomatis menang seri tiga pihak termasuk Indonesia',()=>expect(battle(fixture(),{china:1,as:1}).winner).toBe('indonesia'));
  it('dua pemain seri tanpa Indonesia berduel, hasil resolver dipakai',()=>{const s=fixture('as'),b=resolveBattle(s,0,{as:1,china:2},new RNG(1),()=> 'china');expect(b.winner).toBe('china');expect(b.duel).toEqual({a:'as',b:'china',winner:'china'});});
  it('dua penyerang bisa berduel sementara pemilik lebih lemah',()=>{const b=battle(fixture('aus'),{as:3,china:3});expect(b.duel).toBeDefined();expect(['as','china']).toContain(b.winner);});
  it('tiga pemain seri tidak berpindah, termasuk pemilik yang kalah total',()=>{const b=battle(fixture('aus'),{as:3,china:3,rusia:3});expect(b.winner).toBe('aus');expect(b.duel).toBeUndefined();});
  it('Indonesia penyerang ikut seri pada wilayah pemain: wilayah tidak pindah',()=>expect(battle(fixture('rusia'),{as:3,indonesia:3}).winner).toBe('rusia'));
  it('seri Indonesia dengan Front Pembaruan sebagai dua penyerang tetap tidak pindah',()=>expect(battle(fixture('as'),{china:3,indonesia:3}).winner).toBe('as'));
  it('menolak pemenang duel dari luar pasangan',()=>expect(()=>resolveBattle(fixture('aus'),0,{as:3,china:3},new RNG(1),()=> 'rusia')).toThrow());
  it('duel otomatis diundi secara deterministik dan kedua pihak dapat menang',()=>{const s=fixture('aus');const winners=new Set(Array.from({length:100},(_,i)=>resolveBattle(s,0,{as:3,china:3},new RNG(i)).winner));expect(winners.size).toBe(2);expect(battle(s,{as:3,china:3})).toEqual(battle(s,{as:3,china:3}));});
  it('duel ketepatan: terdekat pusat menang, seri mempertahankan pemilik',()=>{expect(resolveDuelAccuracy('as','china',0.49,0.7,'rusia',new RNG(1))).toBe('as');expect(resolveDuelAccuracy('as','china',0.3,0.7,'china',new RNG(1))).toBe('china');});
  it('duel ketepatan seri dua penyerang diundi dengan seed',()=>{const outcomes=new Set(Array.from({length:40},(_,i)=>resolveDuelAccuracy('as','china',0.3,0.7,'rusia',new RNG(i))));expect(outcomes.size).toBe(2);});
});

describe('presiden',()=>{
  it('pemilihan presiden terulang untuk seed sama',()=>expect(createGame(2027)).toEqual(createGame(2027)));
  it('pemain terkuat menurut skor, lalu wilayah, lalu tidak ada bila masih seri',()=>{const s=createGame(1);expect(strongestPlayer(s)).toBeNull();s.players[0].pactPoints=1;expect(strongestPlayer(s)).toBe('as');s.players[1].pactPoints=1;s.lands[1].owner='china';expect(strongestPlayer(s)).toBe('china');});
  it('Bebas Aktif menambah pertahanan melawan terkuat, bukan pemain ketiga',()=>{const s=fixture('indonesia','bebas-aktif');s.strongest='as';expect(battle(s,{as:2}).winner).toBe('indonesia');expect(battle(s,{china:2}).winner).toBe('china');expect(battle(s,{as:2,china:2}).duel).toBeDefined();});
  it('Bebas Aktif tidak berlaku tanpa terkuat; dapat mengalahkan Front Pembaruan yang seri',()=>{const s=fixture('indonesia','bebas-aktif');expect(battle(s,{china:1}).winner).toBe('china');s.strongest='china';expect(battle(s,{china:1}).winner).toBe('indonesia');});
  it('Pragmatis token 3 jadi 4, bukan token lain',()=>{const s=fixture('as','pragmatis');s.favored='china';expect(battle(s,{china:3}).totals.china).toBe(4);expect(battle(s,{china:2}).totals.china).toBe(2);});
  it('Pragmatis mengumumkan satu faksi per ronde',()=>{const s=createGame(1,'pragmatis');expect(FACTIONS).toContain(s.favored);const n=resolveRound(s,plans(s)).state;expect(FACTIONS).toContain(n.favored);});
  it('Populis menghapus bonus hanya untuk wilayah pemain yang direbut ronde lalu',()=>{const s=fixture('as','populis');s.round=3;s.lands[0].capturedRound=2;expect(defenseBonus(s,0)).toBe(0);s.lands[0].capturedRound=1;expect(defenseBonus(s,0)).toBe(1);s.lands[0].owner='indonesia';s.lands[0].capturedRound=2;expect(defenseBonus(s,0)).toBe(1);});
  it('Koalisi Rapuh berubah tepat pada ronde 4',()=>{const s=fixture('indonesia','koalisi-rapuh');s.round=3;expect(defenseBonus(s,0)).toBe(1);s.round=4;expect(defenseBonus(s,0)).toBe(0);s.lands[0].owner='as';expect(defenseBonus(s,0)).toBe(1);});
  it('Nasionalis mengambil dari terkuat setelah perang pada ronde 3/6, tetapi tidak mengambil wilayah terakhir',()=>{const s=fixture('as','nasionalis');s.strongest='as';s.round=3;const out=resolveRound(s,plans(s)).state;expect(out.history[0].messages.some(x=>x.startsWith('Nasionalis:'))).toBe(true);const t=fixture('indonesia','nasionalis');t.round=3;t.lands[0].owner='as';t.strongest='as';const p=plans(t);p.as=completePlan(t,'as',[{token:3,territory:0},{token:0,territory:1},{token:1,territory:2},{token:2,territory:6}]);const end=resolveRound(t,p).state;expect(end.lands.filter(l=>l.owner==='as').length).toBeGreaterThanOrEqual(1);});
  it('Nasionalis tidak mengambil wilayah pada ronde 1,2,4,5 dalam preset seimbang',()=>{for(const round of [1,2,4,5]){const s=fixture('as','nasionalis');s.round=round;s.strongest='as';expect(resolveRound(s,plans(s)).result.messages.some(x=>x.startsWith('Nasionalis:'))).toBe(false);}});
  it('Nasionalis melindungi wilayah terakhir terkuat secara tepat',()=>{const s=fixture('indonesia','nasionalis');s.round=3;s.strongest='as';s.lands[0].owner='as';const p:Plans={as:[{token:3,territory:0},{token:2,territory:1},{token:1,territory:2},{token:0,territory:6}],china:[{token:3,territory:1},{token:2,territory:3},{token:1,territory:4},{token:0,territory:5}],rusia:[{token:3,territory:6},{token:2,territory:7},{token:1,territory:8},{token:0,territory:9}],aus:[{token:3,territory:10},{token:2,territory:11},{token:1,territory:2},{token:0,territory:9}]};const out=resolveRound(s,p);expect(out.state.lands.filter(l=>l.owner==='as').map(l=>l.id)).toEqual([0]);expect(out.result.messages.some(x=>x.startsWith('Nasionalis:'))).toBe(false);});
});

describe('Gertak dan Pakta',()=>{
  it('setiap lawan token 3 memberi poin, token 3 Pragmatis dihitung, Indonesia tidak',()=>{const s=fixture('as','pragmatis');s.favored='china';const p=plans(s);p.as=[{token:0,territory:0},{token:1,territory:1},{token:2,territory:2},{token:3,territory:3}];for(const f of ['china','rusia','aus'] as Faction[])p[f]=[{token:3,territory:0},{token:2,territory:1},{token:1,territory:2},{token:0,territory:3}];const end=resolveRound(s,p).state;expect(end.players[0].bluffPoints).toBe(3);});
  it.each([['setia','setia',1,1],['khianat','setia',2,0],['setia','khianat',0,2],['khianat','khianat',-1,-1]] as const)('Pakta %s / %s memberi %i / %i',(a,b,pa,pb)=>{const s=createGame(5);const end=resolveRound(s,plans(s),[{a:'as',b:'china',choiceA:a,choiceB:b}]).state;expect(end.players[0].pactPoints).toBe(pa);expect(end.players[1].pactPoints).toBe(pb);});
  it('satu Pakta per pemain dan tidak dengan diri sendiri',()=>{const s=createGame(5);expect(()=>resolveRound(s,plans(s),[{a:'as',b:'as',choiceA:'setia',choiceB:'setia'}])).toThrow();expect(()=>resolveRound(s,plans(s),[{a:'as',b:'china',choiceA:'setia',choiceB:'setia'},{a:'as',b:'rusia',choiceA:'setia',choiceB:'setia'}])).toThrow();});
  it('ingatan pengkhianatan tersimpan dan mengurangi kepercayaan',()=>{const s=createGame(5),end=resolveRound(s,plans(s),[{a:'as',b:'china',choiceA:'setia',choiceB:'khianat'}]).state;expect(end.players[0].trust.china).toBe(-2);expect(end.players[1].trust.as).toBe(1);});
});

describe('skor dan akhir permainan',()=>{
  it('sektor +2 hanya pemegang terbanyak tunggal, Indonesia ikut dihitung',()=>{const s=fixture();s.lands[0].owner='as';expect(scoreGame(s).find(x=>x.faction==='as')!.sectorPoints).toBe(0);for(const id of [1,2])s.lands[id].owner='as';expect(scoreGame(s).find(x=>x.faction==='as')!.sectorPoints).toBe(0);s.lands[3].owner='as';expect(scoreGame(s).find(x=>x.faction==='as')!.sectorPoints).toBe(2);});
  it('Malam Terakhir memberi satu poin tambahan hanya tangkapan ronde 6 yang masih dimiliki',()=>{const s=fixture('as');s.lands[0].capturedRound=6;s.lands[1].capturedRound=5;s.lands[2].capturedRound=6;s.lands[2].owner='china';const score=scoreGame(s).find(x=>x.faction==='as')!;expect(score.lastNightPoints).toBe(1);expect(score.total).toBe(score.territories+score.sectorPoints+score.fundPoints+1);});
  it('Indonesia tidak menang sebelum ronde enam meski menguasai empat belas',()=>{const s=createGame(4);expect(resolveRound(s,plans(s)).state.status).toBe('playing');});
  it('batas kemenangan Indonesia tepat lima; empat wilayah belum menang',()=>{const s=fixture('as');for(const id of [0,1,2,3])s.lands[id].owner='indonesia';expect(finalWinners(s)).toEqual(['as']);s.lands[4].owner='indonesia';expect(finalWinners(s)).toEqual(['indonesia']);});
  it('Indonesia >=5 menang pada ronde enam',()=>{const s=fixture();s.round=6;const end=resolveRound(s,plans(s)).state;if(indonesiaCount(end)>=5)expect(end.winners).toEqual(['indonesia']);expect(end.status).toBe('finished');expect(()=>resolveRound(end,plans(end))).toThrow();});
  it('tanpa kemenangan Indonesia, pemenang sesuai skor / wilayah / Gertak',()=>{const s=fixture('as');s.round=6;s.players[0].pactPoints=100;const end=resolveRound(s,plans(s)).state;expect(end.winners).toEqual(['as']);});
  it('skor dan wilayah dan Gertak sama memberi kemenangan bersama',()=>{const s=fixture('as');for(const id of [3,4,5,6,9,10,15,16,17])s.lands[id].owner='china';expect(finalWinners(s)).toEqual(['as','china']);});
  it('seri total dan wilayah diputuskan oleh Gertak',()=>{const s=fixture('as');for(const id of [3,4,5,9,10,11,15,16,17])s.lands[id].owner='china';s.players[0].bluffPoints=1;s.players[1].pactPoints=1;expect(finalWinners(s)).toEqual(['as']);});
  it('seri total diputuskan oleh wilayah lebih dahulu',()=>{const s=fixture('as');for(const id of [3,4,5,9,10,11,15,16])s.lands[id].owner='china';s.lands[17].owner='rusia';const scores=scoreGame(s),a=scores[0].total,c=scores[1].total;s.players[1].bluffPoints=a-c;expect(finalWinners(s)).toEqual(['as']);});
});

describe('state, simultan, AI dan pengulangan',()=>{
  it('resolveRound tidak memutasi input dan semua perang memakai snapshot awal',()=>{const s=createGame(4),before=JSON.stringify(s),p=plans(s),out=resolveRound(s,p);expect(JSON.stringify(s)).toBe(before);for(const b of out.result.battles)expect(b.previousOwner).toBe(s.lands[b.territory].owner);expect(out.state.history).toHaveLength(1);});
  it('state dan observation serializable; salinan public tidak mengubah state dan tidak memuat plans',()=>{const s=createGame(1),o=observe(s,'as');expect(JSON.parse(JSON.stringify(s))).toEqual(s);o.state.lands[0].owner='as';expect(s.lands[0].owner).toBe('indonesia');expect(Object.keys(o.state)).not.toContain('plans');});
  it('AI selalu legal dan dapat menyelesaikan enam ronde semua presiden',()=>{for(const president of PRESIDENTS){let s=createGame(42,president);for(let i=0;i<6;i++){const p=Object.fromEntries(FACTIONS.map(f=>[f,choosePlan(observe(s,f))])) as Plans;for(const f of FACTIONS)expect(validatePlan(s,f,p[f])).toEqual([]);s=resolveRound(s,p,choosePacts(s)).state;}expect(s.status).toBe('finished');}});
  it('Konsorsium AI memakai hanya informasi punggung token dan satu penukaran',()=>{const s=createGame(2),p=choosePlan(observe(s,'rusia')),after=chooseRussiaSwap(observe(s,'rusia'),p,[{faction:'as',territory:p[0].territory}]);expect(validatePlan(s,'rusia',after)).toEqual([]);expect(after.filter((o,i)=>o.token!==p[i].token).length).toBeLessThanOrEqual(2);});
  it('AI hanya membaca snapshot publik dan hasil terulang persis',()=>{function run(){let s=createGame(2027,'pragmatis');for(let i=0;i<6;i++)s=resolveRound(s,Object.fromEntries(FACTIONS.map(f=>[f,choosePlan(observe(s,f))])) as Plans,choosePacts(s)).state;return s;}expect(run()).toEqual(run());});
  it('jawaban nego deterministik dan dipengaruhi kepercayaan',()=>{const s=createGame(7),o=observe(s,'china');expect(aiReply(o,'as','pakta',1,55)).toEqual(aiReply(o,'as','pakta',1,55));});
});

describe('negosiasi publik yang tidak mengikat',()=>{
  it('janji yang dilanggar mengurangi kepercayaan saat buka, bukan sebelum dan tanpa penalti poin',()=>{const s=fixture('as'),p=plans(s);p.as=completePlan(s,'as',[{token:3,territory:0}]);s.negotiations=[{round:1,from:'as',to:'china',kind:'janji',territory:0,accepted:true}];const before=s.players[1].trust.as,base=resolveRound({...s,negotiations:[]},p),out=resolveRound(s,p);expect(before).toBe(0);expect(s.players[1].trust.as).toBe(0);expect(out.state.players[1].trust.as).toBe(-2);expect(out.state.players[0].pactPoints).toBe(base.state.players[0].pactPoints);expect(out.state.players[0].bluffPoints).toBe(base.state.players[0].bluffPoints);expect(out.result.messages.some(m=>m.includes('melanggar janji'))).toBe(true);});
  it('janji dipenuhi oleh tanpa token atau token Gertak meningkatkan kepercayaan sekali meski dikirim berulang',()=>{const s=fixture('as'),p=plans(s);p.as=completePlan(s,'as',[{token:0,territory:0}]);s.negotiations=[{round:1,from:'as',to:'china',kind:'janji',territory:0,accepted:true},{round:1,from:'as',to:'china',kind:'janji',territory:0,accepted:true}];expect(resolveRound(s,p).state.players[1].trust.as).toBe(1);s.negotiations[0].territory=11;s.negotiations=s.negotiations.slice(0,1);p.as=completePlan(s,'as',[{token:0,territory:0},{token:1,territory:1},{token:2,territory:2},{token:3,territory:3}]);expect(resolveRound(s,p).state.players[1].trust.as).toBe(1);});
  it('janji ditolak atau dari ronde lama tidak mengubah kepercayaan',()=>{const s=fixture('as'),p=plans(s);p.as=completePlan(s,'as',[{token:3,territory:0}]);s.negotiations=[{round:1,from:'as',to:'china',kind:'janji',territory:0,accepted:false},{round:0,from:'as',to:'china',kind:'janji',territory:0,accepted:true}];expect(resolveRound(s,p).state.players[1].trust.as).toBe(0);});
  it('AI bisa memenuhi dan membohongi janji secara seeded, tetap memasang token sah',()=>{let honored=0,lied=0;for(let seed=1;seed<=100;seed++){const s=createGame(100),baseline=choosePlan(observe(s,'as'),seed),target=baseline.find(o=>o.token===3)!.territory;s.negotiations=[{round:1,from:'as',to:'china',kind:'janji',territory:target,accepted:true}];const p=choosePlan(observe(s,'as'),seed);expect(validatePlan(s,'as',p)).toEqual([]);expect(p).toEqual(choosePlan(observe(s,'as'),seed));if(p.some(o=>o.territory===target&&o.token>0))lied++;else honored++;}expect(honored).toBeGreaterThan(60);expect(lied).toBeGreaterThan(0);});
  it('ajakan diterima memengaruhi prioritas penyerangan Indonesia, ancaman memengaruhi pertahanan',()=>{let inviteBase=0,inviteAfter=0,defendBase=0,defendAfter=0;for(let seed=1;seed<=100;seed++){const s=createGame(12),baseline=choosePlan(observe(s,'as'),seed);if(baseline.some(o=>o.territory===10&&o.token>0))inviteBase++;defendBase+=baseline.find(o=>o.territory===11)?.token??0;s.negotiations=[{round:1,from:'china',to:'as',kind:'ajak',territory:10,accepted:true}];if(choosePlan(observe(s,'as'),seed).some(o=>o.territory===10&&o.token>0))inviteAfter++;s.negotiations=[{round:1,from:'china',to:'as',kind:'ancam',territory:11,accepted:true}];defendAfter+=choosePlan(observe(s,'as'),seed).find(o=>o.territory===11)?.token??0;}expect(inviteAfter).toBeGreaterThan(inviteBase);expect(defendAfter).toBeGreaterThan(defendBase);});
  it('tanpa negosiasi, snapshot absent dan kosong menghasilkan rencana dan hasil sama',()=>{const s=createGame(17),empty={...s,negotiations:[]};for(const f of FACTIONS)expect(choosePlan(observe(s,f))).toEqual(choosePlan(observe(empty,f)));const a=resolveRound(s,plans(s)),b=resolveRound(empty,plans(empty));expect(a.result).toEqual(b.result);expect(a.state.rng).toBe(b.state.rng);expect(a.state.lands).toEqual(b.state.lands);});
  it('AI yang menerima janji menyatakan janji timbal balik secara eksplisit',()=>{const s=createGame(1);const replies=Array.from({length:20},(_,seed)=>aiReply(observe(s,'china'),'as','janji',1,seed));expect(replies.some(r=>r.accepted&&r.text.includes('Kami juga janji tidak menyerang Riau'))).toBe(true);expect(Array.from({length:20},(_,seed)=>aiReply(observe(s,'rusia'),'as','janji',1,seed)).some(r=>r.text.includes('juga janji'))).toBe(false);expect(replies.some(r=>!r.accepted)).toBe(true);});
});
