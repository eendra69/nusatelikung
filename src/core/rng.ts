/** Mulberry32: all randomness is explicit and serializable. */
export class RNG {
  constructor(public state: number) { this.state >>>= 0; }
  next(): number { this.state = (this.state + 0x6d2b79f5) >>> 0; let t = this.state; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  int(n: number): number { if (n < 1) throw new Error('Pilihan acak kosong'); return Math.floor(this.next() * n); }
  pick<T>(items: readonly T[]): T { return items[this.int(items.length)]; }
  shuffle<T>(items: readonly T[]): T[] { const result = [...items]; for (let i=result.length-1; i>0; i--) { const j=this.int(i+1); [result[i],result[j]]=[result[j],result[i]]; } return result; }
}
export function derivedSeed(seed: number, round: number, salt = 0): number { return (Math.imul(seed ^ 0x9e3779b9, 31) + Math.imul(round, 2654435761) + Math.imul(salt, 1013904223)) >>> 0; }
