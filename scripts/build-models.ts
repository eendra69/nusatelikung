/** Runs the Blender script that makes the board pieces: npm run build:models [-- name ...] */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';

const blender = process.env.BLENDER ?? 'D:/tools/blender/blender-5.3.1-windows-x64/blender.exe';
if (!existsSync(blender)) { console.error(`Blender tidak ditemukan di ${blender}. Atur variabel BLENDER ke blender.exe.`); process.exit(1); }
const run = spawnSync(blender, ['-b', '--factory-startup', '-noaudio', '--python-exit-code', '1', '--python', 'tools/blender/build.py', '--', ...process.argv.slice(2)], { encoding: 'utf8' });
const lines = `${run.stdout}\n${run.stderr}`.split(/\r?\n/);
console.log((run.status ? lines.slice(-25) : lines.filter(l => /^(MODEL|CPU)/.test(l))).join('\n'));
process.exit(run.status ?? 1);
