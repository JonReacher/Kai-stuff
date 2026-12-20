import { newGame, Network, DAY, WEEK, LIMIT, GRACE, weekdays } from './game.js';
import { cities, colors, names, types, distance } from './cities.js';
import { View, letter } from './view.js';
import { icon } from './icons.js';

const $ = (s) => document.querySelector(s);
const board = $('#board'),
  modal = $('#modal'),
  tools = $('#tools');
const action = (a) => document.querySelector('[data-act="' + a + '"]');
const view = new View();
const storageKey = 'bayline-draw-v2';
let game,
  speed = 1,
  lastSpeed = 1,
  muted = false,
  audio,
  touched = false,
  saveAt = 0;
let selected = null,
  focus = null,
  start = null,
  dialogId = '',
  pendingCity = 0,
  relaxed = false,
  blank = true;
let drag = null,
  gesture = null,
  toastTimer,
  previous = 0,
  accumulator = 0;
const pointers = new Map();
const button = (id, label, glyph, cls = '', disabled = false) =>
  '<button data-act="' +
  id +
  '" class="' +
  cls +
  '" ' +
  (disabled ? 'disabled' : '') +
  ' title="' +
  label +
  '">' +
  (glyph ? icon(glyph, 19) : '') +
  (cls.includes('only') ? '' : label) +
  '</button>';
const closeButton = button('close', 'Close', 'close', 'close only');
const badge = (i) =>
  '<span class="badge ' +
  (i === 2 ? 'gold' : '') +
  '" style="--color:' +
  colors[i] +
  '">' +
  letter(i) +
  '</span>';
const option = (id, title, info, glyph, chosen = false) =>
  '<button class="option ' +
  (chosen ? 'chosen' : '') +
  '" data-act="' +
  id +
  '">' +
  icon(glyph, 24) +
  '<span>' +
  title +
  (info ? '<small>' + info + '</small>' : '') +
  '</span>' +
  (chosen ? icon('check') : '') +
  '</button>';
const row = (label, value) => '<div class="row">' + label + '<b>' + value + '</b></div>';
const count = (n) => n.toLocaleString('en-US');

for (const el of document.querySelectorAll('[data-icon]')) el.innerHTML = icon(el.dataset.icon);
for (const b of document.querySelectorAll('button[title]')) b.setAttribute('aria-label', b.title);

function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify({ s: game.s, muted, detailed: view.detailed, best: best() }));
  } catch {
    /* The game also runs with storage disabled. */
  }
}
let record = 0;
function best() {
  return (record = Math.max(record, game.s.passengers));
}
function restore() {
  try {
    const data = JSON.parse(localStorage.getItem(storageKey));
    if (data?.s?.routes && cities[data.s.cityIndex]) {
      record = data.best || 0;
      muted = data.muted;
      view.detailed = !!data.detailed;
      speed = 0;
      return new Network(data.s);
    }
  } catch {
    /* Start fresh on invalid saves. */
  }
  return newGame();
}
function unlock() {
  touched = true;
  if (!muted && window.AudioContext) {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') audio.resume();
  }
}
function chime(note = 0, long = false) {
  if (muted || !audio || audio.state !== 'running') return;
  const t = audio.currentTime,
    osc = audio.createOscillator(),
    volume = audio.createGain();
  const duration = long ? 0.85 : 0.2;
  osc.frequency.value = 329.63 * Math.pow(2, note / 12);
  volume.gain.setValueAtTime(0, t);
  volume.gain.linearRampToValueAtTime(long ? 0.055 : 0.025, t + 0.013);
  volume.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(volume);
  volume.connect(audio.destination);
  osc.start();
  osc.stop(t + duration);
}
function toast(text, seconds = 3.2, action = 'dismiss') {
  const el = $('#toast');
  clearTimeout(toastTimer);
  el.dataset.act = action;
  el.textContent = text;
  el.hidden = !text;
  if (text) toastTimer = setTimeout(() => (el.hidden = true), seconds * 1000);
}

function updateTime() {
  const t = game.s.time / DAY;
  $('#hour').setAttribute('transform', 'rotate(' + (t * 24 + 6) * 30 + ' 15 15)');
  $('#minute').setAttribute('transform', 'rotate(' + t * 24 * 360 + ' 15 15)');
  $('#day').textContent = weekdays[game.day % 7];
  $('#clock').classList.toggle('rush', game.rush);
  $('#score').textContent = count(game.s.passengers);
}
function awaitingLine() {
  return game.s.time === 0 && game.available === game.s.fleet;
}
function status() {
  $('#intro').hidden = !awaitingLine() || !tools.hidden;
  updateTime();
  action('pause').innerHTML = icon(speed ? 'pause' : 'play');
  action('pause').title = (speed ? 'Pause' : 'Play') + ' (Space)';
  action('pause').setAttribute('aria-label', action('pause').title);
  action('pause').classList.toggle('active', speed === 0);
  action('fast').classList.toggle('active', speed === 2);
  action('fast').setAttribute('aria-pressed', speed === 2);
  action('sound').innerHTML = icon(muted ? 'mute' : 'volume');
  action('sound').setAttribute('aria-pressed', !muted);
  action('undo').disabled = !game.s.history.length;
  $('#trains').textContent = game.available;
  $('#bridges').textContent = game.freeBridges;
  $('#carriages').textContent = game.spareCars;
  $('#city').textContent = game.city.name;
  document.title = 'Bayline · ' + game.city.name;
}
function stationKeys() {
  $('#keys').innerHTML = game.stations
    .map((n) => {
      const p = view.node(n.id);
      const label =
        names[n.type] +
        ' station ' +
        (n.id + 1) +
        ', ' +
        (game.atStation[n.id].map(letter).join(' ') || 'unserved');
      return (
        '<button style="left:' +
        p.x +
        'px;top:' +
        p.y +
        'px" aria-label="' +
        label +
        '" data-act="node-' +
        n.id +
        '"></button>'
      );
    })
    .join('');
}
function routes() {
  const el = $('#lines');
  el.innerHTML = game.lines
    .map(({ stops }, i) => {
      const open = stops.length > 0;
      const label = open ? 'Edit line ' + letter(i) : 'New line ' + letter(i);
      return (
        '<button data-act="route-' +
        i +
        '" title="' +
        label +
        '" aria-label="' +
        label +
        '" aria-pressed="' +
        (i === selected) +
        '" class="route ' +
        (open ? '' : 'empty ') +
        (i === selected ? 'selected ' : '') +
        (i === 2 ? 'gold' : '') +
        '" style="--color:' +
        colors[i] +
        '">' +
        (open ? letter(i) : icon('plus')) +
        '</button>'
      );
    })
    .join('');
  stationKeys();
  status();
}
function setSpeed(next) {
  if (next && awaitingLine()) {
    toast('Connect two stations to start service');
    return;
  }
  speed = next;
  if (speed) lastSpeed = speed;
  status();
  toast('');
  chime(speed === 0 ? -5 : 3);
}
function makeGame(next) {
  game = next;
  pendingCity = game.s.cityIndex;
  relaxed = game.s.relaxed;
  blank = !!game.s.blank;
  if (awaitingLine()) speed = 0;
  view.setGame(game);
  select();
  toast('');
  if (game.s.loss !== null) show('loss');
  else if (game.s.choice) show('week');
}
function select(line = null, node = null, first = null) {
  view.selected = selected = line;
  view.focus = focus = node;
  start = first;
  view.dirty = true;
  tools.hidden = line === null && node === null;
  routes();
  if (tools.hidden) return;
  let html = '';
  if (line !== null) {
    const l = game.lines[line],
      { stops } = l,
      loop = stops.length > 2 && stops[0] === stops.at(-1);
    html = badge(line);
    if (!stops.length) {
      html += '<b>' + (first === null ? 'Tap the first station' : 'Tap another station') + '</b>';
    } else {
      html +=
        '<small>' +
        (loop ? 'Loop · Drag track to add stops' : 'Tap a station to extend') +
        '</small>' +
        button(
          'manage-' + line,
          l.trains.length + ' ' + (l.trains.length === 1 ? 'train' : 'trains'),
          'train',
        ) +
        button('loop-' + line, loop ? 'Open loop' : 'Loop', 'loop', '', stops.length < 3) +
        button('delete-' + line, 'Remove line', 'trash', 'only');
    }
  }
  if (node !== null && first === null) {
    const n = game.s.nodes[node];
    const lines = game.atStation[node];
    if (line === null) {
      html =
        icon(types[n.type]) +
        '<b>' +
        names[n.type] +
        '</b><small id="waiting">' +
        n.queue.length +
        ' waiting</small>';
      html += lines.map((i) => button('route-' + i, letter(i), '', '')).join('');
      const free = game.lines.findIndex((l) => !l.stops.length);
      if (free !== -1) html += button('from-' + node, 'New line', 'plus');
      if (!lines.length) html += button('connect-' + node, 'Connect', 'line', 'primary');
    } else {
      html = badge(line) + '<b>' + names[n.type] + '</b>' + button('remove-' + node, 'Remove stop', 'minus');
    }
  }
  tools.innerHTML = html + closeButton;
}
function edit(line, stops, trains, cars) {
  const first = awaitingLine();
  const error = game.edit(line, stops, trains, cars);
  if (error) {
    chime(-9);
    toast(error);
    return false;
  }
  if (first && !awaitingLine()) speed = lastSpeed = 1;
  chime([0, 4, 7, 11, 12, 14, 16][line], true);
  view.dirty = true;
  toast('');
  routes();
  save();
  return true;
}
function afterEdit(i, stops) {
  if (edit(i, stops)) select(game.lines[i].stops.length ? i : null);
}
function extend(i, id) {
  const stops = game.lines[i].stops.slice();
  if (stops.includes(id)) {
    select(i, id);
    return;
  }
  if (stops.length === 0) {
    if (start === null || start === id) {
      select(i, id, id);
      return;
    }
    stops.push(start);
  }
  if (stops[0] === stops.at(-1) && stops.length > 1) {
    const j = closestSegment(i, id);
    stops.splice(j + 1, 0, id);
  } else if (distance(view.node(id), view.node(stops[0])) < distance(view.node(id), view.node(stops.at(-1))))
    stops.unshift(id);
  else stops.push(id);
  afterEdit(i, stops);
}
function closestSegment(i, id) {
  const stops = game.lines[i].stops;
  let score = Infinity,
    index = 0;
  for (let j = 1; j < stops.length; j++) {
    const d =
      game.edge(stops[j - 1], id).length + game.edge(id, stops[j]).length - game.tracks[i][j - 1].length;
    if (d < score) {
      score = d;
      index = j - 1;
    }
  }
  return index;
}
function tapStation(id) {
  chime(game.s.nodes[id].type + 2);
  if (awaitingLine() && selected === null) select(0, id, id);
  else if (selected !== null) extend(selected, id);
  else if (focus === id) select();
  else select(null, id);
}
function dragPlan(d) {
  const a = d.node;
  if (a === null) {
    const t = d.track;
    if (!t || t.end) return null;
    const stops = game.lines[t.l].stops;
    return { l: t.l, from: stops.slice(t.i, t.i + 2), insert: t.i + 1 };
  }
  let l = d.track?.end ? d.track.l : selected;
  if (l === null)
    l =
      game.atStation[a].find((i) => {
        const s = game.lines[i].stops;
        return s[0] !== s.at(-1) && [s[0], s.at(-1)].includes(a);
      }) ?? game.lines.findIndex((l) => !l.stops.length);
  if (l < 0) return { error: 'Select a line or drag a track to a new stop' };
  const stops = game.lines[l].stops;
  if (!stops.length) return { l, from: [a], fresh: true };
  if (stops[0] !== stops.at(-1) && [stops[0], stops.at(-1)].includes(a))
    return { l, from: [a], insert: stops[0] === a ? 0 : stops.length };
  if (!stops.includes(a)) return { l, from: [a], reverse: true };
  return { error: 'Drag a line end to extend, or drag a track to add a stop' };
}
function finishDrag(plan, to) {
  if (plan.error) {
    toast(plan.error);
    return;
  }
  if (to === null) to = plan.via?.at(-1) ?? null;
  if (to === null || plan.from.includes(to)) return;
  const { l, from, insert, fresh, reverse, via = [] } = plan;
  const stops = game.lines[l].stops.slice();
  const path = via.at(-1) === to ? via : [...via, to];
  const neighbor = insert === 0 ? stops[1] : stops.at(-2);
  if (!fresh && !reverse && from.length === 1 && path.length === 1 && to === neighbor) {
    // Pull a terminus back to the preceding stop to shorten the line.
    if (insert === 0) stops.shift();
    else stops.pop();
  } else if (fresh) stops.push(from[0], ...path);
  else if (reverse) {
    if (to === stops[0]) stops.unshift(from[0]);
    else if (to === stops.at(-1)) stops.push(from[0]);
    else {
      toast('Connect to either end of line ' + letter(l));
      return;
    }
  } else stops.splice(insert, 0, ...(insert === 0 ? path.reverse() : path));
  if (edit(l, stops)) select();
}

const point = (e) => ({ x: e.clientX, y: e.clientY });
function pinch() {
  const [a, b] = pointers.values();
  return { distance: distance(a, b), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}
board.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || modal.open) return;
  unlock();
  const p = point(e);
  board.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, p);
  if (pointers.size > 1) {
    drag = null;
    gesture = pinch();
    view.preview = null;
    return;
  }
  const node = view.hit(p),
    track = node === null ? view.trackHit(p) : null;
  drag = { p, node, track, panX: view.panX, panY: view.panY };
  if (track?.end) {
    const stops = game.lines[track.l].stops;
    drag.node = track.end === 1 ? stops[0] : stops.at(-1);
  }
});
board.addEventListener('pointermove', (e) => {
  const p = point(e);
  if (pointers.has(e.pointerId)) pointers.set(e.pointerId, p);
  if (gesture && pointers.size >= 2) {
    const now = pinch();
    view.changeZoom((view.zoom * now.distance) / Math.max(1, gesture.distance), gesture);
    view.panX += now.x - gesture.x;
    view.panY += now.y - gesture.y;
    view.camera();
    gesture = now;
    return;
  }
  const id = view.hit(p);
  view.hover = id;
  if (!drag) {
    board.style.cursor = id !== null || view.trackHit(p) ? 'pointer' : 'grab';
    return;
  }
  if (!drag.moved && distance(p, drag.p) < 6) return;
  drag.moved = true;
  drag.plan ??= dragPlan(drag);
  if (drag.plan) {
    if (!drag.plan.error) {
      const plan = drag.plan;
      if (
        plan.from.length === 1 &&
        !plan.reverse &&
        id !== null &&
        distance(view.node(id), p) < 22 * view.k
      ) {
        const via = (plan.via ??= []);
        const previous = via.length > 1 ? via.at(-2) : plan.from[0];
        if (id === previous) via.pop();
        else if (id !== plan.from[0] && !via.includes(id)) {
          via.push(id);
          chime(5);
        }
      }
      view.preview = { ...plan, p, to: id };
    }
  } else {
    view.follow = false;
    view.transition = null;
    view.panX = drag.panX + p.x - drag.p.x;
    view.panY = drag.panY + p.y - drag.p.y;
    view.camera();
  }
});
board.addEventListener('pointerup', (e) => {
  pointers.delete(e.pointerId);
  const d = drag;
  drag = null;
  view.preview = null;
  view.hover = null;
  if (gesture) {
    if (pointers.size < 2) gesture = null;
    stationKeys();
    return;
  }
  if (!d) return;
  if (d.moved) {
    if (d.plan) finishDrag(d.plan, view.hit(point(e)));
    else stationKeys();
  } else if (d.track) select(d.track.l === selected ? null : d.track.l);
  else if (d.node !== null) tapStation(d.node);
  else select();
});
board.addEventListener('pointercancel', () => {
  pointers.clear();
  gesture = drag = view.preview = view.hover = null;
});
board.addEventListener('pointerleave', () => (view.hover = null));
board.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    const pixels = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? view.h : 1);
    view.changeZoom(view.zoom * Math.exp(-pixels * 0.0016), point(e));
    stationKeys();
  },
  { passive: false },
);
board.oncontextmenu = (e) => {
  e.preventDefault();
  select();
};

function fleetRow(i, car = false) {
  const l = game.lines[i],
    n = car ? l.cars : l.trains.length;
  const step = (delta, disabled) =>
    button(
      (car ? 'car' : 'train') + '-' + i + '-' + delta,
      delta === 'up' ? 'Add' : 'Remove',
      delta === 'up' ? 'plus' : 'minus',
      'btn only',
      disabled,
    );
  return (
    '<div class="row">' +
    badge(i) +
    '<span>' +
    (car ? 'Carriages' : 'Trains') +
    '<small>' +
    (car ? 6 + l.cars * 4 + ' seats per train' : l.stops.length + ' stops') +
    '</small></span>' +
    step('down', n <= (car ? 0 : 1)) +
    '<b>' +
    n +
    '</b>' +
    step('up', car ? n >= 2 || !game.spareCars : n >= l.stops.length || !game.available) +
    '</div>'
  );
}
function dismiss() {
  modal.close();
  dialogId = '';
  previous = performance.now();
}
function show(id) {
  let title,
    body,
    mandatory = false;
  const s = game.s;
  const [kind, num] = id.split('-'),
    i = Number(num);
  const submit = (act, text) => button(act, text, null, 'submit primary');
  if (kind === 'help') {
    title = 'How to play';
    body =
      '<p>Drag between stations to start the clock. Each small shape is a rider. Get them to a station with the same symbol. Riders change trains at shared stations.</p>' +
      '<div class="legend">' +
      types.map((t, i) => '<span>' + icon(t, 17) + names[i] + '</span>').join('') +
      '</div>' +
      '<h3>Build your network</h3><p>Drag through several stations to connect them. Start at a line end to extend it. Pull a track onto a station to insert a stop. Drag an end back one stop to shorten a line. Or select a color and tap stations. Use + to start a new route.</p>' +
      '<h3>Keep trains moving</h3><p>Tap a train in the toolbar to assign your fleet. Each train has six seats. A carriage adds four seats per train on its line. Water crossings use bridges.</p>' +
      '<p>Above eight waiting riders, a red ring fills in ' +
      GRACE +
      ' seconds. Clear the crowd before it closes. Earn new equipment every week.</p>' +
      '<p>Pinch, scroll or use + and − to zoom. Drag empty space to pan. Use the fit button or 0 to see the entire city. Space pauses, F speeds up and Ctrl + Z undoes a change.</p>' +
      submit('close', 'Got it');
  } else if (kind === 'menu') {
    title = 'Bayline';
    body =
      '<p>' +
      game.city.name +
      ' · Week ' +
      s.week +
      ' · ' +
      (s.relaxed ? 'Relaxed' : 'Standard') +
      '</p>' +
      option('stats', 'Service report', 'View ridership and network stats', 'people') +
      option('cities', 'New network', 'Choose a city and mode', 'pin') +
      option('detail', view.detailed ? 'Show diagram' : 'Show illustrated map', '', 'line') +
      option('help', 'How to play', '', 'help') +
      option('sound', 'Sound ' + (muted ? 'off' : 'on'), '', muted ? 'mute' : 'volume') +
      (document.fullscreenEnabled ? option('full', 'Toggle fullscreen', '', 'fullscreen') : '') +
      option('restart', 'Restart city', '', 'restart') +
      submit('close', 'Back to map');
  } else if (kind === 'cities') {
    title = 'Choose a city';
    body =
      '<p>Starting a network replaces your current game.</p>' +
      cities.map((c, i) => option('pick-' + i, c.name, c.description, 'pin', i === pendingCity)).join('') +
      '<h3>Starting network</h3><div class="choice">' +
      ['Build from scratch', 'Demo network']
        .map((m, i) => button('blank-' + (1 - i), m, null, +blank === 1 - i ? 'chosen' : ''))
        .join('') +
      '</div>' +
      '<h3>Game mode</h3><div class="choice">' +
      ['Standard', 'Relaxed']
        .map((m, i) => button('mode-' + i, m, null, +relaxed === i ? 'chosen' : ''))
        .join('') +
      '</div><p>' +
      (relaxed
        ? 'Build at your own pace. Overcrowding never ends the game.'
        : 'Keep every station below its crowd limit to stay in service.') +
      '</p>' +
      submit('new', 'Start network');
  } else if (kind === 'restart') {
    title = 'Restart ' + game.city.name + '?';
    body =
      '<p>This replaces your current network. Your best score stays saved.</p>' +
      submit('again', 'Restart city') +
      button('close', 'Cancel', null, 'submit');
  } else if (kind === 'stats') {
    title = 'Service report';
    const mins = Math.floor((s.time * 24 * 60) / DAY) % 60;
    body =
      '<p>' +
      game.city.name +
      ' · Week ' +
      s.week +
      ' · ' +
      weekdays[game.day % 7] +
      ' ' +
      String(game.hour).padStart(2, '0') +
      ':' +
      String(mins).padStart(2, '0') +
      (game.rush ? ' · Rush hour' : '') +
      '</p>' +
      '<div class="big">' +
      count(s.passengers) +
      '</div>Passengers delivered' +
      row('Personal best', count(best())) +
      row('Stations served', game.atStation.filter((a) => a.length).length + ' / ' + s.open) +
      row(
        'Waiting',
        game.stations.reduce((a, n) => a + n.queue.length, 0),
      ) +
      row('Trains in service', s.fleet - game.available) +
      row('Bridges in use', game.usedBridges()) +
      row('Next upgrade', Math.ceil((s.week * WEEK - s.time) / DAY) + ' days') +
      submit('close', 'Back to map');
  } else if (kind === 'bridges') {
    title = 'River crossings';
    body =
      '<p>Each crossing needs a bridge. Lines sharing the same stretch of track also share its bridges. Reclaim bridges by removing a crossing.</p>' +
      row('In use', game.usedBridges()) +
      row('Available', game.freeBridges) +
      '<p>Pick a bridge upgrade at the end of the week to add two more.</p>' +
      submit('close', 'Back to map');
  } else if (['fleet', 'carriages', 'manage'].includes(kind)) {
    title = kind === 'manage' ? 'Line ' + letter(i) : kind === 'fleet' ? 'Train depot' : 'Carriages';
    body =
      '<p>' +
      game.available +
      ' spare trains · ' +
      game.spareCars +
      ' spare carriages</p>' +
      game.lines
        .map((l, j) =>
          !l.stops.length
            ? ''
            : kind === 'manage'
              ? i === j
                ? fleetRow(j) + fleetRow(j, true)
                : ''
              : fleetRow(j, kind === 'carriages'),
        )
        .join('') +
      '<p>Each carriage adds four seats to every train on that line.</p>' +
      (kind === 'manage'
        ? ''
        : option(
            kind === 'fleet' ? 'carriages' : 'fleet',
            kind === 'fleet' ? 'Manage carriages' : 'Manage trains',
            '',
            kind === 'fleet' ? 'car' : 'train',
          )) +
      submit('close', 'Done');
  } else if (kind === 'week') {
    mandatory = true;
    title = 'Week ' + s.week;
    body =
      '<p><b>' +
      count(s.passengers) +
      ' riders delivered.</b> A new train joins your fleet. Pick one more upgrade for the week ahead.</p>' +
      option('reward-bridges', 'Two bridges', 'Open new water crossings', 'bridge') +
      option('reward-cars', 'Two carriages', 'Increase your train capacity', 'car') +
      (game.lines.length < colors.length
        ? option('reward-line', 'New line', 'Unlock line ' + letter(game.lines.length), 'line')
        : option('reward-train', 'Extra train', 'Run more frequent service', 'train'));
  } else if (kind === 'loss') {
    title = 'Service suspended';
    mandatory = true;
    body =
      '<p>' +
      names[s.nodes[s.loss].type] +
      ' station stayed overcrowded for too long.</p>' +
      '<div class="big">' +
      count(s.passengers) +
      '</div>Passengers delivered' +
      row('Days in service', game.day + 1) +
      row('Best score', count(best())) +
      submit('again', 'Play again') +
      button('continue', 'Continue in relaxed mode', null, 'submit');
  } else return;
  dialogId = id;
  toast('');
  modal.innerHTML = '<h2>' + title + '</h2>' + (mandatory ? '' : closeButton) + body;
  if (!modal.open) modal.showModal();
}
modal.addEventListener('cancel', (e) => {
  e.preventDefault();
  if (!['week', 'loss'].includes(dialogId)) dismiss();
});
modal.addEventListener('click', (e) => {
  if (e.target !== modal || ['week', 'loss'].includes(dialogId)) return;
  const r = modal.getBoundingClientRect();
  if (e.clientX < r.left || e.clientY < r.top || e.clientX > r.right || e.clientY > r.bottom) dismiss();
});
function act(id) {
  const [kind, n, dir] = id.split('-'),
    i = Number(n),
    l = game.lines[i];
  switch (kind) {
    case 'dismiss':
      toast('');
      break;
    case 'close':
      if (modal.open) dismiss();
      else select();
      break;
    case 'route':
      select(i === selected ? null : i);
      chime(i * 2);
      break;
    case 'node':
      tapStation(i);
      break;
    case 'from':
      select(
        game.lines.findIndex((l) => !l.stops.length),
        i,
        i,
      );
      break;
    case 'connect': {
      let winner = null,
        cost = Infinity;
      game.lines.forEach(({ stops }, j) => {
        if (!stops.length) return;
        const pos = closestSegment(j, i),
          next = stops.slice();
        const d =
          game.edge(stops[pos], i).length + game.edge(i, stops[pos + 1]).length - game.tracks[j][pos].length;
        next.splice(pos + 1, 0, i);
        if (d < cost) {
          winner = [j, next];
          cost = d;
        }
        if (stops[0] !== stops.at(-1))
          for (const end of [0, stops.length - 1]) {
            const d = game.edge(stops[end], i).length;
            if (d < cost) {
              winner = [j, end === 0 ? [i, ...stops] : [...stops, i]];
              cost = d;
            }
          }
      });
      if (winner) {
        if (edit(...winner)) select();
      } else select(0, i, i);
      break;
    }
    case 'remove': {
      const s = game.lines[selected].stops,
        closed = s[0] === s.at(-1);
      const next = (closed ? s.slice(0, -1) : s).filter((a) => a !== i);
      if (closed && next.length > 2) next.push(next[0]);
      afterEdit(selected, next);
      break;
    }
    case 'delete':
      if (edit(i, [])) select();
      break;
    case 'loop':
      afterEdit(i, l.stops[0] === l.stops.at(-1) ? l.stops.slice(0, -1) : [...l.stops, l.stops[0]]);
      break;
    case 'train':
    case 'car': {
      const change = dir === 'up' ? 1 : -1;
      if (
        edit(
          i,
          l.stops.slice(),
          l.trains.length + (kind === 'train' ? change : 0),
          l.cars + (kind === 'car' ? change : 0),
        )
      ) {
        if (selected !== null) select(selected);
        show(dialogId);
      }
      break;
    }
    case 'undo':
      game.undo();
      if (awaitingLine()) speed = 0;
      select();
      chime(-2);
      save();
      break;
    case 'pause':
      setSpeed(speed ? 0 : lastSpeed);
      break;
    case 'fast':
      setSpeed(speed === 2 ? 1 : 2);
      break;
    case 'detail':
      view.detailed = !view.detailed;
      view.terrain = true;
      dismiss();
      save();
      break;
    case 'sound':
      muted = !muted;
      if (!muted) {
        unlock();
        chime(7);
      }
      status();
      if (modal.open) show('menu');
      save();
      break;
    case 'in':
    case 'out':
    case 'fit':
      if (kind === 'fit') {
        view.fitCity();
        toast('');
      } else view.changeZoom(view.zoom * (kind === 'in' ? 1.3 : 1 / 1.3));
      stationKeys();
      break;
    case 'full':
      (document.fullscreenElement
        ? document.exitFullscreen()
        : document.documentElement.requestFullscreen()
      ).catch(() => toast('Fullscreen is unavailable'));
      break;
    case 'cities':
      pendingCity = game.s.cityIndex;
      relaxed = game.s.relaxed;
      blank = true;
      show(id);
      break;
    case 'pick':
      pendingCity = i;
      show('cities');
      break;
    case 'blank':
      blank = !!i;
      show('cities');
      break;
    case 'mode':
      relaxed = !!i;
      show('cities');
      break;
    case 'new':
    case 'again':
      dismiss();
      speed = lastSpeed = 1;
      best();
      makeGame(
        kind === 'again'
          ? newGame(game.s.cityIndex, game.s.relaxed, Date.now(), game.s.blank)
          : newGame(pendingCity, relaxed, Date.now(), blank),
      );
      save();
      break;
    case 'reward':
      game.reward(n);
      dismiss();
      select();
      save();
      chime(12, true);
      break;
    case 'continue':
      game.s.loss = null;
      game.s.relaxed = true;
      for (const n of game.stations) n.risk = 0;
      dismiss();
      save();
      break;
    default:
      show(id);
  }
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]');
  if (!b || b.disabled) return;
  unlock();
  act(b.dataset.act);
});
let keyboardFocus = false;
document.addEventListener('pointerdown', () => (keyboardFocus = false));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Tab') keyboardFocus = true;
  if (modal.open || e.repeat) return;
  if (e.key === ' ' && keyboardFocus && document.activeElement?.matches('button')) return;
  const key = e.key.toLowerCase();
  const id =
    e.ctrlKey || e.metaKey
      ? key === 'z'
        ? 'undo'
        : null
      : {
          ' ': 'pause',
          f: 'fast',
          m: 'sound',
          '?': 'help',
          '+': 'in',
          '=': 'in',
          '-': 'out',
          0: 'fit',
          escape: 'close',
        }[key];
  if (id) {
    e.preventDefault();
    unlock();
    act(id);
  }
});
function frame(now) {
  if (!drag && view.animateCamera(now)) stationKeys();
  let delta = Math.min(0.2, (now - previous) / 1000);
  previous = now;
  const s = game.s;
  if (speed && !document.hidden && !modal.open && !drag?.moved && !gesture) {
    accumulator += Math.max(0, delta) * speed;
    const open = s.open,
      served = s.passengers;
    while (accumulator >= 1 / 30) {
      game.step(1 / 30);
      accumulator -= 1 / 30;
    }
    if (s.passengers > served) chime([0, 4, 7, 9, 12][s.passengers % 5]);
    if (s.open !== open) {
      if (view.follow) view.frameNetwork();
      stationKeys();
      const p = view.node(s.open - 1);
      const outside = !view.follow && (p.x < 22 || p.y < 65 || p.x > view.w - 22 || p.y > view.h - 85);
      if (outside) toast('New station off screen · Tap to fit the city', 5, 'fit');
      else toast('New station · ' + names[s.nodes[s.open - 1].type], 3);
      chime(9, true);
    }
    if (s.choice || s.loss !== null) {
      show(s.choice ? 'week' : 'loss');
      save();
    }
    if (!touched && s.time > 39) {
      setSpeed(0);
      toast('Paused · Press play to resume', 5);
    }
    if (Math.floor(now / 250) !== Math.floor((now - delta * 1000) / 250)) {
      updateTime();
      const waiting = $('#waiting');
      if (waiting && focus !== null) waiting.textContent = s.nodes[focus].queue.length + ' waiting';
    }
    if (now - saveAt > 5000) {
      save();
      saveAt = now;
    }
  }
  // Idle menus and paused maps need no new WebGL frame.
  if (
    view.dirty ||
    view.terrain ||
    view.preview ||
    view.lastTime !== s.time ||
    view.lastHover !== view.hover ||
    view.hadPreview
  ) {
    view.lastTime = s.time;
    view.lastHover = view.hover;
    view.hadPreview = !!view.preview;
    view.draw();
  }
  requestAnimationFrame(frame);
}
window.addEventListener('resize', () => {
  view.resize();
  stationKeys();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (speed) setSpeed(0);
    save();
  }
  previous = performance.now();
});
window.addEventListener('pagehide', save);
document.fonts.ready.then(() => {
  view.terrain = view.dirty = true;
});
makeGame(restore());
requestAnimationFrame(frame);
