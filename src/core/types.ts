export const FACTIONS = ['as', 'china', 'rusia', 'aus'] as const;
export type Faction = typeof FACTIONS[number];
export type Owner = Faction | 'indonesia';
export type President = 'bebas-aktif' | 'nasionalis' | 'pragmatis' | 'populis' | 'koalisi-rapuh';
export type Token = 0 | 1 | 2 | 3;
export type ResourceLabel = 'Logistik' | 'Dana' | 'Intel';
export interface Territory { id: number; name: string; short: string; sector: 'Barat' | 'Tengah' | 'Timur'; resource: ResourceLabel; port: boolean; initialOwner: Owner; neighbors: number[]; x: number; z: number }
export interface Land { id: number; owner: Owner; capturedRound: number }
export interface Player { id: Faction; bluffPoints: number; pactPoints: number; trust: Record<Faction, number> }
export interface Order { territory: number; token: Token }
export type Plans = Record<Faction, Order[]>;
export interface Pact { a: Faction; b: Faction; choiceA: 'setia' | 'khianat'; choiceB: 'setia' | 'khianat' }
export interface Battle { territory: number; previousOwner: Owner; winner: Owner; totals: Partial<Record<Owner, number>>; orders: Partial<Record<Owner, number>>; tied: Owner[]; duel?: { a: Faction; b: Faction; winner: Faction }; reason: string }
export interface Score { faction: Faction; total: number; territories: number; sectorPoints: number; fundPoints: number; bluffPoints: number; pactPoints: number; lastNightPoints: number }
export interface RoundResult { round: number; battles: Battle[]; pacts: Pact[]; messages: string[]; scores: Score[]; indonesiaCount: number }
export interface GameState { version: 2; scenario: 'nusantara-18'; seed: number; rng: number; round: number; president: President; strongest: Faction | null; favored: Faction | null; lands: Land[]; players: Player[]; history: RoundResult[]; status: 'playing' | 'finished'; winners: Owner[]; negotiations?: Negotiation[] }
/** An AI-initiated approach waiting for a one-tap reply. */
export interface Proposal { from: Faction; to: Faction; kind: 'pakta'|'janji'|'ajak'|'ancam'; territory: number; offered?: number }
export interface Observation { faction: Faction; state: GameState }
export interface Negotiation { round: number; from: Faction; to: Faction; kind: 'janji' | 'ancam' | 'ajak'; territory: number; accepted: boolean }
export type DuelResolver = (a: Faction, b: Faction, territory: number, previousOwner: Owner) => Faction;
// Public API implemented by engine.ts:
// createGame(seed: number, president?: President): GameState
// legalTerritories(state, faction): number[]; canPlace(state, faction, territories): boolean (adds the far tokens of AS and Logistik)
// resourceHolders(state): who leads Logistik, Dana and Intel; intelReport(state, faction): one Indonesian token or null
// validatePlan(state, faction, orders): string[]
// completePlan(state, faction, orders, seed?): Order[]
// resolveRound(state, plans, pacts?: Pact[], duel?: DuelResolver): { state: GameState; result: RoundResult }
// scoreGame(state): Score[]; indonesiaCount(state): number
// ai.ts: observe(state, faction): Observation; choosePlan(observation, seed?): Order[]
// ai.ts: choosePacts(state, seed?): Pact[]; aiReply(observation, from, kind, territory, seed?): { accepted: boolean; text: string }
