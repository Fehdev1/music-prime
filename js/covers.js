// Capas automáticas: traços "prime" com alturas e cores próprias de cada música.
const PALETTES = [
  ['#1F4D3A', '#A9D8B0', '#E4F0C2'], ['#2C6E4F', '#CDEBC4', '#123024'], ['#8FB98B', '#1E3D2C', '#F0F4D9'],
  ['#16332B', '#6FA98A', '#C9F07A'], ['#C8D8AE', '#3F6B4C', '#17352A'], ['#3E5B57', '#B9D3C8', '#E8E3C4'],
  ['#D9D6BC', '#5C7F62', '#24453A'], ['#24524F', '#9CCBBE', '#D8E8A0'],
];
function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
export function coverSvg(seed) {
  let h = hash(seed);
  const rnd = () => ((h = Math.imul(h ^ (h >>> 15), 2246822519) + 0x9e3779b9 >>> 0) >>> 8) / 2 ** 24;
  const [bg, a, b] = PALETTES[h % PALETTES.length];
  const n = 4 + Math.floor(rnd() * 3), gap = 100 / n, solo = Math.floor(rnd() * n);
  let bars = '';
  for (let i = 0; i < n; i++) {
    const tall = 22 + rnd() * 58, x = gap * (i + 0.5) - 8;
    bars += `<line x1="${x.toFixed(1)}" y1="112" x2="${(x + (tall + 12) * 0.26).toFixed(1)}" y2="${(100 - tall).toFixed(1)}" stroke="${i === solo ? b : a}" stroke-width="${(gap * 0.56).toFixed(1)}" stroke-linecap="round"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="${bg}"/>${bars}</svg>`;
}
const urls = new Map();
export function coverUrl(track) {
  if (track.kind === 'yt') return `https://i.ytimg.com/vi/${track.ytId}/mqdefault.jpg`;
  const key = track.id;
  if (!urls.has(key)) urls.set(key, track.cover instanceof Blob
    ? URL.createObjectURL(track.cover) : seedUrl(track.id));
  return urls.get(key);
}
export const seedUrl = (seed) => `data:image/svg+xml,${encodeURIComponent(coverSvg(seed))}`;
export function forgetCover(id) {
  const u = urls.get(id);
  if (u?.startsWith('blob:')) URL.revokeObjectURL(u);
  urls.delete(id);
}
