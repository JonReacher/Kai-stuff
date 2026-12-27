import { symbolPath } from './ink.js';

const paths = {
  play: '<path fill="currentColor" stroke="none" d="M6 4.6a1.5 1.5 0 0 1 2.24-1.3l12.1 7.4a1.5 1.5 0 0 1 0 2.6l-12.1 7.4A1.5 1.5 0 0 1 6 19.4Z"/>',
  pause:
    '<rect x="5.5" y="4" width="4.5" height="16" rx="1" fill="currentColor" stroke="none"/><rect x="14" y="4" width="4.5" height="16" rx="1" fill="currentColor" stroke="none"/>',
  fast: '<path d="M2 5.7q0-2 1.6-.85l8.1 6.1q1.3 1.05 0 2.1l-8.1 6.1Q2 20.3 2 18.3Zm10 0q0-2 1.6-.85l8.1 6.1q1.3 1.05 0 2.1l-8.1 6.1q-1.6 1.15-1.6-.85Z" fill="currentColor" stroke="none"/>',
  settings:
    '<circle cx="12" cy="12" r="3.4"/><path d="M9.9 2.1h4.2l.7 2.55 2 .99 2.59-.71 2.08 3.63-1.84 1.93v2.92l1.84 2.03-2.08 3.63-2.59-.71-2 .99-.7 2.55H9.9l-.7-2.55-2-.99-2.59.71-2.08-3.63 1.84-2.03v-2.92L2.53 8.56l2.08-3.63 2.59.71 2-.99Z"/>',
  calendar:
    '<rect x="3.4" y="5" width="17.2" height="16" rx="3"/><path d="M3.4 10h17.2M8 3v4m8-4v4m-8 8h.15m3.85 0h.15m3.85 0h.15"/>',
  learn: '<path d="M2 5q5-2 10 1 5-3 10-1v14q-5-2-10 1-5-3-10-1ZM12 6v14"/>',
  help: '<circle cx="12" cy="12" r="9.4"/><path d="M9.2 9a2.88 2.88 0 1 1 4.55 2.4C12.42 12.2 12 12.52 12 14m0 3h.01"/>',
  audio: '<path d="M3 9h4l5-4v14l-5-4H3Zm13-1a6.5 6.5 0 0 1 0 8m3-11a10.2 10.2 0 0 1 0 14"/>',
  muted: '<path d="M3 9h4l5-4v14l-5-4H3Zm13 .4 5 5m-5 0 5-5"/>',
  moon: '<path d="M20.6 14.2A9 9 0 0 1 9.8 3.4a8.9 8.9 0 1 0 10.8 10.8Z"/>',
  sun: '<circle cx="12" cy="12" r="4.5"/><path d="M12 1.7V4m0 16v2.3M1.7 12H4m16 0h2.3M4.7 4.7l1.6 1.6m11.4 11.4 1.6 1.6m0-14.6-1.6 1.6M6.3 17.7l-1.6 1.6"/>',
  arrow: '<path d="M4 12h16m-7-7 7 7-7 7"/>',
  back: '<path d="M20 12H4m7 7-7-7 7-7"/>',
  next: '<path d="m9 5 7 7-7 7"/>',
  prev: '<path d="m15 5-7 7 7 7"/>',
  close: '<path d="M5 5l14 14M19 5 5 19"/>',
  check: '<path d="M4 12l5 5L20 6"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  person:
    '<circle cx="12" cy="6.5" r="3.7"/><path d="M4.5 21v-2.6c0-3.2 2.6-5.3 7.5-5.3s7.5 2.1 7.5 5.3V21Z"/>',
  passengers:
    '<circle cx="9" cy="7.3" r="3.5"/><path d="M2.4 20v-1.4c0-3.2 2.6-5 6.6-5s6.6 1.8 6.6 5V20m.4-16c4.1.4 4.3 6.1.1 6.7m2.4 3.5c2.5.9 3.1 2.9 3.1 5.6"/>',
  engines:
    '<rect x="4.5" y="2.5" width="15" height="15.5" rx="4"/><path d="M5 10h14M9 18l-3 3.5M15 18l3 3.5M8.5 14h.1m6.8 0h.1"/>',
  cars: '<rect x="2" y="5" width="20" height="12" rx="3"/><path d="M6 9v3m4-3v3m4-3v3m4-3v3M6 20h2m8 0h2"/>',
  crossings: '<path d="M1.5 15h21M6 20V4m12 16V4M2 11q3-1 4-6 6 14 12 0 1 5 4 6"/>',
  hubs: '<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="4.8"/>',
  lines:
    '<circle cx="4.5" cy="18" r="2.5"/><circle cx="19.5" cy="6" r="2.5"/><path d="M7 18h2.2q2.8 0 2.8-2.8V8.8Q12 6 14.8 6H17"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
  minus: '<path d="M5 12h14"/>',
  undo: '<path d="M10 4 4 10l6 6M4 10h10a6.5 6.5 0 0 1 6.5 6.5V19"/>',
  fit: '<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/><circle cx="12" cy="12" r="3.5"/>',
  zoom: '<circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5M7 10.5h7M10.5 7v7"/>',
  loop: '<path d="M20.5 12a8.5 8.5 0 1 1-2.1-5.6M19 2v5h-5"/>',
  delete: '<path d="M3.5 6h17M9 6V3h6v3M6 6l1 15h10l1-15m-8 4v7m4-7v7"/>',
  change: '<path d="M4 7h16l-4-4M20 17H4l4 4"/>',
  edit: '<path d="m4 16 12-12q1-1 2 0l2 2q1 1 0 2L8 20l-5 1Zm10-10 4 4"/>',
  move: '<path d="M12 2v20M2 12h20M9 5l3-3 3 3M5 9l-3 3 3 3m10 4-3 3-3-3m10-10 3 3-3 3"/>',
  home: '<path d="M2 11 12 3l10 8m-17-1v11h5v-7h4v7h5V10"/>',
  clock: '<circle cx="12" cy="12" r="9.3"/><path d="M12 6v6l3 2"/>',
  map: '<path d="M2 5.5 9 3l6 2.5L22 3v15.5L15 21l-6-2.5L2 21ZM9 3v15.5M15 5.5V21"/>',
  pin: '<path d="M19 10q0 4-7 11-7-7-7-11a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.3"/>',
  medal: '<circle cx="12" cy="9" r="6"/><path d="M8 14 6 22l6-3 6 3-2-8"/>',
  warning: '<path d="M12 3 2 21h20Zm0 6v5m0 3h.01"/>',
  lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M7 10V8a5 5 0 0 1 10 0v2m-5 4v3"/>',
};
export function icon(name, size = 22) {
  const art = typeof name === 'number' ? '<path d="' + symbolPath(name) + '"/>' : paths[name];
  if (!art) throw new Error('Unknown icon ' + name);
  return (
    '<svg aria-hidden="true" width="' +
    size +
    '" height="' +
    size +
    '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round">' +
    art +
    '</svg>'
  );
}
export const mark =
  '<svg class="mark" viewBox="0 0 100 46" aria-hidden="true" fill="none" stroke-width="10.5" stroke-linecap="round" stroke-linejoin="round"><path d="M6 39h4q5 0 9-4l24-24q4-4 9-4h4" stroke="var(--red)"/><path d="M25 39h4q5 0 9-4l24-24q4-4 9-4h4" stroke="var(--gold)"/><path d="M44 39h4q5 0 9-4l24-24q4-4 9-4h4" stroke="var(--teal)"/></svg>';
