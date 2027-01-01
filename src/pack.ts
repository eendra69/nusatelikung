/**
 * All recordings travel in one game data file, src/assets/suara.pak, made by `npm run pack:audio`.
 * Layout: "NTSP", index length (uint32, little endian), JSON index { name: [offset, size] }, then the recordings, masked.
 * The index is also written to suara.json so the game can ask for one recording at a time.
 */
export type Slice = readonly [offset: number, size: number];
const MAGIC = 'NTSP';
/** Masks or unmasks in place. `offset` is the position in the pack. This keeps the file from being a playable song; it is not encryption. */
export function mask(data: Uint8Array, offset: number) {
  for (let i = 0; i < data.length; i++) { const at = offset + i; data[i] ^= (at * 167 + (at >>> 8) * 59 + 91) & 255; }
  return data;
}
export function buildPack(items: [name: string, data: Uint8Array][]) {
  // Offsets depend on the length of the index, which depends on the offsets: settle it by repeating.
  let index: Record<string, Slice> = {}, head = new Uint8Array();
  for (let size = -1; size !== head.length;) {
    size = head.length; let at = 8 + size; index = {};
    for (const [name, data] of items) { index[name] = [at, data.length]; at += data.length; }
    head = new TextEncoder().encode(JSON.stringify(index));
  }
  const pack = new Uint8Array(8 + head.length + items.reduce((sum, [, data]) => sum + data.length, 0));
  pack.set(new TextEncoder().encode(MAGIC)); new DataView(pack.buffer).setUint32(4, head.length, true); pack.set(head, 8);
  for (const [name, data] of items) pack.set(mask(data.slice(), index[name][0]), index[name][0]);
  return { pack, index };
}
/** Downloads one recording. Servers that ignore the range send the whole pack, which works too. */
export async function fetchSlice(url: string, [offset, size]: Slice) {
  const reply = await fetch(url, { headers: { Range: `bytes=${offset}-${offset + size - 1}` } });
  if (!reply.ok) throw new Error(String(reply.status));
  const body = new Uint8Array(await reply.arrayBuffer()), data = reply.status === 206 ? body : body.slice(offset, offset + size);
  if (data.length !== size) throw new Error('potongan tidak lengkap');
  return mask(data, offset);
}
