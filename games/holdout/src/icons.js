const paths = {
  shield: '<path d="M12 2 21 6v5c0 5-4.2 9-9 11-4.8-2-9-6-9-11V6Z"/><path d="m8 13 4-4 4 4"/>',
  settings:
    '<path d="M10 2h4l.55 2.36 2.26 1.27 2.29-.69 2.03 3.52-1.77 1.63v3.65l1.77 1.72-2.03 3.52-2.29-.69-2.26 1.27L14 22h-4l-.55-2.44-2.26-1.27-2.29.69-2.03-3.52 1.77-1.72v-3.65L2.87 8.46 4.9 4.94l2.29.69 2.26-1.27Z"/><circle cx="12" cy="12" r="3.45"/>',
  audio: '<path d="M11 4 5.5 9H2v6h3.5l5.5 5zM15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  mute: '<path d="M11 4 5.5 9H2v6h3.5l5.5 5zM16 9l6 6m-6 0 6-6"/>',
  full: '<path d="M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5"/>',
  box: '<path d="m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5m-9 5v10M7.5 4.5l9 5"/>',
  gun: '<g transform="rotate(-29 12 12)" fill="currentColor" stroke="none"><path d="M-1 10h6l2-1h8v1h6v1h4v1h-5v1h-5l1 4-2.6.6-1.5-4.2H10l-1.1 4H6l1.5-5H4l-5 2zM7 8V6.6h6V8zm1.6-1V5.9h3V9h-3zM18 8h1v3h-1Z"/></g>',
  keyboard:
    '<rect x="1.4" y="5" width="21.2" height="14" rx="2"/><path d="M5 9h.15M8.5 9h.15M12 9h.15M15.5 9h.15M19 9h.15M5 12h.15M8.5 12h.15M12 12h.15M15.5 12h.15M19 12h.15M8 15.5h8"/>',
  go: '<path d="m6 5 7 7-7 7m8-14 7 7-7 7"/>',
  pin: '<path d="M20 10c0 5-8 12-8 12s-8-7-8-12a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="2.7"/>',
  cross: '<path fill="currentColor" stroke="none" d="M9 2h6v7h7v6h-7v7H9v-7H2V9h7z"/>',
  back: '<path d="M20 12H4m7 7-7-7 7-7"/>',
  close: '<path d="M5 5l14 14M5 19 19 5"/>',
  play: '<path d="M6 3v18l14-9z"/>',
  check: '<path d="m4 13 5 5L20 6"/>',
}
export const icon = (name) =>
  '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">' +
  paths[name] +
  '</svg>'
