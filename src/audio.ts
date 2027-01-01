import packIndex from './assets/suara.json';
import { fetchSlice, type Slice } from './pack';

const packUrl = new URL('./assets/suara.pak', import.meta.url).href;

/**
 * Sounds and music. Recordings come from the audio pack (see pack.ts) by name; any effect without one
 * uses the small synthesized kit below. Nothing starts before the first user gesture.
 */
export type Sound = 'tap'|'place'|'message'|'suspense'|'flip'|'charge'|'impact'|'pop'|'capture'|'hold'|'bluff'|'betray'|'loyal'|'news'|'hurry'|'lock'|'night'|'win'|'lose';
/** File name (without extension) for each effect. */
export const SOUND_FILES: Record<Sound, string> = {
  tap: 'sfx-ketuk', place: 'sfx-pasang-token', message: 'sfx-pesan', suspense: 'sfx-genderang', flip: 'sfx-buka-token', charge: 'sfx-meluncur',
  impact: 'sfx-benturan', pop: 'sfx-balon-meletus', capture: 'sfx-rebut', hold: 'sfx-bertahan', bluff: 'sfx-gertak-berhasil', betray: 'sfx-ditelikung',
  loyal: 'sfx-pakta', news: 'sfx-kabar-istana', hurry: 'sfx-waktu-habis', lock: 'sfx-duel-kunci', night: 'sfx-malam-tiba', win: 'sfx-menang', lose: 'sfx-kalah',
};
export const DUEL_LOOP = 'sfx-duel-detak';
export const MUSIC = ['musik-menu', 'musik-strategi', 'musik-pertempuran', 'musik-malam-terakhir'] as const;
export type Music = typeof MUSIC[number];

/** Tracks for this moment, best first; the first one that exists is played. The ending is left to its fanfare. */
export function musicFor(phase: string, round: number): Music[] {
  if (phase === 'finished') return [];
  if (phase === 'menu') return ['musik-menu', 'musik-strategi'];
  const calm: Music[] = round === 6 ? ['musik-malam-terakhir', 'musik-strategi'] : ['musik-strategi'];
  return phase === 'duel' || phase === 'reveal' ? ['musik-pertempuran', ...calm] : calm;
}
const TYPES = ['webm', 'ogg', 'm4a', 'mp3', 'wav'];
/** One address per name. With several formats of one sound, the smaller format wins. */
export function soundLibrary(found: Record<string, string>) {
  const known = new Set<string>([...Object.values(SOUND_FILES), DUEL_LOOP, ...MUSIC]), library = new Map<string, string>(), unknown: string[] = [];
  const rank = (path: string) => TYPES.indexOf(path.split('.').pop()!);
  for (const path of Object.keys(found).sort((a, b) => rank(a) - rank(b))) {
    const name = path.split('/').pop()!.replace(/\.[^.]+$/, '');
    if (!known.has(name)) unknown.push(name); else if (!library.has(name)) library.set(name, found[path]);
  }
  return { library, unknown };
}

/** Loudness every effect is brought to: the loudest 0.3 s, in dB below full scale. */
const TARGET = -15;
/** Recordings arrive at very different levels. Gives the gain that evens them out without clipping, and where the sound begins. */
export function evenOut(channels: Float32Array[], rate: number) {
  const size = channels[0].length, step = Math.round(rate * .05), blocks: number[] = [];
  let peak = 0;
  for (let from = 0; from < size; from += step) {
    let sum = 0;
    for (const data of channels) for (let i = from; i < Math.min(size, from + step); i++) { sum += data[i] * data[i]; peak = Math.max(peak, Math.abs(data[i])); }
    blocks.push(sum / (step * channels.length));
  }
  if (peak < .001) return { gain: 1, start: 0, loudness: -Infinity };
  let loudest = 0;
  for (let i = 0; i < Math.max(1, blocks.length - 5); i++) loudest = Math.max(loudest, blocks.slice(i, i + 6).reduce((a, b) => a + b, 0) / 6);
  const loudness = 10 * Math.log10(loudest), first = Math.min(...channels.map(data => { const i = data.findIndex(v => Math.abs(v) > peak * .01); return i < 0 ? size : i; }));
  return { gain: Math.min(10 ** ((TARGET - loudness) / 20), .98 / peak), start: first / rate, loudness };
}

/**
 * Songs end with a fading last note. Returns one buffer that plays the song once and then loops without a gap:
 * the fading end is laid over the opening, and that mixed opening is used from the second pass on.
 */
export function seamless(channels: Float32Array[], rate: number) {
  const size = channels[0].length, step = Math.round(rate * .05), levels: number[] = [];
  for (let from = 0; from < size; from += step) { let sum = 0; for (const data of channels) for (let i = from; i < Math.min(size, from + step); i++) sum += data[i] * data[i]; levels.push(Math.sqrt(sum / step / channels.length)); }
  const average = Math.sqrt(levels.reduce((a, b) => a + b * b, 0) / levels.length);
  let last = levels.length - 1; while (last > 0 && levels[last] < average * .1) last--;
  const body = Math.min(size, (last + 1) * step), tail = size - body;
  // Ends at full strength: it is already a loop.
  if (tail < rate * .2 || tail > body) return { channels, loopStart: 0, loopEnd: size / rate };
  const mixed = channels.map(data => { const out = new Float32Array(body + tail); out.set(data.subarray(0, body)); for (let i = 0; i < tail; i++) out[body + i] = data[i] + data[body + i]; return out; });
  return { channels: mixed, loopStart: tail / rate, loopEnd: size / rate };
}

const KEY = 'nusa-telikung-mute', LEVELS = 'nusa-telikung-volume', FADE = .5;
export type Channel = 'music' | 'sfx';
function savedLevels(): Record<Channel, number> {
  const levels = { music: .5, sfx: .8 };
  try { const saved = JSON.parse(localStorage.getItem(LEVELS) ?? '{}'); for (const c of ['music', 'sfx'] as const) if (typeof saved?.[c] === 'number' && saved[c] >= 0 && saved[c] <= 1) levels[c] = saved[c]; } catch { /* private mode or damaged value */ }
  return levels;
}

export class Sfx {
  muted = (() => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } })();
  levels = savedLevels();
  /** Where each recording is: a slice of the pack, or an address of its own. */
  files = new Map<string, Slice | string>(Object.entries(packIndex as unknown as Record<string, Slice>));
  /** What was last played and from where; read by the browser tests. */
  history: string[] = [];
  track: Music | null = null;
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private bus: Record<Channel, GainNode> | null = null;
  private duck: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private buffers = new Map<string, AudioBuffer>();
  /** Measured gain and start per recording. */
  readonly evened = new Map<AudioBuffer, ReturnType<typeof evenOut>>();
  /** Songs as downloaded, so that returning to one does not download it again. */
  private songs = new Map<string, ArrayBuffer>();
  private failed = new Set<string>();
  private wanted: Music[] = [];
  private playing: { source: AudioBufferSourceNode; gain: GainNode } | null = null;
  private clock: AudioBufferSourceNode | null = null;
  private lastTick = -1;

  /** Call from a real gesture; browsers block audio before one. */
  unlock() {
    if (this.muted) return;
    if (!this.ctx) {
      if (typeof AudioContext === 'undefined') return;
      const ctx = this.ctx = new AudioContext(), limiter = ctx.createDynamicsCompressor();
      limiter.connect(ctx.destination);
      this.bus = { music: ctx.createGain(), sfx: ctx.createGain() };
      this.bus.music.gain.value = this.levels.music; this.bus.sfx.gain.value = this.levels.sfx;
      this.bus.music.connect(limiter); this.bus.sfx.connect(limiter);
      this.duck = ctx.createGain(); this.duck.connect(this.bus.music);
      this.master = ctx.createGain(); this.master.gain.value = .4; this.master.connect(this.bus.sfx);
      this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      for (const name of this.files.keys()) if (name.startsWith('sfx-')) void this.load(name).then(b => { if (!b) return; this.evened.set(b, evenOut(Array.from({ length: b.numberOfChannels }, (_, i) => b.getChannelData(i)), b.sampleRate)); this.buffers.set(name, b); });
      void this.updateMusic();
    }
    if (this.ctx.state === 'suspended' && !document.hidden) void this.ctx.resume();
  }
  toggle() {
    this.muted = !this.muted;
    try { localStorage.setItem(KEY, this.muted ? '1' : '0'); } catch { /* private mode */ }
    if (this.muted) void this.ctx?.suspend(); else this.unlock();
    return this.muted;
  }
  setLevel(channel: Channel, value: number) {
    this.levels[channel] = Math.min(1, Math.max(0, value));
    try { localStorage.setItem(LEVELS, JSON.stringify(this.levels)); } catch { /* private mode */ }
    if (this.ctx && this.bus) this.bus[channel].gain.setTargetAtTime(this.levels[channel], this.ctx.currentTime, .02);
  }
  /** Silence while the tab is in the background. */
  background(hidden: boolean) { if (hidden) void this.ctx?.suspend(); else if (this.ctx) this.unlock(); }

  private async load(name: string) {
    const place = this.files.get(name); if (!place || !this.ctx || this.failed.has(name)) return null;
    try {
      let data = this.songs.get(name);
      if (!data) {
        if (typeof place === 'string') { const reply = await fetch(place); if (!reply.ok) throw new Error(String(reply.status)); data = await reply.arrayBuffer(); }
        else data = (await fetchSlice(packUrl, place)).buffer as ArrayBuffer;
        if (name.startsWith('musik-')) this.songs.set(name, data);
      }
      return await this.ctx.decodeAudioData(data.slice(0)); // decoding empties the buffer it is given
    } catch { this.failed.add(name); console.warn(`[suara] ${name} gagal dimuat`); return null; }
  }
  music(wanted: Music[]) {
    if (wanted.join() === this.wanted.join()) return;
    this.wanted = wanted; void this.updateMusic();
  }
  /** Only the current track stays decoded: a two-minute loop takes tens of megabytes. */
  private async updateMusic(): Promise<void> {
    if (!this.ctx) return;
    const ctx = this.ctx, next = this.wanted.find(n => this.files.has(n) && !this.failed.has(n)) ?? null;
    if (next === this.track) return;
    this.track = next;
    const fade = () => { const old = this.playing; this.playing = null; if (old) { old.gain.gain.setTargetAtTime(0, ctx.currentTime, FADE / 3); old.source.stop(ctx.currentTime + FADE * 2); } };
    if (!next) return fade();
    const recording = await this.load(next); // the old track keeps playing meanwhile
    if (this.track !== next) return; // the scene changed while loading
    if (!recording) { this.track = null; return this.updateMusic(); }
    fade();
    const loop = seamless(Array.from({ length: recording.numberOfChannels }, (_, i) => recording.getChannelData(i)), recording.sampleRate);
    const buffer = ctx.createBuffer(loop.channels.length, loop.channels[0].length, recording.sampleRate);
    loop.channels.forEach((data, i) => buffer.copyToChannel(data as Float32Array<ArrayBuffer>, i));
    const source = ctx.createBufferSource(), gain = ctx.createGain();
    source.buffer = buffer; source.loop = true; source.loopStart = loop.loopStart; source.loopEnd = loop.loopEnd;
    gain.gain.setValueAtTime(0, ctx.currentTime); gain.gain.linearRampToValueAtTime(1, ctx.currentTime + FADE);
    source.connect(gain).connect(this.duck!); source.start(); this.playing = { source, gain };
    this.remember(`file:${next}`);
  }
  private remember(entry: string) { this.history.push(entry); if (this.history.length > 200) this.history.shift(); }
  private sample(buffer: AudioBuffer, volume = 1, loop = false, lead?: number) {
    const source = this.ctx!.createBufferSource(), gain = this.ctx!.createGain();
    const level = this.evened.get(buffer);
    source.buffer = buffer; source.loop = loop; gain.gain.value = volume * (level?.gain ?? 1);
    source.connect(gain).connect(this.bus!.sfx); const begin = loop ? 0 : level?.start ?? 0;
    // With a lead, the recording ends exactly that many seconds from now: cut at the front or started later.
    if (lead === undefined) source.start(0, begin); else source.start(this.ctx!.currentTime + Math.max(0, lead - buffer.duration), Math.max(0, buffer.duration - lead));
    return source;
  }
  /** Ticking under the duel dial. Called every frame, so it follows pauses and early locks by itself. */
  duelClock(running: boolean, left = 0) {
    const ready = running && !this.muted && this.ctx?.state === 'running', buffer = this.buffers.get(DUEL_LOOP);
    if (!ready) { if (!running) { this.clock?.stop(); this.clock = null; this.lastTick = -1; } return; }
    if (buffer) { if (!this.clock) { this.clock = this.sample(buffer, 1, true); this.remember(`file:${DUEL_LOOP}`); } return; }
    const tick = Math.ceil(left * 2); if (tick === this.lastTick) return;
    this.lastTick = tick; this.tone(tick % 2 ? 760 : 980, 0, .05, .2, 'square'); this.remember(`synth:${DUEL_LOOP}`);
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
  play(sound: Sound, heat = 1, lead?: number) {
    if (this.muted || !this.ctx || !this.master || this.ctx.state !== 'running') return;
    if (this.playing && ['betray', 'night', 'capture', 'impact'].includes(sound)) {
      const t = this.ctx.currentTime, hold = sound === 'betray' || sound === 'night' ? 2 : .4, level = this.duck!.gain;
      level.cancelScheduledValues(t); level.setTargetAtTime(.3, t, .03); level.setTargetAtTime(1, t + hold, .3);
    }
    const name = SOUND_FILES[sound], buffer = this.buffers.get(name);
    this.remember(`${buffer ? 'file' : 'synth'}:${name}`);
    // Quiet openings of several regions at once pass heat 0 and stay softer.
    if (buffer) { this.sample(buffer, sound === 'impact' ? .6 + heat * .13 : 1, false, lead); return; }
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
      case 'bluff': [523, 440, 554, 466, 587, 740].forEach((f, i) => this.tone(f, i * .09, .1, .28, 'square', f * 1.12)); break;
      case 'news': this.hiss(0, .22, .2, 5200, 1400); [392, 523, 494, 587].forEach((f, i) => this.tone(f, .18 + i * .13, .24, .24)); break;
      case 'hurry': this.tone(880, 0, .07, .26, 'square'); break;
      case 'lock': this.tone(240, 0, .1, .5, 'sine', 120); this.tone(1240, 0, .05, .2, 'square'); break;
      case 'night': this.tone(82, 0, 1.4, .5, 'sawtooth', 78); this.tone(123, .2, 1.3, .3, 'triangle', 117); break;
      case 'win': [392, 392, 523, 659, 784].forEach((f, i) => this.tone(f, i * .14, .34, .36)); break;
      case 'lose': [392, 349, 311, 196].forEach((f, i) => this.tone(f, i * .2, .42, .34)); break;
    }
  }
}
