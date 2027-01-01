import * as THREE from 'three';
import type { Owner } from './core/types';

/** Pictures placed in src/assets/ui are picked up by file name; anything missing falls back to symbols. */
const files = import.meta.glob<string>('./assets/ui/*.webp', { eager: true, query: '?url', import: 'default' });
const urls = new Map(Object.entries(files).map(([path, url]) => [path.split('/').pop()!.replace('.webp', ''), url]));
const SLUG: Record<Owner, string> = { as: 'koalisi-utara', china: 'perlawanan', rusia: 'konsorsium', aus: 'koalisi-selatan', indonesia: 'indonesia' };
const OWNERS = Object.keys(SLUG) as Owner[], textures = new Map<string, THREE.Texture>();

/** Faction emblem for HTML, or the plain symbol. Decorative: the faction name always stands next to it. */
export const emblem = (owner: Owner, symbol: string) => { const url = urls.get(`lambang-${SLUG[owner]}`); return url ? `<img class="emblem" src="${url}" alt="" draggable="false">` : symbol; };
export const artUrl = (name: string) => urls.get(name);
/** Any picture by file name, or the fallback when it is missing. */
export const picture = (name: string, cls: string, symbol = '') => { const url = urls.get(name); return url ? `<img class="${cls}" src="${url}" alt="" decoding="sync" draggable="false">` : symbol; };
/** Logistik, Dana, Intel or Pelabuhan. The word stays in the label, its tooltip and its accessible name. */
export const mapIcon = (what: string, symbol = '') => picture(`ikon-${what.toLowerCase()}`, 'map-icon', symbol);
export const abilityIcon = (owner: Owner, symbol: string) => picture(`kemampuan-${SLUG[owner]}`, 'ability-icon', symbol);
export const emblemTexture = (owner: Owner) => textures.get(`lambang-${SLUG[owner]}`) ?? null;
/** One picture per faction, so a token's back can never hint at its value. */
export const backTexture = (owner: Owner) => textures.get(`punggung-${SLUG[owner]}`) ?? null;

export const artReady = Promise.all(OWNERS.flatMap(o => [`lambang-${SLUG[o]}`, `punggung-${SLUG[o]}`]).map(async name => {
  const url = urls.get(name); if (!url) return;
  try { const t = await new THREE.TextureLoader().loadAsync(url); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 4; textures.set(name, t); }
  catch { console.warn(`[gambar] ${name}.webp gagal dimuat, memakai simbol`); }
}));
