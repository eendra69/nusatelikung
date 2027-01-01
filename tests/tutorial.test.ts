import { describe, expect, it } from 'vitest';
import { createGame, generateIndonesiaOrders, indonesiaCount, resolveRound, scoreGame, validatePlan } from '../src/core/engine';
import { FACTIONS, type Plans } from '../src/core/types';
import { LESSON } from '../src/tutorial';

const plans: Plans = { as: LESSON.orders, ...LESSON.rivals };
const play = (choiceA: 'setia' | 'khianat') => resolveRound(createGame(LESSON.seed, LESSON.president), plans, [{ a: 'as', b: 'rusia', choiceA, choiceB: 'setia' }], () => { throw new Error('Latihan tidak boleh berisi duel.'); });

describe('latihan', () => {
  it('memakai penempatan yang sah untuk semua faksi', () => {
    const state = createGame(LESSON.seed, LESSON.president);
    for (const f of FACTIONS) expect(validatePlan(state, f, plans[f])).toEqual([]);
    expect(generateIndonesiaOrders(state).filter(o => [9, 10, 11, 14].includes(o.territory))).toEqual([{ token: 2, territory: 10 }, { token: 1, territory: 9 }]);
  });
  it('menghasilkan tepat yang dijanjikan teksnya', () => {
    const { state, result } = play('setia'), at = (id: number) => result.battles.find(b => b.territory === id)!;
    expect(at(9)).toMatchObject({ winner: 'as', totals: { as: 3, indonesia: 2 } });
    expect(at(14)).toMatchObject({ winner: 'as', totals: { as: 2, indonesia: 1 } });
    expect(at(11)).toMatchObject({ winner: 'as', totals: { as: 2 } });
    expect(at(10)).toMatchObject({ winner: 'indonesia', totals: { aus: 3, indonesia: 3, as: 0 } });
    expect(result.battles.filter(b => Object.keys(b.orders).length > 1).map(b => b.territory)).toEqual([9, 10]);
    expect(scoreGame(state).find(s => s.faction === 'as')).toMatchObject({ territories: 3, bluffPoints: 1, pactPoints: 1 });
    expect(indonesiaCount(state)).toBeLessThan(14);
  });
  it('memberi 2 poin jika pemain berkhianat sendirian', () => {
    expect(scoreGame(play('khianat').state).find(s => s.faction === 'as')!.pactPoints).toBe(2);
  });
});
