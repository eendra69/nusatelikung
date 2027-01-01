import { describe, expect, it } from 'vitest';
import { aiProposal, observe } from '../src/core/ai';
import { createGame, legalTerritories, resolveRound, completePlan } from '../src/core/engine';
import { FACTIONS, type Faction, type Pact, type Plans } from '../src/core/types';
import { awards, betrayals, quip } from '../src/drama';

const pact = (choiceA: Pact['choiceA'], choiceB: Pact['choiceB']): Pact => ({ a: 'as', b: 'china', choiceA, choiceB });

describe('tawaran AI', () => {
  it('selalu masuk akal: wilayah, pemilik, dan jangkauan cocok dengan jenisnya', () => {
    const kinds = new Set<string>();
    for (let seed = 1; seed <= 300; seed++) {
      let state = createGame(seed);
      for (let round = 0; round < 3; round++) {
        for (const from of FACTIONS) for (const to of FACTIONS) {
          const p = aiProposal(observe(state, from), to, seed % 2 === 0);
          if (from === to) { expect(p).toBeNull(); continue; }
          if (!p) continue;
          kinds.add(p.kind); const owner = (id: number) => state.lands[id].owner;
          if (p.kind === 'pakta') expect(seed % 2).toBe(0);
          if (p.kind === 'ajak') { expect(owner(p.territory)).toBe('indonesia'); for (const f of [from, to]) expect(legalTerritories(state, f)).toContain(p.territory); }
          if (p.kind === 'ancam' || p.kind === 'janji') { expect(owner(p.territory)).toBe(from); expect(legalTerritories(state, to)).toContain(p.territory); }
          if (p.kind === 'janji') expect(owner(p.offered!)).toBe(to);
        }
        state = resolveRound(state, Object.fromEntries(FACTIONS.map(f => [f, completePlan(state, f, [])])) as Plans).state;
      }
    }
    expect([...kinds].sort()).toEqual(['ajak', 'ancam', 'janji', 'pakta']);
  });
  it('deterministik dan tidak mengubah keadaan; yang sangat dendam tidak menawarkan Pakta', () => {
    const state = createGame(9); state.players.find(p => p.id === 'rusia')!.trust.as = -4; const before = JSON.stringify(state);
    for (let seed = 0; seed < 200; seed++) expect(aiProposal(observe(state, 'rusia'), 'as', true, seed)?.kind).not.toBe('pakta');
    expect(aiProposal(observe(state, 'aus'), 'as', true, 5)).toEqual(aiProposal(observe(state, 'aus'), 'as', true, 5));
    expect(JSON.stringify(state)).toBe(before);
  });
});
describe('momen dan gelar', () => {
  it('hanya pengkhianatan sepihak yang punya korban', () => {
    expect(betrayals([pact('setia', 'setia')])).toEqual([]); expect(betrayals([pact('khianat', 'khianat')])).toEqual([]);
    expect(betrayals([pact('khianat', 'setia')])).toEqual([{ traitor: 'as', victim: 'china' }]);
    expect(betrayals([pact('setia', 'khianat')])).toEqual([{ traitor: 'china', victim: 'as' }]);
  });
  it('gelar hanya untuk pemimpin tunggal', () => {
    const state = createGame(3); expect(awards(state)).toEqual([]);
    state.players[0].bluffPoints = 2; expect(awards(state)).toEqual([expect.objectContaining({ title: 'Tukang Gertak', faction: 'as' as Faction })]);
    state.players[1].bluffPoints = 2; expect(awards(state)).toEqual([]);
  });
  it('setiap hasil punya celetukan', () => {
    const state = createGame(5), out = resolveRound(state, Object.fromEntries(FACTIONS.map(f => [f, completePlan(state, f, [])])) as Plans);
    for (const b of out.result.battles) expect(quip(b, 7).length).toBeGreaterThan(3);
  });
});
