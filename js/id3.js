// Leitura mínima de ID3v2.3/2.4: título, artista e capa.
const syncsafe = (b, o) => (b[o] << 21) | (b[o + 1] << 14) | (b[o + 2] << 7) | b[o + 3];
const big = (b, o) => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;

function text(bytes) {
  const enc = ['windows-1252', 'utf-16', 'utf-16be', 'utf-8'][bytes[0]] ?? 'utf-8';
  return new TextDecoder(enc).decode(bytes.subarray(1)).split('\0')[0].trim();
}
function picture(b) {
  const wide = b[0] === 1 || b[0] === 2;
  let p = b.indexOf(0, 1);
  if (p < 0) return null;
  const mime = new TextDecoder().decode(b.subarray(1, p));
  if (!/^image\/(jpeg|jpg|png|webp|gif)$/i.test(mime)) return null;
  p += 2; // fim do mime + tipo da imagem
  if (wide) { while (p + 1 < b.length && (b[p] || b[p + 1])) p += 2; p += 2; }
  else { while (p < b.length && b[p]) p++; p++; }
  return p < b.length ? { mime, data: b.slice(p) } : null;
}
export function parseId3(b) {
  const out = {};
  if (b.length < 10 || b[0] !== 0x49 || b[1] !== 0x44 || b[2] !== 0x33) return out;
  const major = b[3];
  if ((major !== 3 && major !== 4) || b[5] & 0x80) return out; // unsync é raro: ignora
  const end = Math.min(b.length, 10 + syncsafe(b, 6));
  let p = 10;
  if (b[5] & 0x40) p += major === 4 ? syncsafe(b, 10) : big(b, 10) + 4;
  while (p + 10 <= end && b[p]) {
    const id = String.fromCharCode(b[p], b[p + 1], b[p + 2], b[p + 3]);
    const size = major === 4 ? syncsafe(b, p + 4) : big(b, p + 4);
    const body = b.subarray(p + 10, p + 10 + size);
    if (!size || p + 10 + size > end) break;
    if (id === 'TIT2') out.title = text(body);
    else if (id === 'TPE1') out.artist = text(body);
    else if (id === 'APIC' && !out.picture) out.picture = picture(body) ?? undefined;
    p += 10 + size;
  }
  return out;
}
export async function readTags(file) {
  try {
    const head = new Uint8Array(await file.slice(0, 10).arrayBuffer());
    if (head[0] !== 0x49 || head[1] !== 0x44) return {};
    return parseId3(new Uint8Array(await file.slice(0, 10 + syncsafe(head, 6)).arrayBuffer()));
  } catch { return {}; }
}
