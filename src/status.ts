import { TERRITORIES } from './core/data';
import { INDONESIA_WIN_THRESHOLD, indonesiaReach, legalTerritories, sectorLeader } from './core/engine';
import { FACTIONS, type Faction, type GameState, type Owner, type Score } from './core/types';

/** Regions Indonesia may still hold when the players win. */
export const LIMIT = INDONESIA_WIN_THRESHOLD - 1;
export const SECTORS = ['Barat', 'Tengah', 'Timur'] as const;
const better = (a: Score, b: Score) => b.total - a.total || b.territories - a.territories || b.bluffPoints - a.bluffPoints;
/** Place of every player, ordered like the final result. Equal players share a place. */
export function ranking(scores: Score[]): Record<Faction, number> {
  return Object.fromEntries(scores.map(s => [s.faction, 1 + scores.filter(o => better(o, s) < 0).length])) as Record<Faction, number>;
}
export const byRank = (scores: Score[]) => [...scores].sort(better);
/** Who holds each region of a sector, biggest holder first, and who leads it alone. */
export function sectorView(state: GameState, sector: string) {
  const owners = state.lands.filter(l => TERRITORIES[l.id].sector === sector).map(l => l.owner), size = (o: Owner) => owners.filter(x => x === o).length;
  return { owners: [...owners].sort((a, b) => size(b) - size(a) || a.localeCompare(b)), leader: sectorLeader(state, sector) };
}
/** For each region of one player: which rivals can reach it with an ordinary token. Public information. */
export function threats(state: GameState, me: Owner): Record<number, Faction[]> {
  const reach = FACTIONS.filter(f => f !== me).map(f => [f, new Set(legalTerritories(state, f))] as const);
  return Object.fromEntries(state.lands.filter(l => l.owner === me).map(l => [l.id, reach.filter(([, r]) => r.has(l.id)).map(([f]) => f)]));
}
/** Regions of one player that Indonesia can strike this round. Public information. */
export function raids(state: GameState, me: Owner): number[] {
  const reach = indonesiaReach(state);
  return state.lands.filter(l => l.owner === me && reach.has(l.id)).map(l => l.id);
}
/** One box per region: what Indonesia may keep, what still has to be taken, and what is already gone. */
export const goalBoxes = (count: number) => Array.from({ length: TERRITORIES.length }, (_, i) => i >= count ? 'gone' : i < LIMIT ? 'keep' : 'take');
export const PARTS = ['Wilayah', 'Sektor', 'Dana', 'Gertak', 'Pakta', 'Malam terakhir'] as const;
/** Points by source, for the stacked bar. A negative Pakta result only lowers the total. */
export const parts = (s: Score) => [s.territories, s.sectorPoints, s.fundPoints, s.bluffPoints, s.pactPoints, s.lastNightPoints].map((n, i) => [PARTS[i], n] as const).filter(([, n]) => n > 0);
