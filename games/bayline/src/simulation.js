import { cityById, cities } from './cities.js';
import {
  dayOf,
  weekOf,
  generate,
  demand,
  nextOpening,
  makeStation,
  capacity,
  stationLimit,
  shapes,
  modes,
  GRACE,
  HZ,
  WEEK,
} from './growth.js';
import { buildable } from './geography.js';
import { plan, pair, progress, timeAt } from './tracks.js';
import { legKey, timetables, assignCycles, trainLeg, placement, pose, Router } from './routing.js';
import { random, dist, nearestOnPath } from './math.js';

export const FORMAT = 2;
export const MAX_CARS = 2;
export const tools = {
  engines: ['Locomotive', 'Send a train to a line.'],
  cars: ['Carriage', 'Add six seats to a train.'],
  crossings: ['Crossing', 'Build a bridge or tunnel over water.'],
  hubs: ['Interchange', 'Double a station’s queue limit and shorten stops.'],
  lines: ['Line', 'Open another route.'],
};
const carsOf = (fleet) => fleet.reduce((n, t) => n + t.cars, 0);
const clone = (value) => JSON.parse(JSON.stringify(value));
const allot = (t) => ({ id: t.id, slot: t.slot, cars: t.cars });
const newTrain = (id, loc) => ({ id, ...loc, platform: loc.a, cars: 0, riders: [] });
const siteOf = (station) => ({
  id: station.id,
  x: station.x,
  y: station.y,
  type: station.type,
  hub: station.hub,
});
const heading = (map, t) => map.legs.get(legKey(t.slot, t.a, t.b));

function initial(city, mode, seed, date) {
  return {
    format: FORMAT,
    city: city.id,
    mode,
    seed,
    date,
    tick: 0,
    started: mode === 'creative',
    nextStation: 0,
    nextEngine: 0,
    stations: [],
    routes: [],
    trains: [],
    variants: {},
    departures: {},
    generated: 0,
    opensAt: 0,
    score: 0,
    created: 0,
    transfers: 0,
    weekScore: 0,
    bestWeek: 0,
    stock: { lines: 3, engines: 3, cars: 1, crossings: city.crossings, hubs: 0 },
    growth: mode !== 'creative',
    demand: true,
    award: null,
    failed: null,
  };
}

function protectsTrack(before, after) {
  for (const old of before) {
    const line = after.find((l) => l.slot === old.slot);
    if (!line || line.stops.length < old.stops.length || (old.loop && !line.loop)) return false;
    const start = line.stops.indexOf(old.stops[0]);
    if (
      start < 0 ||
      (old.loop && old.stops.length !== line.stops.length) ||
      !old.stops.every((id, i) => line.stops[start + i] === id)
    )
      return false;
  }
  return true;
}

function nearest(stations, p) {
  let best = null,
    distance = Infinity;
  for (const s of stations) {
    const d = dist(s, p);
    if (d < distance) {
      best = s;
      distance = d;
    }
  }
  return best;
}

// Keep an untouched leg in flight. Otherwise project the train onto the new
// alignment, preferring segments that retain the old direction of travel.
function retime(old, fresh, t) {
  const before = trainLeg(old, t);
  let same = heading(fresh, t);
  if (t.t < 0 && before.prev.a === before.b) {
    const arrival = fresh.legs.get(legKey(t.slot, before.prev.a, t.a));
    if (arrival) same = arrival.next;
  }
  if (same) {
    const time =
      t.t < 0 ? Math.max(-same.dwell, t.t) : timeAt(same.path.length, progress(before.path.length, t.t));
    return { ...t, a: same.a, b: same.b, t: time };
  }
  const p = pose(before, t.t);
  let best,
    cost = Infinity;
  for (const r of fresh.legs.values()) {
    if (r.slot !== t.slot) continue;
    const projection = nearestOnPath(p, r.path);
    const penalty = (r.a === t.a || r.b === t.b ? 0 : 24) + (r.b === t.a || r.a === t.b ? 48 : 0);
    if (projection.distance + penalty < cost) {
      const fraction = r.a === r.path.a ? projection.fraction : 1 - projection.fraction;
      best = { ...t, a: r.a, b: r.b, t: timeAt(r.path.length, fraction) };
      cost = projection.distance + penalty;
    }
  }
  return best;
}

export class Game {
  constructor({
    city = cities[0],
    mode = 'normal',
    seed = 1,
    date = '',
    saved,
    empty = false,
    emit = () => {},
  } = {}) {
    this.emit = emit;
    this.history = [];
    this.revision = 0;
    if (saved) {
      this.s = clone(saved);
      this.city = cityById(this.s.city);
      this.validate();
    } else {
      this.city = typeof city === 'string' ? cityById(city) : city;
      this.s = initial(this.city, mode, seed >>> 0, date);
      if (!empty) {
        for (let i = 0; i < 3; i++) this.grow(false);
        const sites = this.s.stations;
        for (let i = 0; i < 3; i++) this.passenger(sites[i], sites[(i + 1) % 3].type);
        this.s.opensAt = nextOpening(this.s);
      }
    }
    this.rebuild();
  }

  get creative() {
    return this.s.mode === 'creative';
  }
  get extreme() {
    return this.s.mode === 'extreme';
  }
  get safe() {
    return this.creative || this.s.mode === 'endless' || this.tutorial;
  }
  get week() {
    return weekOf(this.s);
  }
  get day() {
    return dayOf(this.s);
  }
  get active() {
    return this.s.started && !this.s.award && this.s.failed == null;
  }
  get freeSlot() {
    let slot = 0;
    while (this.map.lines.has(slot)) slot++;
    return slot;
  }
  get stock() {
    const s = this.s;
    return {
      engines: s.stock.engines - s.trains.length,
      cars: s.stock.cars - carsOf(s.trains),
      lines: s.stock.lines - s.routes.length,
      crossings: s.stock.crossings - this.map.crossings,
      hubs: s.stock.hubs - s.stations.filter((x) => x.hub).length,
    };
  }
  get usedLines() {
    return this.s.routes.length;
  }
  route(slot) {
    return this.map.lines.get(slot);
  }
  train(id) {
    return this.s.trains.find((t) => t.id === id);
  }
  station(id) {
    return this.map.stops.get(id);
  }
  fleet(slot) {
    return this.s.trains.filter((t) => t.slot === slot);
  }

  validate() {
    const s = this.s;
    const integer = (n) => Number.isSafeInteger(n) && n >= 0;
    const rider = (p) => p && integer(p.dest) && !!shapes[p.dest] && integer(p.born) && integer(p.ready);
    if (
      !this.city ||
      s.format !== FORMAT ||
      !Object.hasOwnProperty.call(modes, s.mode) ||
      ![s.tick, s.score, s.nextStation, s.nextEngine, s.seed, s.created, s.transfers, s.generated].every(
        integer
      ) ||
      !Array.isArray(s.stations) ||
      !Array.isArray(s.trains) ||
      !Array.isArray(s.routes) ||
      !s.stock ||
      !Object.keys(tools).every((key) => integer(s.stock[key])) ||
      !s.stations.every(
        (p) =>
          integer(p.id) &&
          p.id < s.nextStation &&
          Number.isFinite(p.x) &&
          Number.isFinite(p.y) &&
          integer(p.type) &&
          shapes[p.type] &&
          Array.isArray(p.queue) &&
          p.queue.every(rider)
      ) ||
      new Set(s.stations.map((p) => p.id)).size !== s.stations.length ||
      new Set(s.routes.map((p) => p.slot)).size !== s.routes.length ||
      !s.routes.every((r) => this.validRoute(r, s.stations)) ||
      new Set(s.trains.map((t) => t.id)).size !== s.trains.length ||
      !s.trains.every(
        (t) =>
          integer(t.id) &&
          t.id < s.nextEngine &&
          integer(t.cars) &&
          t.cars <= MAX_CARS &&
          Number.isFinite(t.t) &&
          Array.isArray(t.riders) &&
          t.riders.every(rider) &&
          t.riders.length <= capacity(t)
      ) ||
      s.created !== accounting(s)
    ) {
      throw new Error('Invalid Bayline save');
    }
  }

  validRoute(r, stations = this.s.stations) {
    return (
      r.stops.length >= (r.loop ? 3 : 2) &&
      new Set(r.stops).size === r.stops.length &&
      r.stops.every((id) => stations.some((p) => p.id === id)) &&
      Number.isInteger(r.slot) &&
      r.slot >= 0
    );
  }

  rebuild(map) {
    const s = this.s;
    this.map = map || plan(this.city, s.stations, s.routes, s.variants, this.map);
    s.variants = this.map.layout;
    this.service = timetables(this.map);
    this.recalculate();
  }
  recalculate() {
    assignCycles(this.service, this.s.trains);
    this.router = new Router(this.map, this.service);
    this.revision++;
  }

  // Only infrastructure is undoable. The clock, served passengers and weekly
  // supplies are never rewound, even when undo is used much later.
  remember() {
    if (this.extreme || this.tutorial) return;
    const { routes, stations, trains, variants } = this.s;
    this.history.push({
      routes: clone(routes),
      stations: stations.map(siteOf),
      fleet: trains.map(allot),
      variants: { ...variants },
      generated: this.s.generated,
      nextStation: this.s.nextStation,
    });
    if (this.history.length > 30) this.history.shift();
  }

  undo() {
    if (!this.history.length || this.extreme) return false;
    const old = this.history.pop(),
      s = this.s;
    const sites = old.stations.map((spec) => {
      const live = this.station(spec.id);
      if (live) return Object.assign(live, spec);
      return {
        ...spec,
        created: s.tick,
        queue: [],
        pressure: 0,
        next: s.tick + HZ * 8,
        arrivals: 0,
        traffic: 1,
      };
    });
    // Preserve automatically generated sites after the edit.
    for (const station of s.stations)
      if (station.id >= old.nextStation && station.organic) sites.push(station);
    const restored = plan(this.city, sites, old.routes, old.variants);
    this.install(old.routes, restored, old.fleet, sites);
    this.emit('edit', {});
    return true;
  }

  preview(slot, stops, loop = false) {
    const s = this.s;
    const existing = this.route(slot);
    if (!existing && !this.creative && (slot >= s.stock.lines || this.stock.lines <= 0))
      return { error: 'No spare lines' };
    if (!existing && !this.creative && this.stock.engines <= 0)
      return { error: 'A new line needs a spare locomotive' };
    const route = { slot, stops: [...stops], loop };
    if (stops.length && !this.validRoute(route)) return { error: 'Use different stations for each stop' };
    if (!stops.length && !existing) return { error: 'Connect two stations' };
    const routes = s.routes.filter((r) => r.slot !== slot);
    if (stops.length) routes.push(route);
    routes.sort((a, b) => a.slot - b.slot);
    if (this.extreme && !protectsTrack(s.routes, routes))
      return { error: 'Built track is permanent in Extreme' };
    const map = plan(this.city, s.stations, routes, s.variants, this.map);
    const extra = map.crossings - s.stock.crossings;
    const error =
      !this.creative && extra > 0 ? 'Need ' + extra + ' more crossing' + (extra === 1 ? '' : 's') : null;
    return { routes, map, error };
  }

  edit(slot, stops, loop = false) {
    const { routes, map, error } = this.preview(slot, stops, loop);
    if (error) return error;
    const fresh = !this.route(slot);
    const fleet = this.s.trains.filter((t) => t.slot !== slot || stops.length).map(allot);
    if (fresh) fleet.push({ id: this.s.nextEngine++, slot, cars: 0 });
    this.remember();
    this.install(routes, map, fleet);
    this.s.started = true;
    this.emit('edit', { slot, stops });
    return null;
  }
  removeStop(slot, id) {
    const l = this.route(slot);
    if (!l || !l.stops.includes(id)) return 'This line does not serve that station';
    const stops = l.stops.filter((x) => x !== id);
    return this.edit(slot, stops.length > 1 ? stops : [], l.loop && stops.length >= 3);
  }

  // Install a complete validated edit in one step. Every onboard rider either
  // stays on their original train or returns to a real platform.
  install(routes, map, fleet, sites = this.s.stations) {
    const s = this.s,
      before = this.service,
      service = timetables(map);
    const returning = (source, riders) => {
      if (!riders.length) return;
      const stop = map.stops.get(source.id) || nearest(sites, source);
      if (stop) stop.queue.push(...riders);
      else s.created -= riders.length;
    };
    for (const station of s.stations) if (!map.stops.has(station.id)) returning(station, station.queue);
    const trains = [];
    for (const t of s.trains) {
      // A reroute can project the train onto a segment whose start it has
      // never visited. Only send riders back to an actual former platform.
      const platform = this.station(t.platform) || this.station(t.a);
      const assignment = fleet.find((f) => f.id === t.id);
      if (!assignment || assignment.slot !== t.slot) {
        returning(platform, t.riders);
        continue;
      }
      const live = retime(before, service, t);
      live.cars = assignment.cars;
      returning(platform, live.riders.splice(capacity(live)));
      trains.push(live);
    }
    for (const f of fleet)
      if (!trains.some((t) => t.id === f.id)) {
        assignCycles(service, trains);
        trains.push({ ...newTrain(f.id, placement(service, f.slot, f.from)), cars: f.cars });
      }
    s.trains = trains;
    s.stations = sites;
    s.routes = routes;
    s.variants = map.layout;
    this.map = map;
    this.service = service;
    for (const key of Object.keys(s.departures)) if (!service.legs.has(key)) delete s.departures[key];
    if (this.creative) this.reticket();
    this.recalculate();
  }

  changeFleet(fleet) {
    this.remember();
    this.install(this.s.routes, this.map, fleet);
    this.emit('fleet', {});
    return null;
  }
  addEngine(slot, from) {
    if (!this.route(slot)) return 'Choose a line with tracks';
    if (!this.creative && this.stock.engines <= 0) return 'No spare locomotives';
    return this.changeFleet([...this.s.trains.map(allot), { id: this.s.nextEngine++, slot, from, cars: 0 }]);
  }
  moveEngine(id, slot, from) {
    const t = this.train(id);
    if (!t || (slot != null && !this.route(slot))) return 'Choose an existing train and line';
    if (slot === t.slot) return 'Choose a different line';
    const fleet = this.s.trains.filter((t) => t.id !== id).map(allot);
    if (slot != null) fleet.push({ ...allot(t), slot, from });
    return this.changeFleet(fleet);
  }
  moveCar(from, to) {
    const a = this.train(from),
      b = this.train(to);
    if (from === to || (from != null && !a?.cars) || (to != null && !b)) return 'Choose another train';
    if (from == null && !this.creative && this.stock.cars <= 0) return 'No spare carriages';
    if (b && b.cars >= MAX_CARS) return 'This train already has two carriages';
    const fleet = this.s.trains.map(allot);
    if (a) fleet.find((t) => t.id === from).cars--;
    if (b) fleet.find((t) => t.id === to).cars++;
    return this.changeFleet(fleet);
  }
  hub(id, from) {
    const site = this.station(id),
      old = this.station(from);
    if (!site || old === site || (old && (!old.hub || site.hub))) return 'Choose another station';
    if (!old && !site.hub && !this.creative && this.stock.hubs <= 0) return 'No spare interchanges';
    this.remember();
    if (old) old.hub = false;
    site.hub = !site.hub;
    this.rebuild(this.map);
    this.emit('fleet', { station: id });
    return null;
  }

  // Creative mode permits changes to the set of destination shapes. Reticket
  // stranded riders only if their last destination has actually been removed.
  reticket() {
    const s = this.s,
      available = [...new Set(s.stations.map((st) => st.type))];
    const update = (riders, origin) => {
      for (let i = riders.length - 1; i >= 0; --i) {
        const p = riders[i];
        if (available.includes(p.dest) && origin !== p.dest) continue;
        const other = available.filter((type) => type !== origin);
        if (!other.length) {
          riders.splice(i, 1);
          s.created--;
          continue;
        }
        p.dest = other[(p.born + i) % other.length];
      }
    };
    for (const station of s.stations) update(station.queue, station.type);
    for (const t of s.trains) update(t.riders, null);
  }

  site(spec, id) {
    if (!this.creative) return 'Station tools are available in Creative';
    const s = this.s,
      old = this.station(id);
    if (!old && !spec) return 'Choose a station';
    if (spec) {
      if (!shapes[spec.type] || !Number.isFinite(spec.x + spec.y)) return 'Choose a shape';
      if (!buildable(this.city, spec, 19)) return 'Choose land away from the water';
      if (s.stations.some((st) => st !== old && dist(st, spec) < 68))
        return 'Leave more space between stations';
    }
    this.remember();
    const sites = s.stations.slice();
    if (!old) sites.push(makeStation(s, spec));
    else if (spec) sites[sites.indexOf(old)] = { ...old, x: spec.x, y: spec.y, type: spec.type };
    else sites.splice(sites.indexOf(old), 1);
    const routes = spec
      ? s.routes
      : s.routes
          .map((l) => {
            const stops = l.stops.filter((u) => u !== id);
            return { ...l, stops, loop: l.loop && stops.length >= 3 };
          })
          .filter((l) => l.stops.length >= 2);
    const fleet = s.trains.filter((t) => routes.some((l) => l.slot === t.slot)).map(allot);
    const variants = { ...s.variants };
    if (old && spec && dist(old, spec) > 0) {
      for (const site of s.stations) delete variants[pair(site.id, id)];
    }
    this.install(routes, plan(this.city, sites, routes, variants, this.map), fleet, sites);
    this.emit('edit', {});
    return null;
  }

  grow(sync = true) {
    const s = this.s;
    const station = makeStation(s, generate(this.city, s));
    station.organic = true;
    s.stations.push(station);
    s.generated++;
    if (sync) {
      this.rebuild();
      this.emit('station', { station });
    }
    return station;
  }

  passenger(station, dest) {
    if (station.type === dest) return;
    this.s.created++;
    station.queue.push({ dest, born: this.s.tick, ready: 0, last: null });
  }

  board(t, run) {
    const station = this.station(run.a);
    const free = capacity(t) - t.riders.length;
    if (!free || !station.queue.length) return;
    const riders = [],
      waiting = [];
    for (const p of station.queue) {
      if (riders.length < free && p.ready <= this.s.tick && this.router.take(run, p.dest)) {
        if (p.last != null && p.last !== run.slot) this.s.transfers++;
        p.last = run.slot;
        riders.push(p);
      } else waiting.push(p);
    }
    if (riders.length) {
      station.queue = waiting;
      t.riders.push(...riders);
      this.emit('pickup', { station, t, riders });
    }
  }

  arrive(t, next) {
    const s = this.s,
      station = this.station(next.a);
    t.platform = next.a;
    const stays = [],
      exits = [],
      changes = [];
    for (const p of t.riders) {
      if (p.dest === station.type) exits.push(p);
      else if (this.router.take(next, p.dest)) stays.push(p);
      else {
        p.ready = s.tick + (station.hub ? 5 : 14);
        changes.push(p);
      }
    }
    t.riders = stays;
    station.queue.push(...changes);
    if (exits.length) {
      s.score += exits.length;
      s.weekScore += exits.length;
      this.emit('delivery', { station, t, riders: exits });
    }
    this.emit('arrival', { station, t, riders: changes });
  }

  move(t) {
    const run = trainLeg(this.service, t);
    const s = this.s;
    if (t.t < 0 && t.t + 1 / HZ >= -1e-9) {
      const key = legKey(t.slot, t.a, t.b);
      // A short signal hold prevents a second train leaving on the first one's tail.
      const separation = Math.min(1.65, (run.cycle.period / run.cycle.trains.length) * 0.74);
      if (s.tick - (s.departures[key] ?? -10000) < separation * HZ) return;
      s.departures[key] = s.tick;
      this.board(t, run);
      t.t = Math.max(0, t.t + 1 / HZ);
    } else t.t += 1 / HZ;
    if (t.t >= run.time) {
      const next = run.next;
      t.a = next.a;
      t.b = next.b;
      t.t = t.t - run.time - next.dwell;
      this.arrive(t, next);
    }
  }

  weekEnd() {
    const s = this.s;
    s.stock.engines++;
    s.bestWeek = Math.max(s.weekScore, s.bestWeek);
    const free = this.stock;
    const rnd = random(s.seed ^ (this.week * 737));
    const offers = [
      { key: 'cars', amount: 2, priority: rnd() + 0.25 },
      { key: 'hubs', amount: 1, priority: rnd() + 0.2 },
      {
        key: 'crossings',
        amount: 2,
        priority: rnd() + (free.crossings === 0 ? 2 : free.crossings < 2 ? 0.38 : -0.6),
      },
      { key: 'lines', amount: 1, priority: rnd() + (free.lines === 0 ? 1 : free.lines > 1 ? -0.45 : 0.1) },
    ];
    const options = offers
      .sort((a, b) => b.priority - a.priority)
      .slice(0, 2)
      .map(({ key, amount }) => ({ key, amount }));
    s.award = { week: this.week - 1, score: s.weekScore, options };
    s.weekScore = 0;
    this.emit('award', s.award);
  }

  choose(index) {
    const a = this.s.award?.options[index];
    if (!a) return false;
    this.s.stock[a.key] += a.amount;
    this.s.award = null;
    this.revision++;
    this.emit('select', a);
    return true;
  }

  step() {
    const s = this.s;
    if (!this.active) return;
    s.tick++;
    if (s.growth && s.tick >= s.opensAt) {
      this.grow();
      s.opensAt = s.tick + nextOpening(s);
    }
    for (const station of s.stations) {
      if (!s.demand || s.tick < station.next) continue;
      const { dest, delay } = demand(s, station);
      station.arrivals++;
      station.next = s.tick + delay;
      // In a non-failing game a packed platform stops admitting new riders
      // until there is room. Anyone already in the system is retained.
      if (dest != null && (!this.safe || station.queue.length < stationLimit(station) * 4)) {
        this.passenger(station, dest);
        this.emit('wait', { station, dest });
      }
    }
    for (const t of s.trains) this.move(t);
    for (const st of s.stations) {
      if (st.queue.length > stationLimit(st)) {
        if (st.pressure === 0 || st.pressure === HZ * (GRACE - 9)) this.emit('warning', { station: st });
        st.pressure = Math.min(GRACE * HZ, st.pressure + 1);
        if (st.pressure >= GRACE * HZ && !this.safe) {
          s.failed = st.id;
          this.emit('failure', { station: st });
          return;
        }
      } else st.pressure = Math.max(0, st.pressure - 3);
    }
    if (!this.creative && !this.tutorial && s.tick % (WEEK * HZ) === 0) this.weekEnd();
  }

  advance(seconds) {
    const n = Math.round(seconds * HZ);
    for (let i = 0; i < n && this.active; ++i) this.step();
  }
}

export function accounting(state) {
  return (
    state.stations.reduce((n, s) => n + s.queue.length, state.score) +
    state.trains.reduce((n, t) => n + t.riders.length, 0)
  );
}
