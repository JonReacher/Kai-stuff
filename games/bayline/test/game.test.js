import test from 'node:test';
import assert from 'node:assert/strict';
import { Network, newGame, GRACE, LIMIT, WEEK } from '../src/game.js';
import { cities, wet } from '../src/cities.js';

function run(game, seconds) {
  for (let i = 0; i < seconds * 30; i++) game.step(1 / 30);
}
function empty() {
  const g = newGame(0, false, 44, false);
  for (const n of g.stations) n.queue = [];
  g.s.nextStation = g.s.nextArrival = Infinity;
  return g;
}
function total(g) {
  return (
    g.s.passengers +
    g.stations.reduce((a, n) => a + n.queue.length, 0) +
    g.lines.flatMap((l) => l.trains).reduce((a, v) => a + v.load.length, 0)
  );
}
for (const [i, city] of cities.entries()) {
  test(city.name + ' is connected, has bridge room and delivers riders', () => {
    const game = newGame(i, false, 42, false);
    for (const n of game.s.nodes) assert.equal(wet(city, n), false);
    assert.ok(game.freeBridges > 0);
    for (const n of game.stations) {
      assert.ok(game.atStation[n.id].length);
      for (const type of new Set(game.stations.map((n) => n.type)))
        assert.ok(Number.isFinite(game.paths[type].get(n.id * 10 + game.atStation[n.id][0])));
    }
    run(game, 40);
    assert.ok(game.s.passengers > 10);
    assert.equal(game.s.loss, null);
    assert.equal(game.s.open, Math.max(...city.routes.flat()) + 2);
  });
}
test('a rider transfers at a shared platform to reach a campus', () => {
  const g = empty();
  g.stations[0].queue = [4];
  run(g, 75);
  assert.equal(g.s.passengers, 1);
  assert.equal(total(g), 1);
});
test('a loop routes passengers only in the direction of service', () => {
  const g = empty();
  for (let i = 0; i < 3; i++) assert.equal(g.edit(i, []), '');
  assert.equal(g.edit(0, [0, 1, 2, 0]), '');
  g.stations[0].queue = [1];
  const path = g.paths[1].get(0);
  assert.ok(path > g.edge(0, 2).length + 65);
  run(g, 25);
  assert.equal(g.s.passengers, 1);
  assert.equal(total(g), 1);
});
test('editing a shared river crossing reuses the bridge and undo restores the fleet', () => {
  const g = empty(),
    old = g.layout();
  g.s.bridges = g.usedBridges();
  assert.equal(g.edit(3, [3, 2]), '');
  assert.equal(g.freeBridges, 0);
  assert.match(g.edit(3, [1, 4]), /bridge/);
  assert.equal(g.s.history.length, 1);
  g.undo();
  assert.deepEqual(g.layout(), old);
  assert.equal(g.available, 2);
});
test('fleet and track edits conserve riders, even with a full carriage', () => {
  const g = empty();
  const stops = g.lines[0].stops;
  assert.equal(g.edit(0, stops, 2, 1), '');
  g.lines[0].trains[0].load = [4, 0, 3, 2, 1, 0, 1, 1, 0, 2];
  assert.match(g.edit(0, stops, 4, 1), /train/);
  assert.match(g.edit(0, stops, 2, 2), /carriage/);
  assert.equal(g.edit(0, stops, 1, 0), '');
  assert.equal(total(g), 10);
  assert.equal(g.lines[0].trains[0].load.length, 6);
  assert.equal(g.edit(0, []), '');
  assert.equal(total(g), 10);
  g.undo();
  g.undo();
  assert.equal(total(g), 10);
  run(g, 110);
  assert.equal(g.s.passengers, 10);
});
test('crowding recovers below the limit and ends service if it persists', () => {
  const g = empty();
  g.s.open++;
  const station = g.stations.at(-1);
  station.queue = Array(LIMIT + 1).fill(0);
  run(g, 10);
  assert.ok(station.risk > 0);
  station.queue.pop();
  run(g, 5);
  assert.equal(station.risk, 0);
  station.queue.push(0);
  run(g, GRACE + 1);
  assert.equal(g.s.loss, station.id);
  const t = g.s.time;
  run(g, 3);
  assert.equal(g.s.time, t);
});
test('a weekly award pauses service, only applies once and survives undo', () => {
  const g = newGame(0, true, 100, false);
  g.edit(0, g.lines[0].stops, 2);
  run(g, WEEK + 3);
  assert.equal(g.s.choice, true);
  assert.equal(g.s.loss, null);
  assert.ok(Math.abs(g.s.time - WEEK) < 0.04);
  g.reward('line');
  g.reward('line');
  g.undo();
  assert.equal(g.s.week, 2);
  assert.equal(g.s.fleet, 6);
  assert.equal(g.lines.length, 5);
});
test('a save can resume on the same timetable', () => {
  const g = newGame(1, true, 22, false);
  run(g, 50);
  const restored = new Network(JSON.parse(JSON.stringify(g.s)));
  run(g, 14);
  run(restored, 14);
  assert.deepEqual(restored.s, g.s);
});
test('empty maps can be built from scratch, then expand without duplicate stations', () => {
  for (let i = 0; i < cities.length; i++) {
    const g = newGame(i, true, 107);
    assert.equal(g.s.open, 3);
    assert.equal(new Set(g.stations.map(n => n.type)).size, 3);
    assert.equal(g.available, g.s.fleet);
    assert.ok(g.stations.every(n => n.queue.length === 1));
    assert.equal(g.tracks.flat().length, 0);
    assert.equal(g.edit(0, [0, 1, 2]), '');
    run(g, 17);
    assert.equal(g.s.open, 4);
    run(g, 20);
    assert.equal(g.s.open, 5);
    assert.equal(new Set(g.s.nodes.map((n) => n.x + ',' + n.y)).size, g.s.nodes.length);
    assert.ok(g.s.passengers > 0);
  }
});
