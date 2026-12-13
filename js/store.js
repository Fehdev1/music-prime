// Biblioteca salva neste aparelho (IndexedDB).
import { youtubeId, youtubeUrl, nameFromFile, isVideo } from './links.js';
import { readTags } from './id3.js';
import { forgetCover } from './covers.js';

const DEFAULTS = {
  name: '', theme: 'verde', volume: 1, watch: true, folder: null, folderSeen: [],
  site: 'https://www.clipto.com/pt/media-downloader/youtube-downloader',
};
export const state = { tracks: new Map(), playlists: new Map(), settings: { ...DEFAULTS } };
let db;

const done = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const table = (name, mode = 'readonly') => db.transaction(name, mode).objectStore(name);
const save = (name, value, key) => done(table(name, 'readwrite').put(value, key));
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(9)), (b) => b.toString(36).padStart(2, '0')).join('');

export async function load() {
  const req = indexedDB.open('music-prime', 1);
  req.onupgradeneeded = () => {
    const d = req.result;
    d.createObjectStore('tracks', { keyPath: 'id' });
    d.createObjectStore('playlists', { keyPath: 'id' });
    d.createObjectStore('files');
    d.createObjectStore('settings');
  };
  db = await done(req);
  for (const t of await done(table('tracks').getAll())) state.tracks.set(t.id, t);
  for (const p of await done(table('playlists').getAll())) state.playlists.set(p.id, p);
  for (const k of await done(table('settings').getAllKeys())) state.settings[k] = await done(table('settings').get(k));
  if (!['verde', 'grafite', 'claro'].includes(state.settings.theme)) state.settings.theme = DEFAULTS.theme;
}
export const setSetting = (key, value) => { state.settings[key] = value; return save('settings', value, key); };

export const allTracks = () => [...state.tracks.values()].sort((a, b) => b.addedAt - a.addedAt);
export const favorites = () => allTracks().filter((t) => t.fav);
export const recents = () => allTracks().filter((t) => t.lastPlayed).sort((a, b) => b.lastPlayed - a.lastPlayed);
export const mostPlayed = () => allTracks().filter((t) => t.plays).sort((a, b) => b.plays - a.plays).slice(0, 30);
export const playlists = () => [...state.playlists.values()].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
export const playlistTracks = (p) => p.items.map((id) => state.tracks.get(id)).filter(Boolean);
export const getFile = (id) => done(table('files').get(id));

const plain = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
export function search(query, list = allTracks()) {
  const words = plain(query).split(/\s+/).filter(Boolean);
  return list.filter((t) => { const h = plain(`${t.title} ${t.artist}`); return words.every((w) => h.includes(w)); });
}

export async function updateTrack(id, patch) {
  const t = state.tracks.get(id);
  if (!t) return null;
  Object.assign(t, patch);
  await save('tracks', t);
  return t;
}
const base = (extra) => ({ id: newId(), title: '', artist: '', duration: 0, fav: false, plays: 0, lastPlayed: 0, addedAt: Date.now(), ...extra });

/** Título e canal do vídeo, pelo serviço oficial oEmbed. */
async function youtubeInfo(url) {
  try {
    const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`, { signal: AbortSignal.timeout(6000) });
    if (!r.ok) return {};
    const j = await r.json();
    return { title: j.title, artist: j.author_name };
  } catch { return {}; }
}
export async function addYoutube(link) {
  const ytId = youtubeId(link);
  if (!ytId) return null;
  const old = allTracks().find((t) => t.ytId === ytId);
  if (old) return { track: old, existed: true };
  const info = await youtubeInfo(youtubeUrl(ytId));
  const track = base({ kind: 'yt', ytId, title: info.title || 'Vídeo do YouTube', artist: info.artist || '', untitled: !info.title });
  state.tracks.set(track.id, track);
  await save('tracks', track);
  return { track, existed: false };
}
/** Traz uma playlist do YouTube. Se ela já foi importada, só acrescenta o que for novo. */
export async function importYoutubeList(listId, videoIds, onProgress) {
  const tracks = new Array(videoIds.length);
  let next = 0, ready = 0;
  const worker = async () => {
    while (next < videoIds.length) {
      const i = next++;
      tracks[i] = (await addYoutube(youtubeUrl(videoIds[i])))?.track;
      onProgress(++ready, videoIds.length);
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
  const ids = tracks.filter(Boolean).map((t) => t.id);
  let p = playlists().find((x) => x.source === listId);
  if (!p) {
    const { title } = await youtubeInfo(`https://www.youtube.com/playlist?list=${listId}`);
    p = await createPlaylist(title || 'Playlist do YouTube');
  }
  await setPlaylist(p.id, { source: listId, items: [...new Set([...p.items, ...ids])] });
  return p;
}
/** Duração do arquivo, ou 0 se o navegador não souber dizer. */
function probe(file) {
  return new Promise((ok) => {
    const a = new Audio(), url = URL.createObjectURL(file);
    const end = (d) => { clearTimeout(timer); a.removeAttribute('src'); URL.revokeObjectURL(url); ok(Number.isFinite(d) ? d : 0); };
    const timer = setTimeout(end, 3000, 0);
    a.preload = 'metadata';
    a.onloadedmetadata = () => end(a.duration);
    a.onerror = () => end(0);
    a.src = url;
  });
}
export async function addFile(file) {
  const old = allTracks().find((t) => t.kind === 'file' && t.fileName === file.name && t.size === file.size);
  if (old) return { track: old, existed: true };
  const tags = await readTags(file), name = nameFromFile(file.name);
  const track = base({
    kind: 'file', duration: await probe(file), fileName: file.name, size: file.size, video: isVideo(file),
    title: tags.title || name.title, artist: tags.artist || (tags.title ? '' : name.artist),
    cover: tags.picture ? new Blob([tags.picture.data], { type: tags.picture.mime }) : null,
  });
  // Copia os bytes: o arquivo original pode ser movido ou apagado depois.
  const copy = new Blob([await file.arrayBuffer()], { type: file.type || (track.video ? 'video/mp4' : 'audio/mpeg') });
  const tx = db.transaction(['tracks', 'files'], 'readwrite');
  tx.objectStore('files').put(copy, track.id);
  tx.objectStore('tracks').put(track);
  await new Promise((ok, no) => { tx.oncomplete = ok; tx.onerror = tx.onabort = () => no(tx.error); });
  state.tracks.set(track.id, track);
  navigator.storage?.persist?.().catch(() => {});
  return { track, existed: false };
}
export async function removeTrack(id) {
  state.tracks.delete(id);
  forgetCover(id);
  for (const p of state.playlists.values()) if (p.items.includes(id)) await setPlaylist(p.id, { items: p.items.filter((x) => x !== id) });
  await done(table('tracks', 'readwrite').delete(id));
  await done(table('files', 'readwrite').delete(id));
}
export async function createPlaylist(name) {
  const p = { id: newId(), name, items: [], createdAt: Date.now() };
  state.playlists.set(p.id, p);
  await save('playlists', p);
  return p;
}
export async function setPlaylist(id, patch) {
  const p = Object.assign(state.playlists.get(id), patch);
  await save('playlists', p);
}
export async function addToPlaylist(id, trackId) {
  const p = state.playlists.get(id);
  if (!p || p.items.includes(trackId)) return false;
  await setPlaylist(id, { items: [...p.items, trackId] });
  return true;
}
export async function removePlaylist(id) {
  state.playlists.delete(id);
  await done(table('playlists', 'readwrite').delete(id));
}
