const ID = /^[\w-]{11}$/;

/** Devolve o ID do vídeo de um link do YouTube, ou null. */
export function youtubeId(text) {
  let url;
  const raw = String(text ?? '').trim();
  try { url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`); } catch { return null; }
  const host = url.hostname.toLowerCase().replace(/^(www|m|music)\./, '');
  let id = null;
  if (host === 'youtu.be') id = url.pathname.split('/')[1];
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    const [, kind, value] = url.pathname.split('/');
    id = kind === 'watch' ? url.searchParams.get('v')
      : ['shorts', 'embed', 'live', 'v'].includes(kind) ? value : null;
  }
  return id && ID.test(id) ? id : null;
}

/** Devolve o ID de um link de playlist (youtube.com/playlist?list=…), ou null. */
export function youtubePlaylistId(text) {
  try {
    const raw = String(text ?? '').trim(), url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    const id = url.searchParams.get('list');
    return /^(www\.|m\.|music\.)?youtube\.com$/i.test(url.hostname) && url.pathname === '/playlist' && /^[\w-]{10,64}$/.test(id ?? '') ? id : null;
  } catch { return null; }
}

export const youtubeUrl = (id) => `https://www.youtube.com/watch?v=${id}`;

/** Só aceita endereços http(s). */
export function webUrl(text) {
  try {
    const u = new URL(String(text).trim());
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null;
  } catch { return null; }
}

/** "Artista - Título.mp3" vira { artist, title }. */
export function nameFromFile(fileName) {
  const base = fileName.replace(/\.[^.]+$/, '').replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
  const m = base.match(/^(.+?)\s+[-–—]\s+(.+)$/);
  return m ? { artist: m[1], title: m[2] } : { artist: '', title: base || fileName };
}

const MEDIA = /\.(mp3|m4a|aac|ogg|oga|opus|wav|flac|mp4|m4v|webm|mov)$/i;
const VIDEO = /\.(mp4|m4v|webm|mov)$/i;
export const isMedia = (f) => /^(audio|video)\//.test(f.type) || MEDIA.test(f.name);
export const isVideo = (f) => f.type ? f.type.startsWith('video/') : VIDEO.test(f.name);

export function clock(s) {
  if (!Number.isFinite(s) || s < 0) return '0:00';
  s = Math.floor(s);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`;
}
