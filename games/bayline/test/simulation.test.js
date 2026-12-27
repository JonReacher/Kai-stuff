import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, accounting } from '../src/simulation.js';
import { GRACE, HZ, WEEK, makeStation, stationLimit, capacity } from '../src/growth.js';
import { cities, daily } from '../src/cities.js';
import { travelTime, progress, timeAt, corners } from '../src/tracks.js';
import { trainLeg } from '../src/routing.js';
import { buildable } from '../src/geography.js';
import { random, dist } from '../src/math.js';

function layout(
  mode = 'normal',
  coords = [
    [280, 100],
    [412, 100],
    [544, 100],
    [676, 100],
    [808, 100],
    [940, 100],
  ]
) {
  const g = new Game({ mode, empty: true });
  const s = g.s;
  s.demand = false;
  s.growth = false;
  for (let i = 0; i < coords.length; i++) {
    const [x, y, type = i] = coords[i];
    s.stations.push(makeStation(s, { x, y, type }));
  }
  g.rebuild();
  return g;
}
function invariant(g) {
  const s = g.s;
  assert.equal(accounting(s), s.created, 'rider census');
  assert.equal(new Set(s.trains.map((t) => t.id)).size, s.trains.length);
  for (const t of s.trains) {
    assert.ok(Number.isFinite(t.t) && trainLeg(g.service, t), 'valid train heading');
    assert.ok(t.riders.length <= capacity(t));
  }
  if (!g.creative) for (const n of Object.values(g.stock)) assert.ok(n >= 0);
}

test('all cities have distinct maps, dry openings and affordable first connections', () => {
  assert.equal(cities.length, 12);
  assert.equal(new Set(cities.map((c) => JSON.stringify(c.features))).size, 12);
  for (const city of cities)
    for (let i = 0; i < 28; i++) {
      const g = new Game({ city, seed: 3749 * i });
      const a = g.s.stations;
      assert.ok(a.every((p) => buildable(city, p, 23)));
      assert.ok(a.every((p, j) => dist(p, a[(j + 1) % 3]) >= 98));
      for (let j = 0; j < 3; j++) {
        const ids = [j, (j + 1) % 3, (j + 2) % 3];
        assert.equal(g.preview(0, ids).error, null, city.id + ' seed ' + i);
      }
      invariant(g);
    }
});
test('all possible track variants are octilinear', () => {
  const rng = random(67);
  for (let i = 0; i < 90; i++)
    for (let k = 0; k < 8; k++) {
      const points = corners({ x: 90, y: 90 }, { x: Math.floor(rng() * 228), y: Math.floor(rng() * 228) }, k);
      for (let j = 1; j < points.length; j++) {
        const a = points[j - 1],
          b = points[j],
          x = Math.abs(b.x - a.x),
          y = Math.abs(b.y - a.y);
        assert.ok(Math.min(x, y, Math.abs(x - y)) < 0.00001);
      }
    }
});
test('acceleration is reversible and slows down at both platforms', () => {
  for (const length of [20, 61, 155, 600]) {
    const time = travelTime(length);
    for (let i = 0; i <= 100; i++)
      assert.ok(Math.abs(progress(length, timeAt(length, i / 100)) - i / 100) < 1e-8);
    assert.ok(progress(length, time * 0.1) < 0.1 && progress(length, time * 0.9) > 0.9);
  }
});
test('correct direction and one transfer to a rare shape', () => {
  const g = layout();
  g.edit(0, [0, 1, 2]);
  g.edit(1, [3, 2, 4, 5]);
  const arrivals = [];
  g.emit = (event, d) => {
    if (event === 'pickup') arrivals.push([d.station.id, d.t.a, d.t.b]);
  };
  g.passenger(g.station(1), 5);
  g.advance(30);
  assert.deepEqual(arrivals, [
    [1, 1, 2],
    [2, 2, 4],
  ]);
  assert.equal(g.s.score, 1);
  assert.equal(g.s.transfers, 1);
  invariant(g);
});
test('the first efficient station of a matching shape wins', () => {
  const g = layout('normal', [
    [200, 100, 0],
    [300, 100, 1],
    [410, 100, 2],
    [530, 100, 1],
  ]);
  g.edit(0, [0, 1, 2, 3]);
  g.passenger(g.station(0), 1);
  g.advance(2.8);
  assert.equal(g.s.score, 1);
});
test('a disconnected rider waits, then departs after live expansion', () => {
  const g = layout();
  g.edit(0, [0, 1]);
  g.passenger(g.station(1), 3);
  g.advance(12);
  assert.equal(g.station(1).queue.length, 1);
  assert.equal(g.router.journey(1, 3), Infinity);
  g.edit(0, [0, 1, 3]);
  g.advance(12);
  assert.equal(g.s.score, 1);
  invariant(g);
});
test('a direct train beats a long detour with a transfer', () => {
  const g = layout('normal', [
    [150, 80],
    [980, 80],
    [1140, 300],
    [285, 80],
  ]);
  g.edit(0, [0, 1, 2]);
  g.edit(1, [2, 3]);
  g.edit(2, [0, 3]);
  g.passenger(g.station(0), 3);
  g.advance(1);
  assert.equal(g.fleet(2)[0].riders.length, 1);
  g.advance(2);
  assert.equal(g.s.score, 1);
});
test('an unserved loop direction cannot lure waiting passengers', () => {
  const g = layout();
  g.edit(0, [0, 1, 2, 3], true);
  g.passenger(g.station(0), 3);
  g.advance(1);
  assert.equal(g.s.trains[0].riders.length, 1);
  g.advance(8);
  assert.equal(g.s.score, 1);
  assert.equal(g.addEngine(0), null);
  assert.deepEqual(
    g.service.cycles.map((c) => c.trains.length),
    [1, 1]
  );
  for (let i = 0; i < 4; i++) g.passenger(g.station(i), (i + 3) % 4);
  g.advance(14);
  assert.equal(g.s.score, 5);
  invariant(g);
});
test('carriages respect seated capacity and can move with passengers aboard', () => {
  const g = layout();
  g.edit(0, [0, 1, 2]);
  g.edit(1, [2, 3, 4]);
  for (let i = 0; i < 12; i++) g.passenger(g.station(0), 2);
  assert.equal(g.moveCar(null, 0), null);
  g.advance(1.1);
  assert.equal(g.train(0).riders.length, 12);
  assert.equal(g.moveCar(0, 1), null);
  assert.equal(g.train(0).riders.length, 6);
  assert.equal(g.train(1).cars, 1);
  assert.equal(g.station(0).queue.length, 6);
  assert.equal(g.moveCar(null, 0), 'No spare carriages');
  assert.equal(g.moveEngine(0, 1), null);
  assert.equal(g.station(0).queue.length, 12);
  assert.equal(g.router.journey(0, 2), Infinity);
  assert.equal(g.moveEngine(0, 0), null);
  g.advance(14);
  assert.equal(g.s.score, 6);
  g.advance(3);
  assert.equal(g.s.score, 12);
  invariant(g);
});
test('an insertion, reroute, deletion and undo never lose passengers or undo time', () => {
  const g = layout();
  const s = g.s;
  g.edit(0, [0, 3, 4]);
  g.passenger(g.station(0), 4);
  g.advance(2.2);
  g.edit(0, [0, 1, 3, 4]);
  assert.equal(g.train(0).riders.length, 1);
  g.removeStop(0, 3);
  g.advance(0.7);
  g.edit(0, []);
  assert.equal(g.stock.engines, 3);
  invariant(g);
  g.advance(0.6);
  const tick = s.tick;
  assert.ok(g.undo());
  assert.equal(s.tick, tick);
  g.advance(19);
  assert.equal(s.score, 1);
  invariant(g);
});
test('shared water crossings are reclaimed exactly once and edits are atomic', () => {
  const g = layout('normal', [
    [600, 260],
    [600, 605],
    [720, 617],
  ]);
  g.s.stock.crossings = 0;
  const before = JSON.stringify(g.s);
  assert.match(g.edit(0, [0, 1]), /crossing/);
  assert.equal(JSON.stringify(g.s), before);
  g.s.stock.crossings = 1;
  assert.equal(g.edit(0, [0, 1]), null);
  assert.equal(g.edit(1, [1, 0]), null);
  assert.equal(g.stock.crossings, 0);
  g.edit(0, []);
  assert.equal(g.stock.crossings, 0);
  g.edit(1, []);
  assert.equal(g.stock.crossings, 1);
});
test('permanent track only allows extensions or a closing segment', () => {
  const g = layout('extreme');
  g.edit(0, [1, 3]);
  assert.ok(g.edit(0, [1, 2, 3]));
  assert.ok(g.edit(0, []));
  assert.equal(g.edit(0, [0, 1, 3, 4]), null);
  assert.equal(g.edit(0, [0, 1, 3, 4], true), null);
  assert.ok(g.edit(0, [0, 1, 3, 4, 5], true));
  assert.equal(g.undo(), false);
});
test('pressure recovery, interchange support, terminal failure and endless play', () => {
  for (const mode of ['normal', 'extreme', 'daily', 'endless', 'creative']) {
    const g = layout(mode),
      s = g.s;
    s.started = true;
    s.stock.hubs++;
    for (let i = 0; i < 9; i++) g.passenger(g.station(0), 5);
    g.advance(GRACE - 1);
    assert.equal(s.failed, null);
    g.hub(0);
    assert.equal(stationLimit(g.station(0)), 16);
    g.advance(12);
    assert.equal(g.station(0).pressure, 0);
    g.hub(0);
    g.advance(GRACE);
    assert.equal(s.failed, g.safe ? null : 0);
    invariant(g);
  }
});
test('weekly award pauses exactly once and survives a reload', () => {
  const g = layout();
  g.edit(0, [0, 1, 2]);
  g.advance(WEEK + 6);
  assert.equal(g.s.tick, WEEK * HZ);
  assert.equal(g.stock.engines, 3);
  assert.equal(g.s.award.options.length, 2);
  const h = new Game({ saved: g.s });
  const opt = h.s.award.options[0],
    before = h.stock[opt.key];
  assert.ok(h.choose(0));
  assert.ok(!h.choose(1));
  assert.equal(h.stock[opt.key], before + opt.amount);
  h.advance(1);
  assert.equal(h.s.tick, HZ * (WEEK + 1));
});
test('daily growth is identical under different player actions', () => {
  const d = daily('2027-03-10');
  const x = new Game({ ...d, mode: 'daily' }),
    y = new Game({ ...d, mode: 'daily' });
  x.edit(0, [0, 1, 2]);
  y.edit(1, [2, 1]);
  x.advance(WEEK);
  y.advance(WEEK);
  const view = (g) => g.s.stations.map(({ x, y, type, arrivals }) => [x, y, type, arrivals]);
  assert.deepEqual(view(x), view(y));
  assert.notEqual(d.seed, daily('2027-03-11').seed);
});
test('a roundtrip through JSON resumes on the exact same tick and timetable', () => {
  const g = new Game({ city: 'london', mode: 'endless', seed: 6454 });
  g.edit(0, [0, 2, 1], true);
  g.addEngine(0);
  g.advance(39.7);
  const h = new Game({ saved: JSON.parse(JSON.stringify(g.s)) });
  g.advance(32);
  h.advance(32);
  assert.deepEqual(h.s, g.s);
  invariant(h);
});
test('creative edits change geography and equipment even without stock', () => {
  const g = new Game({ mode: 'creative', empty: true });
  assert.equal(g.site({ x: 400, y: 145, type: 0 }), null);
  assert.equal(g.site({ x: 560, y: 150, type: 1 }), null);
  assert.equal(g.site({ x: 700, y: 110, type: 2 }), null);
  assert.ok(g.site({ x: 600, y: 418, type: 0 }));
  assert.ok(g.site({ x: 405, y: 145, type: 1 }));
  g.edit(7, [0, 1, 2], true);
  for (let i = 0; i < 6; i++) assert.equal(g.addEngine(7), null);
  g.passenger(g.station(0), 2);
  g.advance(1);
  g.site({ x: 510, y: 288, type: 4 }, 2);
  g.site(null, 1);
  assert.equal(g.route(7).loop, false);
  g.advance(14);
  assert.ok(g.undo());
  assert.equal(g.s.stations.length, 3);
  invariant(g);
});

test('a blank Creative map can restart automatic growth and create fresh journeys', () => {
  for (const city of cities) {
    const g = new Game({ mode: 'creative', city, seed: 4946 });
    for (const id of [2, 1, 0]) assert.equal(g.site(null, id), null);
    assert.equal(g.s.stations.length, 0);
    invariant(g);
    g.s.growth = true;
    g.advance(101);
    assert.ok(g.s.stations.length >= 3);
    for (const s of g.s.stations) assert.ok(buildable(city, s, 18));
    assert.ok(g.s.stations.some((s) => s.queue.length));
    invariant(g);
  }
});

test('returning a rerouted train uses the last platform it actually visited', () => {
  const g = layout();
  g.edit(0, [0, 1, 2]);
  g.passenger(g.station(0), 2);
  g.advance(1.3);
  assert.equal(g.train(0).riders.length, 1);
  assert.equal(g.edit(0, [2, 1]), null);
  assert.equal(g.train(0).platform, 0);
  assert.equal(g.moveEngine(0, null), null);
  assert.equal(g.station(0).queue.length, 1);
  assert.equal(g.station(2).queue.length, 0);
  assert.equal(g.edit(0, [0, 1, 2]), null);
  assert.equal(g.addEngine(0), null);
  g.advance(18);
  assert.equal(g.s.score, 1);
  invariant(g);
});
