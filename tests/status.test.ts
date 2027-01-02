import { describe, expect, it } from 'vitest';
import { createGame, finalWinners, generateIndonesiaOrders, indonesiaCount, legalTerritories, scoreGame } from '../src/core/engine';
import { FACTIONS, type Owner } from '../src/core/types';
import { byRank, goalBoxes, parts, raids, ranking, SECTORS, sectorView, threats } from '../src/status';

const give = (owner: Owner, ids: number[], s = createGame(5)) => { for (const id of ids) s.lands[id].owner = owner; return s; };
describe('indikator status', () => {
  it('peringkat mengikuti hasil akhir, dan pemain yang sama kuat berbagi tempat', () => {
    expect(ranking(scoreGame(createGame(5)))).toEqual({ as: 1, china: 1, rusia: 1, aus: 1 });
    const s = give('aus', [0, 2, 3, 4, 6, 7, 8, 9, 10, 13]), place = ranking(scoreGame(s));
    expect(place).toEqual({ aus: 1, as: 2, china: 2, rusia: 2 }); expect(finalWinners(s)).toEqual(['aus']); expect(byRank(scoreGame(s))[0].faction).toBe('aus');
  });
  it('penguasa sektor sama dengan yang mendapat poin sektor', () => {
    for (const ids of [[], [6, 7, 8], [0, 2, 3, 4], [13, 14, 15, 16, 17]]) { const s = give('as', ids); expect(2 * SECTORS.filter(x => sectorView(s, x).leader === 'as').length).toBe(scoreGame(s)[0].sectorPoints); for (const x of SECTORS) expect(sectorView(s, x).owners).toHaveLength(6); }
  });
  it('kotak target menghitung yang masih harus direbut', () => {
    const count = (n: number, what: string) => goalBoxes(n).filter(x => x === what).length;
    expect([count(8, 'keep'), count(8, 'take'), count(8, 'gone')]).toEqual([4, 4, 10]); expect(count(4, 'take')).toBe(0); expect(goalBoxes(indonesiaCount(createGame(1)))).toHaveLength(18);
  });
  it('ancaman hanya untuk wilayah sendiri dan sesuai jangkauan lawan', () => {
    const s = give('china', [9], give('as', [10])), t = threats(s, 'as');
    expect(Object.keys(t).map(Number)).toEqual([10, 11]); expect(t[10]).toBe(FACTIONS.filter(f => f !== 'as' && legalTerritories(s, f).includes(10)).length); expect(t[10]).toBeGreaterThan(0);
  });
  it('ancaman Indonesia cocok dengan tempat tokennya benar-benar jatuh', () => {
    const s = give('as', [0, 9, 10, 11, 12]), marked = raids(s, 'as'), hit = new Set<number>();
    for (let i = 0; i < 400; i++) { s.rng = i * 7919 + 1; for (const o of generateIndonesiaOrders(s)) if (s.lands[o.territory].owner === 'as') hit.add(o.territory); }
    expect([...hit].sort((a, b) => a - b)).toEqual(marked); expect(marked.length).toBeGreaterThan(0);
    expect(raids(give('as', s.lands.map(l => l.id)), 'as')).toEqual([]);
  });
  it('batang poin menjumlahkan sumbernya', () => { const s = give('as', [1, 4, 5, 6]); s.players[0].bluffPoints = 2; const x = scoreGame(s)[0]; expect(parts(x).reduce((a, [, n]) => a + n, 0)).toBe(x.total); });
});
