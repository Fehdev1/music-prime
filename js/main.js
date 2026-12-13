import { icon, primes } from './icons.js';
import { coverUrl } from './covers.js';
import { clock, isMedia, webUrl, youtubeId, youtubePlaylistId, youtubeUrl } from './links.js';
import { Player } from './player.js';
import { startGlass } from './glass.js';
import * as store from './store.js';
import * as ui from './views.js';

const { state } = store, { esc } = ui;
const $ = (id) => document.getElementById(id);
const each = (sel, fn) => document.querySelectorAll(sel).forEach(fn);
const wide = matchMedia('(min-width: 1180px)');
const phone = matchMedia('(max-width: 759px), (max-width: 1179px) and (max-height: 500px)');
const route = () => decodeURIComponent(location.hash.slice(1)) || 'inicio';
let sheet = false, player;

/* ---------- estrutura fixa ---------- */
const link = (to, ic, label) => `<a href="#${to}">${icon(ic)}<span>${label}</span></a>`;
const controls = `<div class="controls">
  <button class="ib" data-act="shuffle" data-bind="shuffle" aria-label="Aleatório">${icon('shuffle')}</button>
  <button class="ib" data-act="prev" aria-label="Anterior">${icon('prev')}</button>
  <button class="playbtn" data-act="toggle" data-bind="toggle" aria-label="Tocar"></button>
  <button class="ib" data-act="next" aria-label="Próxima">${icon('next')}</button>
  <button class="ib" data-act="repeat" data-bind="repeat">${icon('repeat')}<b>1</b></button></div>`;
const seek = `<div class="seek"><span data-bind="now">0:00</span><input type="range" min="0" max="1000" value="0" data-bind="seek" aria-label="Posição da música"><span data-bind="total">0:00</span></div>`;

function shell() {
  $('side').innerHTML = `<a class="brand" href="#inicio">${primes}<span>Music Prime</span></a>
    ${link('inicio', 'home', 'Início')}${link('buscar', 'search', 'Buscar')}${link('biblioteca', 'library', 'Biblioteca')}${link('favoritas', 'heart', 'Favoritas')}${link('adicionar', 'plus', 'Adicionar')}
    <div class="side-head"><h2>Playlists</h2><button class="ib" data-act="new-playlist" aria-label="Nova playlist">${icon('plus')}</button></div>
    <div class="side-list" id="side-list"></div>${link('ajustes', 'settings', 'Ajustes')}`;
  $('tabs').innerHTML = link('inicio', 'home', 'Início') + link('buscar', 'search', 'Buscar') + link('adicionar', 'plus', 'Adicionar') + link('biblioteca', 'library', 'Biblioteca') + link('ajustes', 'settings', 'Ajustes');
  $('bar').innerHTML = `<button class="bar-track" data-act="sheet" aria-label="Abrir player"><img class="cover" data-bind="cover" alt=""><span class="names"><strong data-bind="title"></strong><span data-bind="artist"></span></span></button>
    <button class="ib heart" data-act="fav-now" data-bind="fav" aria-label="Favoritar esta música">${icon('heart')}</button>
    <div class="bar-mid">${controls}${seek}</div>
    <div class="bar-end"><button class="ib" data-act="mute" data-bind="mute" aria-label="Tirar o som"></button><input type="range" min="0" max="100" data-bind="volume" aria-label="Volume"></div>
    <button class="playbtn mini" data-act="toggle" data-bind="toggle" aria-label="Tocar"></button>`;
  $('panel').innerHTML = `<header><h2>Tocando agora</h2><button class="ib sheet-close" data-act="sheet-close" aria-label="Fechar player">${icon('down')}</button></header>
    <div class="slot"></div>
    <div class="info"><div class="title"><div class="names"><strong data-bind="title"></strong><span data-bind="artist"></span></div>
      <button class="ib" data-act="watch" data-bind="watch">${icon('video')}</button>
      <button class="ib heart" data-act="fav-now" data-bind="fav" aria-label="Favoritar esta música">${icon('heart')}</button></div>
      <div class="sheet-controls">${seek}${controls}</div>
      <h3>A seguir</h3><div class="queue" id="queue"></div></div>`;
}

/* ---------- desenho ---------- */
function render() {
  $('main').innerHTML = ui.view(route());
  $('side-list').innerHTML = ui.sidePlaylists();
  const r = route();
  each('.side a:not(.brand), .tabs a', (a) => (a.hash === `#${r}` ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  if (r === 'ajustes') usage();
  paint();
}
/** Redesenha depois de mudar a biblioteca, sem apagar o que está sendo digitado. */
function refresh() {
  const el = document.activeElement, id = $('main').contains(el) ? el.id : '';
  const q = $('q')?.value, typed = $('link')?.value;
  render();
  if (q && $('q')) { $('q').value = q; $('results').innerHTML = ui.results(q); paint(); }
  if (typed && $('link')) $('link').value = typed;
  if (id) $(id)?.focus({ preventScroll: true });
}
async function usage() {
  const e = await navigator.storage?.estimate?.(), el = $('usage');
  if (!el) return;
  const n = store.allTracks().filter((t) => t.kind === 'file').length, mb = (e?.usage ?? 0) / 1048576;
  el.textContent = `${n === 1 ? '1 arquivo salvo' : `${n} arquivos salvos`} neste aparelho, usando ${mb < 1 ? 'menos de 1' : Math.round(mb)} MB. Apagar os dados do navegador também apaga suas músicas.`;
}
const bind = (key, fn) => each(`[data-bind="${key}"]`, fn);
let queueKey = null;

/** Reflete o estado do player em tudo que mostra "tocando". */
function paint() {
  const t = player.track, on = player.status === 'playing', q = player.queue, b = document.body.dataset;
  b.source = !t ? 'none' : t.kind === 'yt' ? 'yt' : player.showsVideo ? 'video' : 'audio';
  b.status = player.status;
  b.sheet = String(sheet);
  bind('title', (e) => { e.textContent = t?.title ?? 'Nada tocando ainda'; });
  bind('artist', (e) => { e.textContent = t ? t.artist || (t.kind === 'yt' ? 'YouTube' : 'Arquivo do aparelho') : 'Escolha uma música para começar'; });
  bind('cover', (e) => { const u = t ? coverUrl(t) : 'icons/icon-192.png'; if (e.getAttribute('src') !== u) e.src = u; });
  bind('toggle', (e) => { e.innerHTML = icon(on ? 'pause' : 'play'); e.setAttribute('aria-label', on ? 'Pausar' : 'Tocar'); e.disabled = !t; });
  bind('fav', (e) => { e.setAttribute('aria-pressed', Boolean(t?.fav)); e.disabled = !t; });
  bind('shuffle', (e) => e.setAttribute('aria-pressed', q.shuffle));
  bind('repeat', (e) => {
    e.dataset.mode = q.repeat;
    e.setAttribute('aria-pressed', q.repeat !== 'off');
    e.setAttribute('aria-label', { off: 'Repetir', all: 'Repetindo a fila', one: 'Repetindo esta música' }[q.repeat]);
  });
  bind('watch', (e) => { e.hidden = !t?.video; e.setAttribute('aria-pressed', state.settings.watch); e.setAttribute('aria-label', state.settings.watch ? 'Só ouvir' : 'Ver o vídeo'); });
  bind('seek', (e) => { e.disabled = !t; });
  const art = t ? coverUrl(t) : 'none';
  if ($('art').dataset.src !== art) { $('art').dataset.src = art; $('art').innerHTML = t ? `<img src="${esc(art)}" alt="">` : primes; }
  paintAura(t ? art : '');
  each('#main [data-track]', (e) => e.classList.toggle('playing', e.dataset.track === t?.id));
  const key = q.upcoming.map((id) => id + state.tracks.get(id)?.title).join();
  if (key !== queueKey) { queueKey = key; $('queue').innerHTML = ui.queueRows(q.upcoming); }
  document.title = on ? `${t.title} | Music Prime` : 'Music Prime';
  $('panel').inert = !wide.matches && !sheet;
  for (const id of ['main', 'bar', 'tabs', 'side']) $(id).inert = sheet && !wide.matches;
}
/** A capa atual tinge o fundo; duas imagens se revezam para a troca ser suave. */
let auraSrc = '';
function paintAura(src) {
  if (src === auraSrc) return;
  auraSrc = src;
  const [a, b] = $('aura').children, next = a.classList.contains('on') ? b : a, old = next === a ? b : a;
  if (!src) { old.classList.remove('on'); return; }
  next.onload = () => { if (auraSrc === src) { next.classList.add('on'); old.classList.remove('on'); } };
  next.src = src;
}
let dragging = false;
function fill(e, value, text) {
  e.value = value;
  e.style.setProperty('--p', `${(value / e.max) * 100}%`);
  if (text) e.setAttribute('aria-valuetext', text);
}
function paintTime(now, total) {
  if (dragging) return;
  bind('now', (e) => { e.textContent = clock(now); });
  bind('total', (e) => { e.textContent = clock(total); });
  bind('seek', (e) => fill(e, total ? (now / total) * 1000 : 0, `${clock(now)} de ${clock(total)}`));
}
function paintVolume() {
  const v = state.settings.volume;
  bind('volume', (e) => fill(e, v * 100));
  bind('mute', (e) => { e.innerHTML = icon(v ? 'volume' : 'mute'); e.setAttribute('aria-label', v ? 'Tirar o som' : 'Ligar o som'); });
}
let toastTimer;
function toast(text, action) {
  const el = $('toast');
  el.innerHTML = `<span>${esc(text)}</span>`;
  if (action) {
    const b = document.createElement('button');
    b.textContent = action.label;
    b.onclick = () => { el.classList.remove('show'); action.run(); };
    el.append(b);
  }
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), action ? 9000 : 4000);
}
function applyTheme() {
  document.documentElement.dataset.theme = state.settings.theme;
  document.querySelector('meta[name=theme-color]').content = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
}

/* ---------- janelas ---------- */
/** Abre a janela e devolve os dados do formulário, ou null se cancelar. */
function ask(html, { menuFor } = {}) {
  const d = $('dialog');
  d.className = menuFor ? 'menu' : '';
  d.style.cssText = '';
  d.innerHTML = `<form method="dialog">${html}</form>`;
  d.returnValue = '';
  d.showModal();
  if (menuFor && !phone.matches) {
    const a = menuFor.getBoundingClientRect(), m = d.getBoundingClientRect();
    d.style.left = `${Math.max(8, Math.min(innerWidth - m.width - 8, a.right - m.width))}px`;
    d.style.top = `${a.bottom + m.height + 8 > innerHeight ? Math.max(8, a.top - m.height) : a.bottom}px`;
  }
  return new Promise((ok) => d.addEventListener('close', () => ok(d.returnValue
    ? { value: d.returnValue, data: new FormData(d.querySelector('form')) } : null), { once: true }));
}
// O botão de confirmar vem primeiro no código para o Enter confirmar; o CSS inverte a ordem visual.
const buttons = (yes, danger) => `<div class="actions end"><button class="btn ${danger ? 'danger' : 'main'}" value="ok">${yes}</button><button class="btn" value="" formnovalidate>Cancelar</button></div>`;
const item = (value, ic, label) => `<button class="item" value="${value}">${icon(ic)}<span>${label}</span></button>`;

async function newPlaylist(trackId) {
  const r = await ask(`<h2>Nova playlist</h2><label for="pl">Nome</label><input id="pl" name="name" required maxlength="60" autocomplete="off" autofocus>${buttons('Criar playlist')}`);
  const name = r?.data.get('name').trim();
  if (!name) return;
  const p = await store.createPlaylist(name);
  if (trackId) await store.addToPlaylist(p.id, trackId);
  toast(`Playlist “${name}” criada`);
  if (trackId) refresh(); else location.hash = `playlist/${p.id}`;
}
async function pickPlaylist(trackId) {
  const list = store.playlists();
  if (!list.length) return newPlaylist(trackId);
  const r = await ask(`<h2>Adicionar à playlist</h2><div class="items">${list.map((p) => item(p.id, 'list', esc(p.name))).join('')}${item('new', 'plus', 'Nova playlist')}</div><div class="actions end"><button class="btn" value="">Cancelar</button></div>`);
  if (!r) return;
  if (r.value === 'new') return newPlaylist(trackId);
  const { name } = state.playlists.get(r.value);
  toast(await store.addToPlaylist(r.value, trackId) ? `Adicionada a “${name}”` : `Já está em “${name}”`);
  refresh();
}
async function trackMenu(button, id, playlistId) {
  const t = state.tracks.get(id);
  const r = await ask(`<p class="menu-title">${esc(t.title)}</p><div class="items">${item('next', 'queue', 'Tocar a seguir')}${item('last', 'list', 'Colocar no fim da fila')}${item('playlist', 'plus', 'Adicionar à playlist')}${playlistId ? item('out', 'close', 'Tirar desta playlist') : ''}${item('edit', 'edit', 'Editar nome')}${t.kind === 'yt' ? item('youtube', 'external', 'Abrir no YouTube') : ''}${item('delete', 'trash', 'Remover da biblioteca')}</div>`, { menuFor: button });
  switch (r?.value) {
    case 'next': case 'last': {
      if (!player.track) return player.playList([id], id);
      const soon = r.value === 'next';
      if (soon) player.queue.addNext(id); else player.queue.addLast(id);
      paint();
      return toast(soon ? 'Toca a seguir' : 'Colocada no fim da fila');
    }
    case 'playlist': return pickPlaylist(id);
    case 'out': {
      const p = state.playlists.get(playlistId);
      await store.setPlaylist(playlistId, { items: p.items.filter((x) => x !== id) });
      refresh();
      return toast(`Tirada de “${p.name}”`);
    }
    case 'edit': {
      const e = await ask(`<h2>Editar nome</h2><label for="et">Música</label><input id="et" name="title" required maxlength="200" value="${esc(t.title)}"><label for="ea">Artista</label><input id="ea" name="artist" maxlength="200" value="${esc(t.artist)}">${buttons('Salvar')}`);
      const title = e?.data.get('title').trim();
      if (!title) return;
      await store.updateTrack(id, { title, artist: e.data.get('artist').trim(), untitled: false });
      return refresh();
    }
    case 'youtube': return openSite(youtubeUrl(t.ytId));
    case 'delete': {
      const e = await ask(`<h2>Remover “${esc(t.title)}”?</h2><p>${t.kind === 'file' ? 'A cópia salva no app será apagada. O arquivo original, na sua pasta, continua lá.' : 'Ela também sai das suas playlists.'}</p>${buttons('Remover', true)}`);
      if (!e) return;
      player.forget(id);
      await store.removeTrack(id);
      refresh();
      return toast('Música removida');
    }
  }
}

/* ---------- entrada de músicas ---------- */
const openSite = (url) => window.open(url, '_blank', 'noopener');
function linkError(text) {
  $('link-error').textContent = text;
  $('link').setAttribute('aria-invalid', Boolean(text));
  if (text) $('link').focus();
}
/** Confere o link digitado; mostra o erro e devolve null se não servir. */
function typedVideo() {
  const value = $('link').value, id = youtubeId(value);
  linkError(id ? '' : value.trim() ? 'Este link não é de um vídeo do YouTube. Copie o endereço do vídeo e cole aqui.' : 'Cole um link do YouTube primeiro.');
  return id;
}
async function addPlaylist(form, listId) {
  const btn = form.querySelector('[type=submit]');
  btn.disabled = true;
  toast('Lendo a playlist…');
  try {
    const ids = await player.readPlaylist(listId);
    const p = await store.importYoutubeList(listId, ids, (n, total) => toast(`Importando ${n} de ${total}…`));
    form.reset();
    location.hash = `playlist/${p.id}`;
    refresh();
    toast(`“${p.name}” importada com ${ids.length === 1 ? '1 música' : `${ids.length} músicas`}.`);
  } catch (e) { toast(e?.message || 'Não deu para importar a playlist.'); } finally { btn.disabled = false; }
}
async function addLink(form) {
  const listId = youtubePlaylistId(form.elements.link.value);
  if (listId) { linkError(''); return addPlaylist(form, listId); }
  const id = typedVideo();
  if (!id) return;
  const btn = form.querySelector('[type=submit]');
  btn.disabled = true;
  try {
    const { track } = await store.addYoutube(youtubeUrl(id));
    form.reset();
    player.playList(store.allTracks().map((t) => t.id), track.id);
    refresh();
  } finally { btn.disabled = false; }
}
async function download() {
  if (youtubePlaylistId($('link').value)) return linkError('Para importar a playlist, toque em “Tocar agora”. Para baixar, cole o link de uma música por vez.');
  const id = typedVideo();
  if (!id) return;
  let copied = true;
  try { await navigator.clipboard.writeText(youtubeUrl(id)); } catch { copied = false; }
  openSite(state.settings.site);
  const { folder } = state.settings;
  const r = await ask(`<h2>${copied ? 'Link copiado' : 'Copie o link'}</h2>
    ${copied ? '' : `<label for="cp">Link do vídeo</label><input id="cp" readonly value="${youtubeUrl(id)}">`}
    <p>Cole no site que abriu, escolha MP3 ou MP4 e baixe. Depois volte aqui para colocar na biblioteca.</p>
    <p><strong>Abriu uma página preta com o player?</strong> Toque nos três pontinhos dele e escolha Baixar. No iPhone, use Compartilhar e Salvar em Arquivos.</p>
    <p class="hint">Baixe só o que é seu, livre ou autorizado.</p>
    <div class="actions end"><button class="btn main" value="ok">${icon(folder ? 'folder' : 'file')}${folder ? 'Já baixei, procurar' : 'Já baixei, escolher arquivo'}</button><button class="btn" value="">Agora não</button></div>`);
  if (!r) return;
  if (folder) scan(true); else $('files').click();
}
async function importFiles(files) {
  const media = [...files].filter(isMedia);
  if (!media.length) return toast('Nenhum arquivo de áudio ou vídeo foi escolhido.');
  let added = 0, repeated = 0, failed = 0, full = false;
  for (const [i, f] of media.entries()) {
    if (media.length > 1) toast(`Adicionando ${i + 1} de ${media.length}…`);
    try { if ((await store.addFile(f)).existed) repeated++; else added++; } catch (e) { failed++; full ||= e?.name === 'QuotaExceededError'; }
  }
  refresh();
  const parts = [];
  if (added) parts.push(added === 1 ? '1 música adicionada.' : `${added} músicas adicionadas.`);
  if (repeated) parts.push(repeated === 1 ? '1 já estava na biblioteca.' : `${repeated} já estavam na biblioteca.`);
  if (failed) parts.push(full ? 'Faltou espaço neste aparelho. Libere espaço e tente de novo.' : failed === 1 ? '1 não pôde ser lida.' : `${failed} não puderam ser lidas.`);
  toast(parts.join(' '));
}
async function connectFolder() {
  let dir;
  try { dir = await window.showDirectoryPicker({ id: 'musicas', startIn: 'downloads' }); } catch { return; }
  await store.setSetting('folder', dir);
  await store.setSetting('folderSeen', []);
  refresh();
  scan(true);
}
let scanning = false;
/** Procura mídia nova na pasta. byUser: pode pedir permissão e mostrar a lista. */
async function scan(byUser) {
  const dir = state.settings.folder;
  if (!dir || scanning) return;
  scanning = true;
  try {
    let ok = await dir.queryPermission({ mode: 'read' });
    if (ok !== 'granted' && byUser) ok = await dir.requestPermission({ mode: 'read' });
    if (ok !== 'granted') { if (byUser) toast('Sem permissão para ler a pasta.'); return; }
    const have = new Set(store.allTracks().map((t) => `${t.fileName}|${t.size}`)), seen = new Set(state.settings.folderSeen), found = [];
    for await (const h of dir.values()) {
      if (h.kind !== 'file' || !isMedia({ name: h.name, type: '' })) continue;
      const f = await h.getFile(), key = `${f.name}|${f.size}`;
      if (f.size && !have.has(key) && (byUser || !seen.has(key))) found.push({ f, key });
    }
    found.sort((a, b) => b.f.lastModified - a.f.lastModified);
    if (!found.length) { if (byUser) toast('Nenhuma música nova na pasta.'); return; }
    await store.setSetting('folderSeen', [...new Set([...seen, ...found.map((x) => x.key)])]);
    if (byUser) return await chooseFound(found);
    const one = found.length === 1;
    toast(one ? `“${found[0].f.name}” chegou na pasta` : `${found.length} músicas novas na pasta`,
      { label: one ? 'Adicionar' : 'Ver', run: () => (one ? importFiles([found[0].f]) : chooseFound(found)) });
  } catch { if (byUser) toast('Não deu para ler a pasta. Conecte-a de novo.'); } finally { scanning = false; }
}
async function chooseFound(found) {
  // Só a mais recente vem marcada: a pasta pode ter muita coisa antiga.
  const r = await ask(`<h2>Arquivos na pasta</h2><div class="checks">${found.slice(0, 200).map((x, i) => `<label><input type="checkbox" name="f" value="${i}" ${i ? '' : 'checked'}><span>${esc(x.f.name)}</span></label>`).join('')}</div>${buttons('Adicionar marcadas')}`);
  const picked = r?.data.getAll('f').map((i) => found[i].f) ?? [];
  if (picked.length) await importFiles(picked);
}

/* ---------- ações ---------- */
const idsIn = (root) => [...(root?.querySelectorAll('[data-track]') ?? [])].map((e) => e.dataset.track);
/** A fila é a lista onde a pessoa tocou; o Início mostra só o começo da biblioteca. */
const contextIds = (el) => (route() === 'inicio' && el.closest('.rows') ? store.allTracks().map((t) => t.id) : idsIn(el.closest('.rows, .cards')));
const pageIds = () => idsIn(document.querySelector('#main .rows'));

async function favorite(id) {
  const t = state.tracks.get(id);
  if (!t) return;
  await store.updateTrack(id, { fav: !t.fav });
  if (route() === 'favoritas' || route() === 'inicio') {
    const at = $('main').scrollTop;
    refresh();
    $('main').scrollTop = at;
    return;
  }
  each(`#main [data-track="${id}"] .heart`, (e) => e.setAttribute('aria-pressed', t.fav));
  paint();
}
function setSheet(open, fromHistory = false) {
  if (wide.matches || open === sheet || (open && !player.track)) return;
  sheet = open;
  if (open) history.pushState({ sheet: true }, '');
  else if (!fromHistory && history.state?.sheet) history.back();
  paint();
  document.querySelector(open ? '.sheet-close' : '.bar-track').focus({ preventScroll: true });
}
let lastVolume = 1;
const setVolume = (v) => { player.setVolume(v); store.setSetting('volume', v); paintVolume(); };

const actions = {
  play: (el, id) => (id === player.track?.id ? player.toggle() : player.playList(contextIds(el), id)),
  jump: (el, id) => player.jump(id),
  unqueue: (el, id) => { player.queue.remove(id); paint(); },
  fav: (el, id) => favorite(id),
  'fav-now': () => favorite(player.track?.id),
  menu: (el, id) => trackMenu(el, id, el.dataset.playlist),
  toggle: () => player.toggle(),
  next: () => player.next(),
  prev: () => player.prev(),
  shuffle: () => { player.queue.setShuffle(!player.queue.shuffle); paint(); },
  repeat: () => { player.queue.cycleRepeat(); paint(); },
  watch: () => { player.swapMode(() => store.setSetting('watch', !state.settings.watch)); paint(); },
  'play-all': () => { player.queue.setShuffle(false); player.playList(pageIds()); },
  'shuffle-all': () => { player.queue.setShuffle(true); player.playList(pageIds()); },
  mix: (el) => {
    const [list, hint] = {
      fav: [store.favorites(), 'Toque no coração de uma música para ela aparecer aqui.'],
      repeat: [store.mostPlayed(), 'Ouça algumas músicas primeiro. As mais tocadas entram aqui.'],
      shuffle: [store.allTracks(), 'Adicione uma música primeiro.'],
    }[el.dataset.mix];
    if (!list.length) return toast(hint);
    player.queue.setShuffle(el.dataset.mix === 'shuffle');
    if (el.dataset.mix === 'repeat') player.queue.repeat = 'all';
    player.playList(list.map((t) => t.id));
  },
  download,
  pick: () => $('files').click(),
  folder: connectFolder,
  scan: () => scan(true),
  'new-playlist': () => newPlaylist(),
  'rename-playlist': async (el) => {
    const p = state.playlists.get(el.dataset.id);
    const r = await ask(`<h2>Renomear playlist</h2><label for="pl">Nome</label><input id="pl" name="name" required maxlength="60" value="${esc(p.name)}">${buttons('Salvar')}`);
    const name = r?.data.get('name').trim();
    if (name) { await store.setPlaylist(p.id, { name }); refresh(); }
  },
  'delete-playlist': async (el) => {
    const p = state.playlists.get(el.dataset.id);
    if (!await ask(`<h2>Apagar “${esc(p.name)}”?</h2><p>As músicas continuam na biblioteca.</p>${buttons('Apagar playlist', true)}`)) return;
    await store.removePlaylist(p.id);
    location.hash = 'biblioteca';
    toast('Playlist apagada');
  },
  theme: (el) => {
    store.setSetting('theme', el.dataset.themeName);
    applyTheme();
    each('.theme', (e) => e.setAttribute('aria-pressed', e === el));
  },
  sheet: () => setSheet(true),
  'sheet-close': () => setSheet(false),
  mute: () => { if (state.settings.volume) { lastVolume = state.settings.volume; setVolume(0); } else setVolume(lastVolume); },
  skip: () => $('main').focus(),
};

function listen() {
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    if (el.matches('.skip')) e.preventDefault();
    actions[el.dataset.act](el, el.closest('[data-track]')?.dataset.track);
  });
  document.addEventListener('submit', async (e) => {
    const { form } = e.target.dataset;
    if (!form) return;
    e.preventDefault();
    if (form === 'link') return addLink(e.target);
    const { name, site } = e.target.elements, url = webUrl(site.value);
    $('site-error').textContent = url ? '' : 'Digite um endereço completo, começando com https://';
    if (!url) return site.focus();
    await store.setSetting('name', name.value.trim());
    await store.setSetting('site', url);
    toast('Ajustes salvos');
  });
  document.addEventListener('input', (e) => {
    const t = e.target;
    if (t.id === 'q') { $('results').innerHTML = ui.results(t.value.trim()); paint(); }
    else if (t.id === 'link') linkError('');
    else if (t.dataset.bind === 'volume') setVolume(t.value / 100);
    else if (t.dataset.bind === 'seek') {
      dragging = true;
      fill(t, t.value);
      bind('now', (x) => { x.textContent = clock((t.value / 1000) * player.duration); });
    }
  });
  document.addEventListener('change', (e) => {
    if (e.target.dataset.bind === 'seek') { dragging = false; player.seek((e.target.value / 1000) * player.duration); }
    if (e.target.id === 'files') importFiles([...e.target.files]).finally(() => { e.target.value = ''; });
  });
  $('dialog').addEventListener('click', (e) => { if (e.target === $('dialog')) $('dialog').close(''); });
  document.addEventListener('keydown', (e) => {
    if ($('dialog').open || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape' && sheet) return setSheet(false);
    if (e.target.closest('input, button, a, video')) return;
    if (e.key === ' ') { e.preventDefault(); player.toggle(); }
  });
  addEventListener('hashchange', () => { render(); $('main').scrollTop = 0; $('main').focus({ preventScroll: true }); });
  addEventListener('popstate', () => { if (sheet) setSheet(false, true); });
  wide.addEventListener('change', () => { sheet = false; paint(); });
  addEventListener('focus', () => { if (!$('dialog').open) scan(false); });
  // Arrastar arquivos para qualquer lugar da janela.
  const hasFiles = (e) => e.dataTransfer?.types.includes('Files');
  addEventListener('dragover', (e) => { if (hasFiles(e)) { e.preventDefault(); $('drop').classList.add('show'); } });
  addEventListener('dragleave', (e) => { if (!e.relatedTarget) $('drop').classList.remove('show'); });
  addEventListener('drop', (e) => { if (hasFiles(e)) { e.preventDefault(); $('drop').classList.remove('show'); importFiles(e.dataTransfer.files); } });
}

async function start() {
  shell();
  let broken = false;
  try { await store.load(); } catch { broken = true; }
  applyTheme();
  player = new Player({
    audio: $('audio'), video: $('video'), ytSlot: $('yt'), onTime: paintTime,
    onChange: (renamed) => (renamed ? refresh() : paint()),
    onError: (text, t) => toast(text, t?.kind === 'yt' ? { label: 'Abrir no YouTube', run: () => openSite(youtubeUrl(t.ytId)) } : undefined),
  });
  player.setVolume(state.settings.volume);
  listen();
  startGlass([$('bar'), $('tabs'), $('side'), $('panel')], $('main'));
  render();
  paintVolume();
  if (broken) toast('O navegador bloqueou o armazenamento. Saia da janela anônima para salvar músicas.');
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}
start();
