import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { Game, accounting } from '../src/simulation.js';
import { cities } from '../src/cities.js';
import { random, dist } from '../src/math.js';
import { buildable } from '../src/geography.js';
import { capacity, HZ, WEEK } from '../src/growth.js';
import { trainLeg } from '../src/routing.js';

function check(game) {
  const s = game.s;
  assert.equal(accounting(s), s.created);
  assert.ok(
    s.trains.every((t) => trainLeg(game.service, t) && t.riders.length <= capacity(t) && Number.isFinite(t.t))
  );
  assert.ok(s.stations.every((t) => Number.isFinite(t.x + t.y + t.pressure)));
  for (const path of game.map.paths.values()) assert.ok(path.length > 0 && Number.isFinite(path.length));
  for (const t of s.trains) for (const p of t.riders) assert.ok(s.stations.some((st) => p.dest === st.type));
}
const start = performance.now();
const rng = random(486123);
const pick = (list) => list[Math.floor(rng() * list.length)];
const seed = 0x730293;
let changes = 0,
  snapshots = 0;

for (const city of cities) {
  let g = new Game({ city, mode: 'creative', seed: seed + changes });
  while (g.s.stations.length < 22) g.grow();
  for (const s of g.s.stations) {
    assert.ok(buildable(city, s, 18), city.name);
    assert.ok(g.s.stations.every((q) => q === s || dist(s, q) >= 68));
  }
  for (let j = 0; j < 4; j++) {
    g.edit(
      j,
      g.s.stations.slice(j * 5, j * 5 + 6).map((s) => s.id),
      !!(j % 2)
    );
    g.addEngine(j);
  }
  for (let i = 0; i < 105; i++) {
    const routes = g.s.routes,
      stations = g.s.stations;
    const mode = Math.floor(rng() * 11);
    const l = pick(routes),
      t = pick(g.s.trains);
    if (mode === 0 || !l) {
      const a = pick(stations).id;
      const b = pick(stations.filter((p) => p.id !== a)).id;
      g.edit(g.freeSlot, [a, b]);
    } else if (mode === 1) g.edit(l.slot, []);
    else if (mode === 2 && routes.length > 1 && t) g.moveEngine(t.id, pick(routes).slot);
    else if (mode === 3 && t) g.moveCar(t.cars ? t.id : null, t.cars ? null : t.id);
    else if (mode === 4) g.addEngine(l.slot);
    else if (mode === 5) g.hub(pick(stations).id);
    else if (mode === 6 && l.stops.length > 2) g.edit(l.slot, l.stops, !l.loop);
    else if (mode === 7) g.removeStop(l.slot, pick(l.stops));
    else if (mode === 8) g.undo();
    else {
      const stops = [...l.stops];
      const candidate = pick(stations.filter((p) => !stops.includes(p.id)));
      if (candidate) {
        stops.splice(Math.floor(rng() * (stops.length + 1)), 0, candidate.id);
        g.edit(l.slot, stops, l.loop);
      }
    }
    changes++;
    g.advance(0.1 + rng() * 4);
    if (i % 25 === 0) {
      const h = new Game({ saved: g.s });
      h.advance(4);
      g.advance(4);
      assert.deepEqual(h.s, g.s);
      g = h;
      snapshots++;
    }
    check(g);
  }
}
console.log(
  'Random edits:',
  changes,
  'Exact reload comparisons:',
  snapshots,
  'Elapsed:',
  Math.round(performance.now() - start),
  'ms'
);

// Run an entire operating day at normal tick frequency with 100 stations,
// 20 intersecting lines and 80 trains. The passenger stream is left enabled.
const g = new Game({ mode: 'creative', city: 'paris', seed });
while (g.s.stations.length < 100) g.grow();
for (let slot = 0; slot < 20; slot++) {
  const stops = Array.from({ length: 10 }, (_, i) => (slot < 10 ? 10 * slot + i : slot - 10 + i * 10));
  assert.equal(g.edit(slot, stops, slot % 3 === 0), null);
  for (let i = 0; i < 3; i++) g.addEngine(slot);
  for (const t of g.fleet(slot)) g.moveCar(null, t.id);
}
const before = performance.now();
for (let n = 0; n < 30; n++) {
  g.advance(WEEK);
  check(g);
}
const elapsed = performance.now() - before;
const stats = {
  stations: g.s.stations.length,
  trains: g.s.trains.length,
  virtualWeeks: 30,
  ticks: g.s.tick,
  delivered: g.s.score,
  transfers: g.s.transfers,
  accounted: accounting(g.s),
  msPerTick: +(elapsed / g.s.tick).toFixed(3),
  saveKiB: Math.ceil(JSON.stringify(g.s).length / 1024),
};
console.log('Dense network', stats);
assert.ok(stats.delivered > 10000 && stats.transfers > 1000);
assert.ok(stats.msPerTick < 1000 / HZ);

// A long Endless run keeps expanding without a loss or a runaway backlog.
const endless = new Game({ mode: 'endless', city: 'stockholm', seed });
endless.edit(0, [0, 1, 2]);
for (let week = 1; week <= 44; ++week) {
  endless.advance(WEEK);
  assert.equal(endless.s.award.week, week);
  assert.ok(endless.choose(0));
  assert.equal(endless.s.failed, null);
  check(endless);
}
console.log(
  'Endless, 44 weeks',
  endless.s.stations.length,
  'stations,',
  accounting(endless.s),
  'riders accounted for.'
);
console.log('All stress checks passed.');
