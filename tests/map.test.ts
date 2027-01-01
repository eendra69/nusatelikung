import { readFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import { describe, expect, it } from 'vitest';
import { TERRITORIES } from '../src/core/data';
import { BOARD_D, BOARD_W, PLACES, toBoard } from '../src/geo';

const ids = PNG.sync.read(readFileSync('src/assets/map/ids.png'));
const idAt = (lon: number, lat: number) => { const [x, z] = toBoard(lon, lat), u = Math.floor((x / BOARD_W + .5) * ids.width), v = Math.floor((z / BOARD_D + .5) * ids.height); return ids.data[(v * ids.width + u) * 4] - 1; };
describe('peta relief', () => {
  it('setiap bendera berdiri di wilayahnya sendiri', () => { expect(PLACES).toHaveLength(TERRITORIES.length); PLACES.forEach((p, id) => expect(idAt(...p.flag), TERRITORIES[id].name).toBe(id)); });
  it('setiap wilayah cukup luas untuk diklik', () => { const n = new Map<number, number>(); for (let i = 0; i < ids.data.length; i += 4) n.set(ids.data[i], (n.get(ids.data[i]) ?? 0) + 1); for (const t of TERRITORIES) expect(n.get(t.id + 1) ?? 0, t.name).toBeGreaterThan(4000); });
  it('kota acuan jatuh di wilayah yang benar', () => {
    const towns: [number, number, string][] = [[95.4, 5.4, 'Aceh'], [101.4, .5, 'Riau–Kepri'], [104.7, -3.0, 'Sumatra Selatan'], [107.6, -6.9, 'Jawa Barat'], [110.4, -7.1, 'Jawa Tengah'], [112.6, -7.4, 'Jawa Timur'], [115.2, -8.5, 'Bali–Lombok'], [109.4, 0, 'Kalimantan Barat'], [116.9, -1.1, 'Kalimantan Timur'], [119.6, -5.1, 'Sulawesi Selatan'], [124.8, 1.35, 'Sulawesi Utara'], [121.7, -8.7, 'NTT'], [133.9, -1.2, 'Papua Barat'], [136.9, -4.4, 'Papua Tengah'], [140.3, -8.3, 'Papua Selatan']];
    for (const [lon, lat, name] of towns) expect(TERRITORIES[idAt(lon, lat)]?.name, name).toBe(name);
  });
});
