import { FORMAT } from './simulation.js';
import { cityById } from './cities.js';
import { modes } from './growth.js';
import { clamp } from './math.js';

const PREFIX = 'bayline-v' + FORMAT + '/';
const keyFor = (city, mode, date) => (mode === 'daily' ? 'daily-' + date : city + '-' + mode);
const knownMode = (mode) => Object.hasOwnProperty.call(modes, mode);
const defaults = {
  dark: false,
  muted: false,
  sound: 0.66,
  music: 0.34,
  motion: true,
  labels: true,
  city: 'london',
  mode: 'normal',
};

// Keep separate save slots for each city, rule set and daily timetable.
// The index is rebuildable from the slots, so an interrupted write is harmless.
export class Library {
  constructor(store) {
    this.local = store;
    this.working = !!store;
    this.slots = new Map();
    this.best = {};
    const data = this.read('preferences') || {};
    const settings = (this.settings = { ...defaults, ...data });
    for (const k of Object.keys(defaults))
      if (typeof settings[k] !== typeof defaults[k]) settings[k] = defaults[k];
    if (!cityById(settings.city)) settings.city = defaults.city;
    if (!knownMode(settings.mode) || settings.mode === 'daily') settings.mode = 'normal';
    for (const k of ['sound', 'music']) settings[k] = clamp(settings[k], 0, 1);
    const best = this.read('best');
    if (best && typeof best === 'object') {
      for (const [key, n] of Object.entries(best)) if (Number.isSafeInteger(n) && n >= 0) this.best[key] = n;
    }
    try {
      const prefix = PREFIX + 'game/';
      for (let i = 0; i < store.length; ++i) {
        const name = store.key(i);
        if (name?.startsWith(prefix)) {
          const value = this.read(name.slice(PREFIX.length));
          if (
            value?.s &&
            cityById(value.s.city) &&
            knownMode(value.s.mode) &&
            name === prefix + this.key(value.s) &&
            value.s.format === FORMAT &&
            Number.isFinite(value.time)
          ) {
            this.slots.set(name.slice(prefix.length), value);
          }
        }
      }
    } catch {
      this.working = false;
    }
  }
  read(key) {
    try {
      return JSON.parse(this.local?.getItem(PREFIX + key) || 'null');
    } catch {
      return null;
    }
  }
  write(key, value) {
    try {
      if (value == null) this.local.removeItem(PREFIX + key);
      else this.local.setItem(PREFIX + key, JSON.stringify(value));
      this.working = true;
      return true;
    } catch {
      this.working = false;
      return false;
    }
  }
  preferences() {
    return this.write('preferences', this.settings);
  }
  key(s) {
    return keyFor(s.city, s.mode, s.date);
  }
  current(city, mode, date) {
    return this.slots.get(keyFor(city, mode, date))?.s;
  }
  high(city, mode, date) {
    return this.best[keyFor(city, mode, date)] || 0;
  }
  recent() {
    let last;
    for (const value of this.slots.values()) if (!last || value.time > last.time) last = value;
    return last?.s;
  }
  forget(s) {
    const key = this.key(s);
    this.slots.delete(key);
    this.write('game/' + key, null);
  }
  record(s) {
    const key = this.key(s);
    if (s.score > (this.best[key] || 0)) {
      this.best[key] = s.score;
      this.write('best', this.best);
    }
  }
  save(game) {
    if (game.tutorial) return true;
    const s = game.s;
    this.record(s);
    if (s.failed != null) {
      this.forget(s);
      return this.working;
    }
    const key = this.key(s);
    const data = { s, time: Date.now() };
    this.slots.set(key, data);
    return this.write('game/' + key, data);
  }
}
