/** Small synthesized sound kit. No audio files, no network; starts on the first user gesture. */
export type Sound = 'tap'|'place'|'message'|'suspense'|'flip'|'charge'|'impact'|'pop'|'capture'|'hold'|'betray'|'loyal'|'night'|'win'|'lose';
const KEY = 'nusa-telikung-mute';

export class Sfx {
  muted = (() => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } })();
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;

  /** Call from a real gesture; browsers block audio before one. */
  unlock() {
    if (this.muted) return;
    if (!this.ctx) {
      if (typeof AudioContext === 'undefined') return;
      this.ctx = new AudioContext();
      const limiter = this.ctx.createDynamicsCompressor();
      this.master = this.ctx.createGain(); this.master.gain.value = .32;
      this.master.connect(limiter).connect(this.ctx.destination);
      this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }
  toggle() {
    this.muted = !this.muted;
    try { localStorage.setItem(KEY, this.muted ? '1' : '0'); } catch { /* private mode */ }
    if (this.muted) void this.ctx?.suspend(); else this.unlock();
    return this.muted;
  }
  private tone(freq: number, at: number, length: number, volume = .4, type: OscillatorType = 'triangle', slide = freq) {
    const ctx = this.ctx!, t = ctx.currentTime + at, osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t); osc.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t + length);
    gain.gain.setValueAtTime(.0001, t); gain.gain.exponentialRampToValueAtTime(volume, t + .012); gain.gain.exponentialRampToValueAtTime(.0001, t + length);
    osc.connect(gain).connect(this.master!); osc.start(t); osc.stop(t + length + .02);
  }
  private hiss(at: number, length: number, volume: number, from: number, to: number) {
    const ctx = this.ctx!, t = ctx.currentTime + at, src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    src.buffer = this.noise; src.loop = true; filter.type = 'lowpass'; filter.frequency.setValueAtTime(from, t); filter.frequency.exponentialRampToValueAtTime(to, t + length);
    gain.gain.setValueAtTime(volume, t); gain.gain.exponentialRampToValueAtTime(.0001, t + length);
    src.connect(filter).connect(gain).connect(this.master!); src.start(t); src.stop(t + length + .02);
  }
  play(sound: Sound, heat = 1) {
    if (this.muted || !this.ctx || !this.master || this.ctx.state !== 'running') return;
    switch (sound) {
      case 'tap': this.tone(620, 0, .06, .16); break;
      case 'place': this.tone(190, 0, .12, .5, 'sine', 90); this.hiss(0, .06, .25, 2400, 600); break;
      case 'message': this.tone(660, 0, .1, .22); this.tone(880, .09, .14, .22); break;
      case 'suspense': for (let i = 0; i < 9; i++) this.tone(95 + i * 5 * heat, i * .085, .09, .16 + i * .03, 'sine', 70); break;
      case 'flip': this.hiss(0, .12, .3, 5000, 900); this.tone(420, .03, .1, .25, 'square', 640); break;
      case 'charge': this.hiss(0, .34, .35, 400, 3600); break;
      case 'impact': this.tone(130, 0, .5, .9, 'sine', 32); this.hiss(0, .45, .55 + heat * .1, 3200, 130); break;
      case 'pop': this.hiss(0, .07, .8, 7000, 1400); this.tone(900, .02, .22, .3, 'square', 180); break;
      case 'capture': [392, 523, 659].forEach((f, i) => this.tone(f, i * .08, .2, .32)); break;
      case 'hold': this.tone(262, 0, .14, .3); this.tone(262, .13, .22, .3); break;
      case 'betray': [330, 311, 247, 165].forEach((f, i) => this.tone(f, i * .13, .32, .36, 'sawtooth', f * .94)); this.tone(70, .5, .6, .8, 'sine', 35); break;
      case 'loyal': [523, 659, 784].forEach((f, i) => this.tone(f, i * .1, .28, .26)); break;
      case 'night': this.tone(82, 0, 1.4, .5, 'sawtooth', 78); this.tone(123, .2, 1.3, .3, 'triangle', 117); break;
      case 'win': [392, 392, 523, 659, 784].forEach((f, i) => this.tone(f, i * .14, .34, .36)); break;
      case 'lose': [392, 349, 311, 196].forEach((f, i) => this.tone(f, i * .2, .42, .34)); break;
    }
  }
}
