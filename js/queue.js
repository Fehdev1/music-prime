/** Fila de reprodução. Cada música aparece uma vez. */
export class Queue {
  constructor(rng = Math.random) {
    this.rng = rng; this.items = []; this.original = []; this.index = -1;
    this.shuffle = false; this.repeat = 'off'; // off | all | one
  }
  get current() { return this.items[this.index] ?? null; }
  get upcoming() { return this.items.slice(this.index + 1); }

  set(ids, startId) {
    this.original = [...new Set(ids)];
    const first = startId ?? (this.shuffle
      ? this.original[Math.floor(this.rng() * this.original.length)] : this.original[0]);
    if (this.shuffle) {
      this.items = [first, ...this.#mix(this.original.filter((i) => i !== first))];
      this.index = this.items.length && first !== undefined ? 0 : -1;
    } else {
      this.items = [...this.original];
      this.index = this.items.indexOf(first);
    }
    return this.current;
  }
  /** auto = a música acabou sozinha. */
  next(auto = false) {
    if (!this.items.length) return null;
    if (auto && this.repeat === 'one') return this.current;
    if (this.index + 1 < this.items.length) this.index++;
    else if (this.repeat !== 'off') this.index = 0;
    else return null;
    return this.current;
  }
  prev() {
    if (this.index > 0) this.index--;
    else if (this.repeat !== 'off' && this.items.length) this.index = this.items.length - 1;
    return this.current;
  }
  jump(id) {
    const i = this.items.indexOf(id);
    if (i >= 0) this.index = i;
    return this.current;
  }
  addNext(id) { this.#insert(id, () => this.index + 1); }
  addLast(id) { this.#insert(id, () => this.items.length); }
  #insert(id, at) {
    if (id === this.current) return;
    this.#drop(id);
    this.items.splice(at(), 0, id);
    this.original.push(id);
  }
  #drop(id) {
    const i = this.items.indexOf(id);
    if (i >= 0) { this.items.splice(i, 1); if (i < this.index) this.index--; }
    this.original = this.original.filter((x) => x !== id);
  }
  /** Tira a música. Se era a atual, a seguinte ocupa o lugar. */
  remove(id) {
    this.#drop(id);
    if (this.index >= this.items.length) this.index = this.items.length - 1;
  }
  setShuffle(on) {
    if (on === this.shuffle) return;
    this.shuffle = on;
    const cur = this.current;
    if (!cur) return;
    if (on) {
      this.items = [cur, ...this.#mix(this.original.filter((i) => i !== cur))];
      this.index = 0;
    } else {
      this.items = [...this.original];
      this.index = this.items.indexOf(cur);
    }
  }
  cycleRepeat() {
    this.repeat = { off: 'all', all: 'one', one: 'off' }[this.repeat];
    return this.repeat;
  }
  #mix(a) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
}
