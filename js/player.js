// Um player só para três fontes: áudio do aparelho, vídeo do aparelho e YouTube oficial.
import { Queue } from './queue.js';
import { state, getFile, updateTrack } from './store.js';
import { coverUrl } from './covers.js';

// Modo de privacidade do player oficial: menos rastreamento. Anúncios ainda podem aparecer.
const YT_HOST = 'https://www.youtube-nocookie.com';
const YT_ERRORS = {
  2: 'Este link do YouTube não é válido.', 5: 'O YouTube não conseguiu tocar este vídeo aqui.',
  100: 'Este vídeo foi removido ou é privado.', 101: 'O dono deste vídeo só permite assistir no YouTube.',
  150: 'O dono deste vídeo só permite assistir no YouTube.', 153: 'O YouTube recusou o player nesta página.',
};

export class Player {
  queue = new Queue();
  track = null;
  status = 'idle'; // idle | loading | playing | paused
  #yt; #ytReady; #url; #turn = 0; #started = false; #volume = 1;
  #away = false; #pausedAt = 0; #byUser = false; #ytCut = false;

  constructor({ audio, video, ytSlot, onChange, onTime, onError }) {
    Object.assign(this, { audio, video, ytSlot, onChange, onTime, onError });
    for (const el of [audio, video]) {
      const mine = () => this.track?.kind === 'file' && el === this.el;
      el.addEventListener('playing', () => mine() && this.#set('playing'));
      el.addEventListener('pause', () => mine() && !el.ended && this.status !== 'loading' && (this.#pausedAt = Date.now(), this.#set('paused')));
      el.addEventListener('ended', () => mine() && this.#ended());
      el.addEventListener('timeupdate', () => mine() && this.#tick());
      el.addEventListener('loadedmetadata', () => mine() && this.#tick());
      el.addEventListener('error', () => mine() && el.getAttribute('src') &&
        this.#fail('Este arquivo não abriu. Ele pode estar danificado ou em um formato que o navegador não toca.'));
    }
    setInterval(() => this.track?.kind === 'yt' && this.status === 'playing' && this.#tick(), 400);
    this.#mediaKeys();
    document.addEventListener('visibilitychange', () => this.#screen(document.visibilityState === 'hidden'));
  }
  get showsVideo() { return this.track?.kind === 'yt' || Boolean(this.track?.video && state.settings.watch); }
  /** Vídeos do aparelho no modo "só ouvir" usam o elemento de áudio. */
  get el() { return this.track?.video && state.settings.watch && !this.#away ? this.video : this.audio; }
  get time() { return (this.track?.kind === 'yt' ? this.#yt?.getCurrentTime?.() : this.el.currentTime) || 0; }
  get duration() {
    const d = this.track?.kind === 'yt' ? this.#yt?.getDuration?.() : this.el.duration;
    return Number.isFinite(d) && d > 0 ? d : this.track?.duration || 0;
  }

  playList(ids, startId) { const id = this.queue.set(ids, startId); return id ? this.#open(id) : undefined; }
  jump(id) { return this.#open(this.queue.jump(id)); }
  toggle() {
    if (!this.track) return;
    const on = this.status === 'playing';
    this.#byUser = on;
    if (this.track.kind === 'yt') {
      if (!this.#yt?.playVideo) { if (this.status !== 'loading') this.#open(this.track.id); }
      else if (on) this.#yt.pauseVideo();
      else this.#yt.playVideo();
    } else if (on) this.el.pause();
    else if (!this.#url) this.#open(this.track.id);
    else this.el.play().catch((e) => this.#blocked(e));
  }
  next() { const id = this.queue.next(); if (id) this.#open(id); }
  prev() {
    if (this.time > 4) return this.seek(0);
    const id = this.queue.prev();
    if (id) this.#open(id);
  }
  seek(s) {
    if (!this.track) return;
    if (this.track.kind === 'yt') this.#yt?.seekTo?.(s, true); else this.el.currentTime = s;
    this.onTime(s, this.duration);
  }
  setVolume(v) {
    this.#volume = this.audio.volume = this.video.volume = v;
    this.#yt?.setVolume?.(v * 100);
  }
  /** Troca entre ver o vídeo e só ouvir, sem perder o ponto. */
  swapMode(change) {
    if (!this.track?.video) return change();
    const at = this.time, was = this.status, before = this.el;
    this.status = 'loading';
    before.pause();
    change();
    const now = this.el;
    this.status = was;
    if (now === before || !this.#url) return;
    now.src = this.#url;
    now.currentTime = at;
    before.removeAttribute('src');
    before.load();
    if (was !== 'paused') now.play().catch((e) => this.#blocked(e));
  }
  /** O celular pausa vídeos com a tela bloqueada. Para o som seguir, o vídeo do aparelho passa para o elemento de áudio e volta depois. */
  #screen(hidden) {
    if (this.track?.kind === 'yt') {
      if (hidden) this.#ytCut = this.status === 'playing';
      else if (this.#ytCut) {
        this.#ytCut = false;
        setTimeout(() => this.track?.kind === 'yt' && this.status === 'paused' && !this.#byUser &&
          this.onError('O YouTube pausa com a tela bloqueada. Para ouvir assim, use músicas adicionadas por arquivo.'), 600);
      }
    }
    if (!matchMedia('(pointer: coarse)').matches || document.pictureInPictureElement || hidden === this.#away) return;
    // O aparelho pode pausar um instante antes de avisar que a tela apagou.
    if (hidden && this.status === 'paused' && !this.#byUser && this.showsVideo && Date.now() - this.#pausedAt < 500) this.status = 'playing';
    this.swapMode(() => { this.#away = hidden; });
  }
  /** Música apagada da biblioteca. */
  forget(id) {
    const was = this.track?.id === id, playing = this.status === 'playing';
    this.queue.remove(id);
    if (!was) return;
    this.#turn++;
    this.#silence();
    this.track = null;
    if (this.queue.current && playing) this.#open(this.queue.current);
    else { this.queue.set([]); this.onTime(0, 0); this.#set('idle'); }
  }

  async #open(id) {
    const track = state.tracks.get(id);
    if (!track) return;
    const turn = ++this.#turn;
    this.#silence();
    this.track = track;
    this.#byUser = false;
    this.#started = false;
    this.#set('loading');
    this.onTime(0, track.duration);
    try {
      if (track.kind === 'yt') {
        const yt = await this.#loadYoutube();
        if (turn !== this.#turn) return;
        yt.loadVideoById(track.ytId);
        yt.setVolume(this.#volume * 100);
      } else {
        const file = await getFile(id);
        if (turn !== this.#turn) return;
        if (!file) return this.#fail('O arquivo desta música não está mais neste aparelho. Adicione de novo.');
        this.#url = URL.createObjectURL(file);
        this.el.src = this.#url;
        await this.el.play();
      }
    } catch (e) { if (turn === this.#turn) this.#blocked(e); }
  }
  #silence() {
    this.status = 'loading'; // ignora os eventos de pausa da troca
    this.audio.pause();
    this.video.pause();
    // O elemento de áudio fica como está: assim ele segue liberado com a tela bloqueada.
    if (this.video.getAttribute('src')) { this.video.removeAttribute('src'); this.video.load(); }
    if (this.#url) { URL.revokeObjectURL(this.#url); this.#url = null; }
    if (this.track?.kind === 'yt') this.#yt?.stopVideo?.();
  }
  #blocked(e) {
    if (e?.name === 'AbortError' || e?.name === 'NotSupportedError') return; // trocou de música, ou o evento "error" já avisou
    if (e?.name === 'NotAllowedError') return this.#set('paused');
    this.#fail(e?.message || 'Não foi possível tocar.');
  }
  #fail(message) { this.#set('paused'); this.onError(message, this.track); }
  #set(status) {
    this.status = status;
    if (status === 'playing' && !this.#started && this.track) {
      this.#started = true;
      updateTrack(this.track.id, { plays: this.track.plays + 1, lastPlayed: Date.now() });
    }
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = status === 'playing' ? 'playing' : this.track ? 'paused' : 'none';
    if (status === 'loading') this.#announce();
    this.onChange();
  }
  #ended() {
    const id = this.queue.next(true);
    if (id) this.#open(id);
    else { this.seek(0); if (this.track.kind === 'yt') this.#yt.pauseVideo(); this.#set('paused'); }
  }
  #tick() {
    const d = this.duration;
    if (d && Math.abs(d - this.track.duration) > 1) updateTrack(this.track.id, { duration: d }).then(() => this.onChange());
    this.onTime(this.time, d);
  }

  #loadYoutube() {
    this.#ytReady ??= new Promise((ok, no) => {
      const bad = () => { this.#ytReady = null; no(new Error('Sem conexão com o YouTube. Verifique a internet e toque de novo.')); };
      const timer = setTimeout(bad, 15000);
      const build = () => {
        const slot = document.createElement('div');
        this.ytSlot.replaceChildren(slot);
        const p = new YT.Player(slot, {
          host: YT_HOST, width: '100%', height: '100%',
          playerVars: { playsinline: 1, rel: 0, origin: location.origin },
          events: {
            onReady: () => { clearTimeout(timer); this.#yt = p; ok(p); },
            onStateChange: (e) => this.#ytState(e.data),
            onError: (e) => this.track?.kind === 'yt' && this.#fail(YT_ERRORS[e.data] ?? 'O YouTube não conseguiu tocar este vídeo.'),
          },
        });
      };
      if (window.YT?.Player) return build();
      window.onYouTubeIframeAPIReady = build;
      const s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      s.onerror = () => { clearTimeout(timer); s.remove(); bad(); };
      document.head.append(s);
    });
    return this.#ytReady;
  }
  /** Lê os vídeos de uma playlist pública, sem tocar nada, em um player temporário. */
  async readPlaylist(listId) {
    await this.#loadYoutube();
    const box = document.createElement('div'), slot = document.createElement('div');
    box.className = 'reader';
    box.inert = true;
    box.append(slot);
    document.body.append(box);
    let temp, timer;
    try {
      return await new Promise((ok, no) => {
        const bad = () => no(new Error('Não deu para ler esta playlist. Confira se ela é pública ou não listada.'));
        timer = setTimeout(bad, 15000);
        temp = new YT.Player(slot, {
          host: YT_HOST, width: 200, height: 200, playerVars: { origin: location.origin },
          events: {
            onReady: () => temp.cuePlaylist({ listType: 'playlist', list: listId }),
            onStateChange: () => { const ids = temp.getPlaylist?.(); if (ids?.length) ok([...new Set(ids)]); },
            onError: () => { const ids = temp.getPlaylist?.(); if (ids?.length) ok([...new Set(ids)]); else bad(); },
          },
        });
      });
    } finally { clearTimeout(timer); temp?.destroy?.(); box.remove(); }
  }
  #ytState(code) {
    if (this.track?.kind !== 'yt') return;
    if (code === 1) {
      this.#set('playing');
      const d = this.#yt.getVideoData?.();
      if (this.track.untitled && d?.title && d.video_id === this.track.ytId)
        updateTrack(this.track.id, { title: d.title, artist: d.author || '', untitled: false }).then(() => { this.#announce(); this.onChange(true); });
    } else if (code === 2) this.#set('paused');
    else if (code === 0 && this.#started) this.#ended();
  }

  #announce() {
    if (!('mediaSession' in navigator) || !this.track) return;
    const cover = coverUrl(this.track);
    navigator.mediaSession.metadata = new MediaMetadata({
      title: this.track.title, artist: this.track.artist || 'Music Prime',
      artwork: [{ src: cover.startsWith('data:') ? new URL('icons/icon-512.png', document.baseURI).href : cover }],
    });
  }
  #mediaKeys() {
    if (!('mediaSession' in navigator)) return;
    const on = (n, f) => { try { navigator.mediaSession.setActionHandler(n, f); } catch { /* ação não suportada */ } };
    on('play', () => this.status !== 'playing' && this.toggle());
    on('pause', () => this.status === 'playing' && this.toggle());
    on('nexttrack', () => this.next());
    on('previoustrack', () => this.prev());
    on('seekto', (e) => this.seek(e.seekTime));
  }
}
