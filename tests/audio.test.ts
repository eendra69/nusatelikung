import { readFileSync } from 'node:fs';
import { afterEach, expect, test, vi } from 'vitest';
import { buildPack, fetchSlice, mask } from '../src/pack';
import { DUEL_LOOP, MUSIC, SOUND_FILES, evenOut, musicFor, seamless, soundLibrary } from '../src/audio';

test('musik mengikuti fase, dengan malam terakhir di ronde 6 dan hening saat hasil akhir', () => {
  expect(musicFor('menu', 0)[0]).toBe('musik-menu');
  expect(musicFor('nego', 2)).toEqual(['musik-strategi']);
  expect(musicFor('reveal', 2)[0]).toBe('musik-pertempuran');
  expect(musicFor('duel', 6)[0]).toBe('musik-pertempuran');
  expect(musicFor('place', 6)).toEqual(['musik-malam-terakhir', 'musik-strategi']);
  expect(musicFor('finished', 6)).toEqual([]);
});
test('berkas dikenali dari nama, format lebih kecil didahulukan, nama asing dilaporkan', () => {
  const { library, unknown } = soundLibrary({ './a/sfx-rebut.wav': 'w', './a/sfx-rebut.mp3': 'm', './a/musik-menu.ogg': 'o', './a/Rebut.wav': 'x' });
  expect(library.get('sfx-rebut')).toBe('m');
  expect(library.get('musik-menu')).toBe('o');
  expect(unknown).toEqual(['Rebut']);
});
test('setiap nama berkas unik dan tercatat di panduan folder', () => {
  const names = [...Object.values(SOUND_FILES), DUEL_LOOP, ...MUSIC], guide = readFileSync('src/assets/audio/README.md', 'utf8');
  expect(new Set(names).size).toBe(names.length);
  for (const name of names) expect(guide).toContain(`\`${name}\``);
});
test('kekerasan disamakan tanpa pecah, dan hening di awal dilewati', () => {
  const tone = (volume: number, silence = 0) => Float32Array.from({ length: 8000 }, (_, i) => i < silence ? 0 : Math.sin(i / 3) * volume);
  const out = (data: Float32Array) => { const e = evenOut([data], 8000); return e.loudness + 20 * Math.log10(e.gain); };
  expect(out(tone(.9))).toBeCloseTo(-15, 1);
  expect(out(tone(.1))).toBeCloseTo(-15, 1);
  const click = new Float32Array(8000); click[10] = .9;
  expect(.9 * evenOut([click], 8000).gain).toBeLessThanOrEqual(.981);
  expect(evenOut([tone(.5, 800)], 8000).start).toBeCloseTo(.1, 2);
  expect(evenOut([new Float32Array(100)], 8000).gain).toBe(1);
});
test('akhir lagu yang memudar ditumpuk ke pembukaan supaya loop tanpa jeda', () => {
  const rate = 1000, song = Float32Array.from({ length: 10000 }, (_, i) => i < 8000 ? .5 : .5 * Math.exp(-(i - 8000) / 150)), loop = seamless([song], rate);
  expect(loop.loopEnd).toBe(10); expect(loop.loopStart).toBeGreaterThan(1); expect(loop.loopStart).toBeLessThan(2);
  const body = 10000 - loop.loopStart * rate;
  expect(loop.channels[0][0]).toBe(.5);
  expect(loop.channels[0][body + 10]).toBeCloseTo(.5 + song[body + 10], 5);
  const flat = new Float32Array(5000).fill(.3); expect(seamless([flat], rate)).toMatchObject({ loopStart: 0, loopEnd: 5 });
});

afterEach(() => vi.unstubAllGlobals());
test('paket memuat kembali tiap rekaman, dengan atau tanpa dukungan potongan dari server', async () => {
  const a = Uint8Array.from({ length: 700 }, (_, i) => i % 251), b = Uint8Array.from({ length: 90 }, (_, i) => 255 - i), { pack, index } = buildPack([['a', a], ['b', b]]);
  for (const partial of [true, false]) {
    vi.stubGlobal('fetch', async (_: string, init: RequestInit) => { const [from, to] = (init.headers as Record<string, string>).Range.slice(6).split('-').map(Number); return partial ? new Response(pack.slice(from, to + 1), { status: 206 }) : new Response(pack.slice()); });
    expect(await fetchSlice('x', index.a)).toEqual(a); expect(await fetchSlice('x', index.b)).toEqual(b);
  }
  vi.stubGlobal('fetch', async () => new Response(pack.slice(0, 5), { status: 206 }));
  await expect(fetchSlice('x', index.a)).rejects.toThrow('tidak lengkap');
});
test('paket di repo lengkap: indeks cocok, nama dikenal, dan setiap rekaman adalah MP3', () => {
  const pack = new Uint8Array(readFileSync('src/assets/suara.pak')), index = JSON.parse(readFileSync('src/assets/suara.json', 'utf8')) as Record<string, [number, number]>;
  const size = new DataView(pack.buffer).getUint32(4, true);
  expect(JSON.parse(new TextDecoder().decode(pack.slice(8, 8 + size)))).toEqual(index);
  const known = new Set<string>([...Object.values(SOUND_FILES), DUEL_LOOP, ...MUSIC]); let end = 8 + size;
  for (const [name, [offset, length]] of Object.entries(index)) {
    expect(known.has(name)).toBe(true); expect(offset).toBe(end); end += length;
    expect(new TextDecoder('latin1').decode(mask(pack.slice(offset, offset + 3), offset))).toBe('ID3');
    expect(new TextDecoder('latin1').decode(pack.slice(offset, offset + 3))).not.toBe('ID3');
  }
  expect(end).toBe(pack.length);
  for (const name of ['musik-strategi', 'musik-pertempuran', 'musik-malam-terakhir']) expect(index[name]).toBeDefined();
});
test('rekaman lepas tidak ikut ke repo', () => { expect(readFileSync('src/assets/audio/.gitignore', 'utf8')).toMatch(/^\*\.mp3$/m); });
