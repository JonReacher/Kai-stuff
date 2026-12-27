import { Library } from './storage.js';
import { poster } from './poster.js';
import { theme, label } from './ink.js';
import * as UI from './ui.js';
import { Game } from './simulation.js';
import { Session } from './session.js';
import { Lesson } from './lesson.js';
import { Sound } from './audio.js';
import { paintMiniatures } from './renderer.js';
import { cityById, daily } from './cities.js';

const $ = (id) => document.getElementById(id);
const canvas = $('chart'),
  ctx = canvas.getContext('2d', { alpha: false });
const ui = $('ui'),
  panels = $('panels'),
  toast = $('toast');
let storage;
try {
  storage = window.localStorage;
} catch {}
const store = new Library(storage),
  prefs = store.settings,
  sound = new Sound(prefs);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let width = 0,
  height = 0,
  dpr = 1;
let screen = 'home',
  scene = null,
  choice = null;
let seconds = 0,
  last = 0,
  toastId,
  savedAt = 0,
  failedSave = false,
  painted = false;
let modals = [];
const current = () => modals[modals.length - 1]?.kind;
const params = { canvas, prefs, sound, home: showHome, save, notice, open, covered: () => modals.length > 0 };

function resize() {
  painted = false;
  width = canvas.clientWidth;
  height = canvas.clientHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 3, Math.sqrt(6000000 / (width * height)));
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  scene?.resize(width, height, dpr);
}
function palette() {
  painted = false;
  document.documentElement.classList.toggle('dark', prefs.dark);
  document.documentElement.classList.toggle('still', !prefs.motion);
  document.querySelector('meta[name="theme-color"]').content = theme(prefs.dark).paper;
}
function notice(msg) {
  clearTimeout(toastId);
  toast.textContent = msg;
  toast.classList.add('show');
  toastId = setTimeout(() => toast.classList.remove('show'), 2430);
}
function save() {
  if (!scene || scene.tutorial) return;
  if (!store.save(scene.g) && !failedSave) {
    failedSave = true;
    notice('Device storage is unavailable. This game will only last for this session.');
  }
  savedAt = performance.now();
}

function leave() {
  painted = false;
  ui.removeAttribute('inert');
  ui.removeAttribute('aria-hidden');
  if (scene) scene.destroy();
  scene = null;
  modals = [];
  panels.innerHTML = '';
  sound.playing(false);
  clearTimeout(toastId);
  toast.classList.remove('show');
}
function showHome() {
  save();
  leave();
  screen = 'home';
  ui.innerHTML = UI.home(store);
}
function showAtlas() {
  leave();
  screen = 'atlas';
  ui.innerHTML = UI.atlas(store);
  paintMiniatures(ui, prefs);
}
function setup() {
  screen = 'setup';
  ui.innerHTML = UI.setup(store, choice.city, choice.mode, choice.date);
  paintMiniatures(ui, prefs);
}
function start(g, lesson = null, resumed = false) {
  leave();
  screen = 'game';
  scene = new Session(g, params, lesson, resumed);
  scene.resize(width, height, dpr);
  scene.chart.prepare();
  sound.playing(!resumed);
  if (g.s.award) open('award');
  if (g.s.failed != null) open('failure');
  save();
}
function restore(s) {
  try {
    const game = new Game({ saved: s });
    start(game, null, true);
  } catch (e) {
    console.error(e);
    if (s) store.forget(s);
    showHome();
    notice('This save could not be read. Other cities are still available.');
  }
}
function fresh(config = choice) {
  const { city, mode, date } = config;
  if (mode !== 'daily') {
    prefs.city = city.id;
    prefs.mode = mode;
    store.preferences();
  }
  const seed = config.seed ?? crypto.getRandomValues(new Uint32Array(1))[0];
  start(new Game({ city, mode, seed, date }));
}
function retry(same) {
  if (scene.tutorial) {
    const lesson = new Lesson();
    return start(lesson.game, lesson);
  }
  const { s, city } = scene.g;
  fresh({ city, mode: s.mode, date: s.date, seed: same || s.mode === 'daily' ? s.seed : undefined });
}
function open(kind, arg) {
  modals.push({ kind, arg });
  sound.playing(false);
  scene?.input.release();
  drawPanel();
}
function close() {
  if (!current() || ['failure', 'award'].includes(current())) return;
  modals.pop();
  drawPanel();
}
function drawPanel() {
  painted = false;
  const kind = current(),
    arg = modals[modals.length - 1]?.arg;
  let html = '';
  if (kind === 'pause') {
    html = scene.tutorial
      ? UI.modal(
          'Tutorial paused',
          `<div class="menu-list">
      ${UI.row('close', 'play', 'Continue lesson')}${UI.row('restart', 'loop', 'Restart tutorial')}
      ${UI.row('settings', 'settings', 'Settings')}${UI.row('home', 'home', 'End tutorial')}</div>`
        )
      : UI.pause(scene.g, store);
  }
  if (kind === 'settings') html = UI.settings(prefs);
  if (kind === 'help') html = UI.controls();
  if (kind === 'failure') {
    const g = scene.g;
    html = UI.result(g, store.high(g.s.city, g.s.mode, g.s.date));
  }
  if (kind === 'award') html = UI.award(scene.g);
  if (kind === 'delete')
    html = UI.confirm(
      'Delete line ' + label(arg) + '?',
      'Its trains and equipment will return to the depot. Riders will wait at stations.',
      'confirm-delete:' + arg,
      'Delete'
    );
  if (kind === 'restart')
    html = UI.confirm(
      'Restart this map?',
      'Start again with the same stations and timetable. Your best score will be kept.',
      'confirm-restart',
      'Restart'
    );
  if (kind === 'replace')
    html = UI.confirm(
      'Start a new game?',
      'This will replace your current save for ' + choice.city.name + ' in this mode. Other saves are kept.',
      'confirm-start',
      'New game'
    );
  panels.innerHTML = html;
  ui.setAttribute('aria-hidden', String(!!kind));
  if (kind) {
    ui.setAttribute('inert', '');
    const button = panels.querySelector('button');
    button?.focus({ preventScroll: true });
  } else {
    ui.removeAttribute('inert');
    if (scene) sound.playing(!!scene.speed);
  }
}
function back() {
  if (current()) {
    if (current() === 'failure') showHome();
    else close();
  } else if (screen === 'game') {
    const i = scene.input;
    if (i.gesture || i.tool || i.arm || scene.inspector) i.cancel();
    else open('pause');
  } else if (screen === 'setup' && choice.mode !== 'daily') showAtlas();
  else if (screen !== 'home') showHome();
  else return false;
  return true;
}
function command(action) {
  const [name, ...args] = action.split(':');
  const [a, b] = args.map((x) => (/^\d+$/.test(x) ? Number(x) : x));
  if (name !== 'mute') sound.event('ui');
  switch (name) {
    case 'play':
      showAtlas();
      return;
    case 'city':
      choice = { city: cityById(a), mode: prefs.mode, date: '' };
      setup();
      return;
    case 'mode': {
      choice.mode = a;
      const el = ui.querySelector('.setup-page'),
        scroll = el.scrollTop;
      setup();
      ui.querySelector('.setup-page').classList.remove('enter');
      ui.querySelector('.setup-page').scrollTop = scroll;
      return;
    }
    case 'daily': {
      const { city, seed, day } = daily();
      choice = { city, seed, mode: 'daily', date: day };
      setup();
      return;
    }
    case 'tutorial': {
      const lesson = new Lesson();
      start(lesson.game, lesson);
      return;
    }
    case 'home':
      showHome();
      return;
    case 'resume':
      restore(store.recent());
      return;
    case 'restore':
      restore(store.current(choice.city.id, choice.mode, choice.date));
      return;
    case 'start':
      if (store.current(choice.city.id, choice.mode, choice.date)) open('replace');
      else fresh();
      return;
    case 'confirm-start':
      fresh();
      return;
    case 'confirm-restart':
      retry(true);
      return;
    case 'retry':
      retry(false);
      return;
    case 'confirm-delete':
      close();
      break;
    case 'choose':
      if (scene.g.choose(a)) {
        modals = [];
        drawPanel();
        scene.refresh();
        save();
      }
      return;
    case 'settings':
    case 'restart':
    case 'help':
      open(name);
      return;
    case 'close':
      close();
      return;
    case 'theme':
    case 'motion':
    case 'labels':
    case 'mute': {
      const key = { theme: 'dark', mute: 'muted' }[name] || name;
      prefs[key] = !prefs[key];
      store.preferences();
      palette();
      sound.apply();
      if (screen === 'home') {
        ui.innerHTML = UI.home(store);
        ui.querySelector('.home').classList.remove('enter');
      } else if (scene) scene.refresh();
      else paintMiniatures(ui, prefs);
      if (current() === 'settings') {
        const button = panels.querySelector('[data-action="' + name + '"]');
        button.setAttribute('aria-checked', String(prefs[key]));
      }
      return;
    }
  }
  if (scene?.enabled) scene.command(name, a, b);
}

// WebViews can drop the synthesized click on the very next tap after a
// swipe. Complete touch and pen taps on pointerup, leaving scrolling and
// canceled gestures to the browser. Mouse and keyboard still use click.
const presses = new Map();
let lastTap;
document.addEventListener(
  'pointerdown',
  (e) => {
    document.documentElement.classList.remove('keyboard');
    sound.unlock();
    if (e.pointerType === 'mouse') {
      lastTap = null;
      return;
    }
    const button = e.target.closest('button[data-action]');
    if (button && !button.disabled && !button.dataset.drag && e.isPrimary) {
      presses.set(e.pointerId, { button, x: e.clientX, y: e.clientY });
    }
  },
  { passive: true }
);
document.addEventListener('pointercancel', (e) => presses.delete(e.pointerId));
window.addEventListener('blur', () => presses.clear());
document.addEventListener('pointerup', (e) => {
  const start = presses.get(e.pointerId);
  presses.delete(e.pointerId);
  if (!start || !start.button.isConnected || start.button.disabled) return;
  if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 12) return;
  if (current() && !panels.contains(start.button)) return;
  lastTap = { x: e.clientX, y: e.clientY, time: performance.now(), button: start.button };
  command(start.button.dataset.action);
});
document.addEventListener('click', (e) => {
  const tap = lastTap;
  if (
    e.detail &&
    tap &&
    performance.now() - tap.time < 650 &&
    (tap.button.contains(e.target) || Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 16)
  )
    return;
  if (e.target.classList.contains('scrim') && e.target.dataset.dismiss) return close();
  const button = e.target.closest('[data-action]');
  if (!button || (current() && !panels.contains(button))) return;
  // Draggable equipment already handled pointerup. Keep keyboard activation.
  if (button.dataset.drag && e.detail) return;
  command(button.dataset.action);
});
panels.addEventListener('input', (e) => {
  const input = e.target;
  if (input.type !== 'range') return;
  prefs[input.name] = Number(input.value) / 100;
  input.nextElementSibling.textContent = input.value + '%';
  input.style.setProperty('--pct', input.value + '%');
  sound.apply();
  store.preferences();
});
panels.addEventListener('change', (e) => {
  if (e.target.name === 'sound') sound.event('select');
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Tab') document.documentElement.classList.add('keyboard');
  if (e.key === 'Escape') {
    e.preventDefault();
    back();
    return;
  }
  if (e.target.matches('input')) return;
  if (
    e.code === 'Space' &&
    e.target.matches('button') &&
    document.documentElement.classList.contains('keyboard')
  )
    return;
  if (e.code === 'KeyM') {
    command('mute');
    return;
  }
  if (!scene?.enabled) return;
  sound.unlock();
  const keys = {
    Space: 'speed:' + (scene.speed ? 0 : scene.lastSpeed),
    KeyF: 'speed:' + (scene.speed === 3 ? 1 : 3),
    KeyZ: 'undo',
    Minus: 'zoom-out',
    Equal: 'zoom-in',
    Digit0: 'fit',
    Slash: 'help',
  };
  const name = keys[e.code];
  if (name) {
    e.preventDefault();
    command(name);
  }
});

function pauseBackground() {
  if (scene) {
    scene.input.release();
    if (scene.enabled) scene.setSpeed(0);
    save();
  }
  sound.hide();
}
document.addEventListener('visibilitychange', () => {
  last = performance.now();
  if (document.hidden) pauseBackground();
});
window.addEventListener('pagehide', pauseBackground);
window.addEventListener('resize', resize);
window.baylineBack = back;
window.baylineSuspend = pauseBackground;
if (__TEST__)
  window.testBay = {
    get scene() {
      return scene;
    },
    start,
    command,
    store,
    sound,
    save,
  };

function frame(now) {
  const dt = Math.max(0, Math.min(0.25, (now - last) / 1000));
  last = now;
  if (!document.hidden) {
    seconds += dt;
    const colors = theme(prefs.dark);
    if (scene) {
      scene.tick(dt);
      if (!painted || scene.enabled) scene.draw(ctx, dt);
      if (scene.g.active && scene.enabled && scene.speed) {
        sound.music(scene.g);
        if (now - savedAt >= 3400) save();
      }
    } else if (!painted || (screen === 'home' && prefs.motion && !reduced.matches && !current())) {
      ctx.fillStyle = colors.paper;
      ctx.fillRect(0, 0, width, height);
      if (screen === 'home')
        poster(ctx, width, height, colors, prefs.motion && !reduced.matches ? seconds : 0, height >= width);
    }
    painted = true;
  }
  requestAnimationFrame(frame);
}
resize();
palette();
showHome();
requestAnimationFrame(frame);
