import { icon, primes } from './icons.js';
import { coverUrl, seedUrl } from './covers.js';
import { clock } from './links.js';
import * as store from './store.js';

const { state } = store;
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const THEMES = { verde: 'Verde', grafite: 'Grafite', claro: 'Claro' };
const count = (n) => (n === 1 ? '1 música' : `${n} músicas`);
const cover = (t) => `<img class="cover" src="${esc(coverUrl(t))}" alt="" loading="lazy" draggable="false">`;

function row(t, { playlist } = {}) {
  const origin = t.kind === 'yt' ? 'YouTube' : t.video ? 'Vídeo do aparelho' : 'Arquivo do aparelho';
  return `<li class="row" data-track="${t.id}">
    <button class="row-main" data-act="play" aria-label="Tocar ${esc(t.title)}">
      <span class="thumb">${cover(t)}<span class="now">${primes}</span></span>
      <span class="names"><strong>${esc(t.title)}</strong><span>${esc(t.artist || origin)}</span></span>
    </button>
    <span class="origin" title="${origin}">${icon(t.kind === 'yt' ? 'link' : t.video ? 'video' : 'file')}</span>
    <button class="ib heart" data-act="fav" aria-pressed="${t.fav}" aria-label="Favoritar ${esc(t.title)}">${icon('heart')}</button>
    <span class="time">${t.duration ? clock(t.duration) : ''}</span>
    <button class="ib" data-act="menu" ${playlist ? `data-playlist="${playlist}"` : ''} aria-label="Mais opções de ${esc(t.title)}">${icon('more')}</button>
  </li>`;
}
const rows = (list, opt) => `<ol class="rows">${list.map((t) => row(t, opt)).join('')}</ol>`;
const empty = (title, text, action = '') => `<div class="empty">${primes}<h2>${title}</h2><p>${text}</p>${action}</div>`;
const addButton = `<a class="btn" href="#adicionar">${icon('plus')}Adicionar música</a>`;

const linkBox = `<form class="linkbox" data-form="link" novalidate>
  <label for="link">Link do YouTube</label>
  <div class="field">${icon('link')}<input id="link" name="link" type="url" inputmode="url" autocomplete="off" placeholder="Cole o link do YouTube ou da playlist" aria-describedby="link-error"></div>
  <p class="error" id="link-error" role="alert"></p>
  <div class="actions">
    <button class="btn main" type="submit">${icon('play')}Tocar agora</button>
    <button class="btn" type="button" data-act="download">${icon('download')}Baixar</button>
    <button class="btn" type="button" data-act="pick">${icon('file')}Arquivo</button>
  </div></form>`;

function home() {
  const all = store.allTracks(), recent = store.recents().slice(0, 5);
  const h = new Date().getHours(), hi = h < 5 || h >= 18 ? 'Boa noite' : h < 12 ? 'Bom dia' : 'Boa tarde';
  const { name } = state.settings;
  return `<p class="hello">${hi}${name ? `, ${esc(name)}` : ''}</p><h1>Adicionar música</h1>${linkBox}
    <div class="tiles">
      <button class="tile" data-act="mix" data-mix="fav">${icon('heart')}<strong>Favoritas</strong><span>${count(store.favorites().length)}</span></button>
      <button class="tile" data-act="mix" data-mix="repeat">${icon('repeat')}<strong>Pra repetir</strong><span>Suas mais tocadas</span></button>
      <button class="tile" data-act="mix" data-mix="shuffle">${icon('shuffle')}<strong>Aleatório</strong><span>Tudo misturado</span></button>
    </div>
    ${recent.length ? `<section><h2>Tocadas recentemente</h2><ul class="cards">${recent.map((t) => `<li data-track="${t.id}"><button class="card" data-act="play" aria-label="Tocar ${esc(t.title)}">${cover(t)}<strong>${esc(t.title)}</strong><span>${esc(t.artist)}</span></button></li>`).join('')}</ul></section>` : ''}
    <section><div class="head"><h2>Suas músicas</h2>${all.length > 8 ? '<a href="#biblioteca">Ver todas</a>' : ''}</div>
    ${all.length ? rows(all.slice(0, 8)) : empty('Sua biblioteca começa aqui', 'Cole um link do YouTube acima ou escolha arquivos que já estão neste aparelho.')}</section>`;
}
const playButtons = `<button class="btn main" data-act="play-all">${icon('play')}Tocar</button><button class="btn" data-act="shuffle-all">${icon('shuffle')}Aleatório</button>`;
const toolbar = (list) => (list.length ? `<div class="actions">${playButtons}</div>` : '');

function playlistCover(p) {
  const first = store.playlistTracks(p)[0];
  return first ? cover(first) : `<img class="cover" src="${esc(seedUrl(p.id))}" alt="">`;
}
function library() {
  const all = store.allTracks(), pls = store.playlists();
  return `<h1>Biblioteca</h1>
    <section><div class="head"><h2>Playlists</h2><button class="btn small" data-act="new-playlist">${icon('plus')}Nova playlist</button></div>
    ${pls.length ? `<ul class="cards">${pls.map((p) => `<li><a class="card" href="#playlist/${p.id}">${playlistCover(p)}<strong>${esc(p.name)}</strong><span>${count(store.playlistTracks(p).length)}</span></a></li>`).join('')}</ul>` : '<p class="hint">Crie uma playlist para juntar links do YouTube e arquivos.</p>'}</section>
    <section><h2>${all.length ? count(all.length) : 'Músicas'}</h2>${toolbar(all)}${all.length ? rows(all) : empty('Nenhuma música ainda', 'Adicione a primeira por link ou arquivo.', addButton)}</section>`;
}
function playlist(id) {
  const p = state.playlists.get(id);
  if (!p) return empty('Playlist não encontrada', 'Ela pode ter sido apagada.', '<a class="btn" href="#biblioteca">Ir para a biblioteca</a>');
  const list = store.playlistTracks(p);
  return `<header class="pl-head">${playlistCover(p)}<div><h1>${esc(p.name)}</h1><p>${count(list.length)}</p>
    <div class="actions">${list.length ? playButtons : ''}
    <button class="ib" data-act="rename-playlist" data-id="${p.id}" aria-label="Renomear playlist">${icon('edit')}</button>
    <button class="ib" data-act="delete-playlist" data-id="${p.id}" aria-label="Apagar playlist">${icon('trash')}</button></div></div></header>
    ${list.length ? rows(list, { playlist: p.id }) : empty('Playlist vazia', 'Abra as opções de uma música e escolha “Adicionar à playlist”.', '<a class="btn" href="#biblioteca">Escolher músicas</a>')}`;
}
function favorites() {
  const list = store.favorites();
  return `<h1>Favoritas</h1>${toolbar(list)}${list.length ? rows(list) : empty('Nenhuma favorita ainda', 'Toque no coração de uma música para guardá-la aqui.')}`;
}
export function results(q) {
  const list = store.search(q);
  if (list.length) return rows(list);
  return q ? empty('Nada encontrado', `Nenhuma música da sua biblioteca combina com “${esc(q)}”.`)
    : empty('Nenhuma música ainda', 'Adicione a primeira por link ou arquivo.', addButton);
}
const searchView = () => `<h1>Buscar</h1><label class="sr" for="q">Buscar na sua biblioteca</label>
  <div class="field">${icon('search')}<input id="q" type="search" autocomplete="off" placeholder="Nome da música ou artista"></div>
  <div id="results">${results('')}</div>`;

function add() {
  const { folder } = state.settings;
  return `<h1>Adicionar música</h1>${linkBox}
    <section class="steps"><h2>Para baixar e ouvir sem internet</h2><ol>
      <li>Cole o link e toque em <strong>Baixar</strong>. O link é copiado e o site de download abre.</li>
      <li>No site, cole o link e escolha <strong>MP3</strong> para só ouvir ou <strong>MP4</strong> para ver o vídeo, se ele oferecer.</li>
      <li>Se abrir uma página preta com o player, toque nos três pontinhos dele e escolha <strong>Baixar</strong>. No iPhone, use Compartilhar e <strong>Salvar em Arquivos</strong>.</li>
      <li>Volte aqui e toque em <strong>Arquivo</strong> para colocar na sua biblioteca.</li></ol>
      <p class="hint">Baixe só o que é seu, livre ou autorizado. Se o site entregar um .exe ou .apk, não abra.</p></section>
    <section><h2>Trazer uma playlist</h2><p class="hint">No YouTube ou YouTube Music, abra a playlist, toque em Compartilhar e copie o link. Cole no campo acima e toque em <strong>Tocar agora</strong>. Ela precisa ser pública ou não listada. Para trazer as novidades depois, cole o mesmo link de novo.</p></section>
    ${'showDirectoryPicker' in window ? `<section><h2>Pasta de downloads</h2><p class="hint">${folder ? `Conectada: ${esc(folder.name)}. Quando você voltar ao app, ele avisa se chegou música nova.` : 'Conecte a pasta onde seus downloads caem e o app avisa quando chegar música nova.'}</p>
      <div class="actions"><button class="btn" data-act="folder">${icon('folder')}${folder ? 'Trocar pasta' : 'Conectar pasta'}</button>${folder ? `<button class="btn" data-act="scan">${icon('search')}Procurar novas</button>` : ''}</div></section>` : ''}`;
}
function settings() {
  const s = state.settings;
  return `<h1>Ajustes</h1><form class="form" data-form="settings" novalidate>
    <label for="name">Seu nome</label><input id="name" name="name" maxlength="30" value="${esc(s.name)}" autocomplete="given-name">
    <label for="site">Site de download</label><input id="site" name="site" type="url" value="${esc(s.site)}" aria-describedby="site-error"><p class="error" id="site-error" role="alert"></p>
    <button class="btn main" type="submit">Salvar</button></form>
    <section><h2>Tema</h2><div class="themes">${Object.entries(THEMES).map(([k, n]) => `<button aria-pressed="${s.theme === k}" class="theme" data-act="theme" data-theme-name="${k}"><span class="swatch" data-theme="${k}">${primes}</span>${n}</button>`).join('')}</div></section>
    <section><h2>Armazenamento</h2><p class="hint" id="usage">Calculando…</p></section>`;
}
export function view(route) {
  const [name, id] = route.split('/');
  if (name === 'playlist') return playlist(id);
  const pages = { buscar: searchView, biblioteca: library, favoritas: favorites, adicionar: add, ajustes: settings };
  return (pages[name] ?? home)();
}
export const sidePlaylists = () => store.playlists().map((p) => `<a href="#playlist/${p.id}">${esc(p.name)}</a>`).join('')
  || '<p class="hint">Suas playlists aparecem aqui.</p>';

const queueRow = (t) => `<li class="row" data-track="${t.id}"><button class="row-main" data-act="jump" aria-label="Tocar ${esc(t.title)}"><span class="thumb">${cover(t)}</span><span class="names"><strong>${esc(t.title)}</strong><span>${esc(t.artist)}</span></span></button><button class="ib" data-act="unqueue" aria-label="Tirar ${esc(t.title)} da fila">${icon('close')}</button></li>`;
export const queueRows = (ids) => (ids.length
  ? `<ol class="rows">${ids.slice(0, 50).map((id) => state.tracks.get(id)).filter(Boolean).map(queueRow).join('')}</ol>`
  : '<p class="hint">Nada na fila depois desta música.</p>');
