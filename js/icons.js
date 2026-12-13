const S = {
  home: '<path d="M4 11.5 12 4l8 7.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  library: '<path d="M5 4v16M10 4v16M14.5 4.8l4.6 15"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  heart: '<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.500 15.400 12 20 12 20z"/>',
  settings: '<path d="M4 7h9M18 7h2M4 17h2M11 17h9"/><circle cx="15.500" cy="7" r="2.500"/><circle cx="8.500" cy="17" r="2.500"/>',
  download: '<path d="M12 4v11M7.500 11 12 15.500 16.500 11M5 20h14"/>',
  file: '<path d="M13 3H7a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V8zM13 3v5h5"/><path d="M12 12v5M9.500 14.500h5"/>',
  folder: '<path d="M3.500 6.500a1 1 0 0 1 1-1H9l2 2.500h8.500a1 1 0 0 1 1 1V18a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1z"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.700 0l3-3A4 4 0 0 0 13 5.300l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3A4 4 0 0 0 11 18.700l1-1"/>',
  shuffle: '<path d="M3.500 7H7c5 0 5 10 10 10h3.500M3.500 17H7c1.800 0 2.900-1.300 3.800-2.900M13.200 9.900C14.100 8.300 15.200 7 17 7h3.500M18 4.500 20.500 7 18 9.500M18 14.500l2.500 2.500-2.500 2.500"/>',
  repeat: '<path d="M4 11V9.500A2.500 2.500 0 0 1 6.500 7H20M17.500 4.500 20 7l-2.500 2.500M20 13v1.500a2.500 2.500 0 0 1-2.500 2.500H4M6.500 14.500 4 17l2.500 2.500"/>',
  more: '<path d="M5.500 12h.01M12 12h.01M18.500 12h.01" stroke-width="3"/>',
  down: '<path d="m6 9.500 6 6 6-6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  volume: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>',
  mute: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5"/>',
  video: '<rect x="3.500" y="6" width="12" height="12" rx="2"/><path d="m15.500 11 5-3v8l-5-3"/>',
  queue: '<path d="M4 6h16M4 11h10M4 16h7"/><path d="m15.500 13.500 5 3-5 3z" fill="currentColor"/>',
  edit: '<path d="M5 19h3.500L19 8.500 15.500 5 5 15.500z"/>',
  trash: '<path d="M5 7h14M9.500 7V4.500h5V7M7 7l.8 13h8.400L17 7"/>',
  external: '<path d="M13.500 5H19v5.500M19 5l-8.500 8.500M16.500 13.500V19H5V7.500h5.500"/>',
  list: '<path d="M8.500 6.500H20M8.500 12H20M8.500 17.500H20M4.500 6.500h.01M4.500 12h.01M4.500 17.500h.01"/>',
};
const F = {
  play: '<path d="M8 5.300v13.400a.8.8 0 0 0 1.200.7l10.700-6.700a.8.8 0 0 0 0-1.400L9.200 4.600A.8.8 0 0 0 8 5.300z"/>',
  pause: '<rect x="6.500" y="5" width="4" height="14" rx="1"/><rect x="13.500" y="5" width="4" height="14" rx="1"/>',
  next: '<path d="M5.500 6v12a.7.7 0 0 0 1.100.6l8.900-6a.7.7 0 0 0 0-1.200l-8.900-6a.7.7 0 0 0-1.100.6z"/><rect x="16.500" y="5" width="2.500" height="14" rx="1"/>',
  prev: '<path d="M18.500 6v12a.7.7 0 0 1-1.100.6l-8.900-6a.7.7 0 0 1 0-1.200l8.900-6a.7.7 0 0 1 1.100.6z"/><rect x="5" y="5" width="2.500" height="14" rx="1"/>',
};
export function icon(name) {
  return F[name]
    ? `<svg class="i" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${F[name]}</svg>`
    : `<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${S[name]}</svg>`;
}
/** Os três traços: logo e indicador de "tocando". */
export const primes = '<svg class="primes" viewBox="0 0 30 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="4.6" stroke-linecap="round"><path d="M4 20.500 6.200 12"/><path d="M12.500 20.500 16.900 3.500"/><path d="M21 20.500 24.200 8"/></g></svg>';
