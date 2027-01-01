import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { soundLibrary } from '../src/audio';
import { buildPack } from '../src/pack';

const folder = 'src/assets/audio/';
const { library, unknown } = soundLibrary(Object.fromEntries(readdirSync(folder).filter(f => /\.(webm|ogg|m4a|mp3|wav)$/.test(f)).map(f => [folder + f, folder + f])));
if (unknown.length) console.warn(`Nama tidak dikenal, diabaikan: ${unknown.join(', ')}`);
if (!library.size) throw new Error(`Tidak ada berkas audio di ${folder}; paket lama dibiarkan.`);
// Effects first: they are fetched at the start, songs only when needed.
const names = [...library.keys()].sort((a, b) => Number(a.startsWith('musik-')) - Number(b.startsWith('musik-')) || a.localeCompare(b));
const { pack, index } = buildPack(names.map(name => [name, readFileSync(library.get(name)!)]));
writeFileSync('src/assets/suara.pak', pack); writeFileSync('src/assets/suara.json', JSON.stringify(index, null, 2) + '\n');
console.log(`suara.pak: ${names.length} rekaman, ${(pack.length / 1e6).toFixed(1)} MB`);
