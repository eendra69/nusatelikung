import { FACTIONS, type Battle, type Faction, type GameState, type Owner, type Pact } from './core/types';

/** Presentation-only storytelling derived from already resolved results. */
const TAKE: Record<Owner,string[]> = {
  as: ['Bendera kami cocok di sini.','Terima kasih, sudah dirapikan.'],
  china: ['Kecil-kecil menggigit!','Tanah ini pulang ke kami.'],
  rusia: ['Anggap saja investasi.','Kontraknya sudah ditandatangani.'],
  aus: ['Angin selatan membawa kami.','Parkir kapal dulu, ya.'],
  indonesia: ['Kembali ke rumah!','Ini masih halaman kami.'],
};
const HOLD: Record<Owner,string[]> = {
  as: ['Coba lagi tahun depan.','Hanya itu?'],
  china: ['Kami belum selesai!','Tidak semudah itu.'],
  rusia: ['Saham kami tidak dijual.','Penawaran ditolak.'],
  aus: ['Ombaknya saja tidak terasa.','Benteng ini kuat, kawan.'],
  indonesia: ['Jangan main-main di sini.','Masih milik kami!'],
};
export function quip(battle: Battle, seed: number): string {
  const lines = (battle.winner === battle.previousOwner ? HOLD : TAKE)[battle.winner];
  return lines[(seed + battle.territory) % lines.length];
}
export function betrayals(pacts: Pact[]): { traitor: Faction; victim: Faction }[] {
  return pacts.flatMap(p => p.choiceA === p.choiceB ? [] : p.choiceA === 'khianat' ? [{ traitor: p.a, victim: p.b }] : [{ traitor: p.b, victim: p.a }]);
}
export interface Award { icon: string; title: string; faction: Faction; detail: string }
/** One award per category, only for a clear leader, so the table never hands out empty titles. */
export function awards(state: GameState): Award[] {
  const top = (count: (f: Faction) => number) => {
    const ranked = FACTIONS.map(f => ({ f, n: count(f) })).sort((a, b) => b.n - a.n);
    return ranked[0].n > 0 && ranked[0].n > ranked[1].n ? ranked[0] : null;
  };
  const result: Award[] = [], add = (icon: string, title: string, hit: { f: Faction; n: number } | null, unit: string) => { if (hit) result.push({ icon, title, faction: hit.f, detail: `${hit.n} ${unit}` }); };
  const stabs = state.history.flatMap(h => betrayals(h.pacts)), battles = state.history.flatMap(h => h.battles);
  add('🗡️', 'Raja Telikung', top(f => stabs.filter(s => s.traitor === f).length), 'kali berkhianat');
  add('🎈', 'Tukang Gertak', top(f => state.players.find(p => p.id === f)!.bluffPoints), 'poin Gertak');
  add('🚩', 'Penakluk', top(f => battles.filter(b => b.winner === f && b.previousOwner !== f).length), 'wilayah direbut');
  add('🏰', 'Tembok Baja', top(f => battles.filter(b => b.winner === f && b.previousOwner === f && FACTIONS.some(o => o !== f && (b.orders[o] ?? 0) > 0)).length), 'serangan ditahan');
  return result;
}
