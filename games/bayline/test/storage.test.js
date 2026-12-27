import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, FORMAT } from '../src/simulation.js';
import { Library } from '../src/storage.js';

class Local {
  values = new Map();
  get length() {
    return this.values.size;
  }
  key(i) {
    return [...this.values.keys()][i];
  }
  getItem(k) {
    return this.values.get(k) ?? null;
  }
  setItem(k, v) {
    this.values.set(k, v);
  }
  removeItem(k) {
    this.values.delete(k);
  }
}
test('saves, personal bests and settings survive a new session independently', () => {
  const local = new Local(),
    a = new Library(local);
  a.settings.sound = 0.75;
  a.settings.dark = true;
  a.preferences();
  for (const [city, mode, date] of [
    ['london', 'normal', ''],
    ['london', 'endless', ''],
    ['london', 'daily', '2026-11-01'],
    ['paris', 'daily', '2026-11-02'],
    ['tokyo', 'extreme', ''],
  ]) {
    const g = new Game({ city, mode, date, seed: 1041 });
    assert.equal(g.edit(0, [0, 1, 2]), null);
    g.advance(21);
    assert.ok(g.s.score > 0 && a.save(g));
    const b = new Library(local);
    const saved = b.current(city, mode, date);
    assert.deepEqual(new Game({ saved }).s, g.s);
    assert.equal(b.high(city, mode, date), g.s.score);
  }
  const c = new Library(local);
  assert.equal(c.slots.size, 5);
  assert.equal(c.settings.sound, 0.75);
  assert.equal(c.settings.dark, true);
  const old = c.current('london', 'normal');
  const completed = new Game({ saved: old });
  completed.s.failed = 0;
  c.save(completed);
  assert.ok(!c.current('london', 'normal'));
  assert.equal(c.high('london', 'normal'), old.score);
  assert.ok(c.current('london', 'endless'));
  assert.equal(new Library(local).slots.size, 4);
});

test('private browsing and a full quota degrade to a playable in-memory game', () => {
  const g = new Game({ seed: 212 });
  for (const local of [
    undefined,
    {
      length: 0,
      setItem() {
        throw new Error('Quota exceeded');
      },
    },
  ]) {
    const a = new Library(local);
    assert.equal(a.save(g), false);
    assert.equal(a.working, false);
    assert.deepEqual(a.recent(), g.s);
    a.preferences();
  }
});

test('damaged slots and invalid passenger records cannot corrupt other saves', () => {
  const local = new Local(),
    valid = new Game({ city: 'tokyo', seed: 77 });
  new Library(local).save(valid);
  const prefix = 'bayline-v' + FORMAT + '/';
  local.setItem(prefix + 'game/london-normal', '{');
  local.setItem(prefix + 'best', '"not a table"');
  local.setItem(prefix + 'preferences', '{"mode":"toString","sound":999}');
  const b = new Library(local);
  assert.equal(b.settings.mode, 'normal');
  assert.equal(b.settings.sound, 1);
  assert.equal(b.slots.size, 1);
  assert.deepEqual(b.recent(), valid.s);
  valid.s.stations[0].queue[0].dest = 99;
  assert.throws(() => new Game({ saved: valid.s }), /Invalid Bayline save/);
  assert.equal(new Game({ saved: b.recent() }).s.city, 'tokyo');
});
