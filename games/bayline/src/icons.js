// Shared transit pictograms on platforms, destination tickets and the guide.
export const symbols = {
  circle: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0',
  square: 'M3 3H21V21H3Z',
  triangle: 'M12 2 23 21H1Z',
  diamond: 'M12 1 23 12 12 23 1 12Z',
  hexagon: 'M1 12 6.5 2.5H17.5L23 12 17.5 21.5H6.5Z',
  star: 'M12 1 15.5 8 23 9 17.5 14.5 19 22 12 18.5 5 22 6.5 14.5 1 9 8.5 8Z',
};
const artwork = {
  people:
    '<circle cx="9" cy="7" r="4" fill="currentColor" stroke="none"/><path fill="currentColor" stroke="none" d="M1 20v-2c0-7 16-7 16 0v2zM15 3.5a4 4 0 0 1 0 7 6 6 0 0 0 0-7M17 13c4 0 6 2 6 5v2h-4v-2a6 6 0 0 0-2-5"/>',
  pin: '<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="2.6"/>',
  train:
    '<rect x="4" y="2" width="16" height="17" rx="5"/><path d="M4 11h16M12 5v6M7 19l-2 3m12-3 2 3M8 15h.1m7.9 0h.1M7 5h10"/>',
  bridge: '<path d="M1 16h22M6 21V3m12 18V3M2 12q4-3 4-7 6 10 12 0 0 4 4 7M10 12v4m4-4v4"/>',
  car: '<rect x="1" y="5" width="22" height="13" rx="4"/><path d="M5 10h1m5 0h2m5 0h1M5 20v-2m14 0v2"/>',
  volume: '<path d="M11 4 5 9H2v6h3l6 5ZM15 8q4 4 0 8m3-11q7 7 0 14"/>',
  mute: '<path d="M11 4 5 9H2v6h3l6 5ZM16 9l6 6m0-6-6 6"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  help: '<circle cx="12" cy="12" r="9.5"/><path d="M9 9a3.1 3.1 0 0 1 6.2 0c0 2.4-3.2 2.1-3.2 5m0 3h.01"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  undo: '<path d="M3 9h11a6 6 0 0 1 0 12H9M8 4 3 9l5 5"/>',
  fit: '<path d="M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5"/><circle cx="12" cy="12" r="2"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
  minus: '<path d="M5 12h14"/>',
  close: '<path d="m5 5 14 14M19 5 5 19"/>',
  pause: '<path stroke-width="0" fill="currentColor" d="M5 4h5v16H5zM14 4h5v16h-5z"/>',
  play: '<path fill="currentColor" d="M6 4 19 12 6 20Z"/>',
  fast: '<path fill="currentColor" stroke-width="1" d="M2 5 12 12 2 19ZM12 5 22 12 12 19Z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
  line: '<circle cx="5" cy="18" r="3"/><circle cx="19" cy="6" r="3"/><path d="M5 15v-3a6 6 0 0 1 6-6h5"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  restart: '<path d="M3 10a9 9 0 1 1 2 8m-2-8h7M3 3v7"/>',
  fullscreen: '<path d="M3 8V3h5m8 0h5v5m0 8v5h-5M8 21H3v-5"/>',
  trash: '<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15m-9 4v7m4-7v7"/>',
  loop: '<path d="M5 6h11a5 5 0 0 1 5 5v2a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5v-1M9 2 5 6l4 4"/>',
};
export function icon(name, size = 22) {
  const path = symbols[name]
    ? '<path fill="currentColor" fill-rule="evenodd" stroke="none" d="' + symbols[name] + '"/>'
    : artwork[name];
  return (
    '<svg width="' +
    size +
    '" height="' +
    size +
    '" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" fill="none" aria-hidden="true">' +
    path +
    '</svg>'
  );
}
