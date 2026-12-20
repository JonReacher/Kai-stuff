import { cities, colors, segment } from './cities.js';

export const DAY = 26,
  WEEK = 7 * DAY,
  GRACE = 28,
  LIMIT = 8;
export const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const copy = (a) => JSON.parse(JSON.stringify(a));
const train = (edge, t, dir = 1) => ({ edge, t, dir, wait: 0, load: [] });
const key = (a, b) => Math.min(a, b) + '-' + Math.max(a, b);

export function newGame(cityIndex = 0, relaxed = false, seed = Date.now(), blank = true) {
  const city = cities[cityIndex];
  const core = city.start;
  const order = blank
    ? [...core, ...city.stations.map((_, i) => i).filter((i) => !core.includes(i))]
    : city.stations.map((_, i) => i);
  const nodes = order
    .map((i) => city.stations[i])
    .map(([x, y, type], id) => ({ x, y, type, id, queue: [], risk: 0 }));
  const routes = city.routes.map((stops, i) => ({
    stops: stops.slice(),
    trains: [train([2, 2, 0][i], 0.47)],
    cars: 0,
  }));
  routes.push({ stops: [], trains: [], cars: 0 });
  const state = {
    cityIndex,
    relaxed,
    blank,
    seed: seed >>> 0,
    nodes,
    routes,
    open: Math.max(...city.routes.flat()) + 1,
    fleet: 5,
    bridges: 0,
    carriages: 1,
    passengers: 0,
    time: 0,
    week: 1,
    nextArrival: 2.4,
    nextStation: 19,
    loss: null,
    choice: false,
    history: [],
  };
  if (blank) {
    for (const line of routes) {
      line.stops = [];
      line.trains = [];
    }
    state.open = 3;
    state.fleet = 4;
    state.nextStation = 16;
  }
  const game = new Network(state);
  state.bridges = blank ? 4 : game.usedBridges() + 2;
  for (let i = 0; i < state.open; i++) {
    const n = nodes[i];
    if (blank) n.queue.push(nodes[(i + 1) % state.open].type);
    else for (let j = 0; j < [2, 1, 2, 1, 0, 2, 1, 2, 1, 1, 0, 2, 1, 1][i]; j++) game.spawn(n);
  }
  return game;
}

export class Network {
  constructor(state) {
    this.s = state;
    this.city = cities[state.cityIndex];
    this.segments = new Map();
    this.refresh();
  }
  get stations() {
    return this.s.nodes.slice(0, this.s.open);
  }
  get lines() {
    return this.s.routes;
  }
  get available() {
    return this.s.fleet - this.lines.reduce((n, l) => n + l.trains.length, 0);
  }
  get spareCars() {
    return this.s.carriages - this.lines.reduce((n, l) => n + l.cars, 0);
  }
  get freeBridges() {
    return this.s.bridges - this.usedBridges();
  }
  get day() {
    return Math.floor(this.s.time / DAY);
  }
  get hour() {
    return (6 + Math.floor((this.s.time / DAY) * 24)) % 24;
  }
  get rush() {
    return [8, 9, 17, 18].includes(this.hour);
  }
  random() {
    this.s.seed = (Math.imul(this.s.seed, 1664525) + 1013904223) >>> 0;
    return this.s.seed / 4294967296;
  }
  edge(a, b) {
    const id = a + '>' + b;
    if (!this.segments.has(id)) this.segments.set(id, segment(this.s.nodes[a], this.s.nodes[b], this.city));
    return this.segments.get(id);
  }
  usedBridges(lines = this.lines) {
    const spans = new Map();
    for (const { stops } of lines) {
      for (let i = 1; i < stops.length; i++) {
        const a = stops[i - 1],
          b = stops[i];
        spans.set(key(a, b), this.edge(a, b).spans.length);
      }
    }
    return [...spans.values()].reduce((a, b) => a + b, 0);
  }
  refresh() {
    this.atStation = this.s.nodes.map(() => []);
    this.tracks = this.lines.map(({ stops }, line) => {
      for (const id of new Set(stops)) this.atStation[id].push(line);
      return stops.slice(1).map((id, i) => this.edge(stops[i], id));
    });
    // Build a graph of platforms. A transfer costs extra time compared to
    // staying aboard. Run one reverse shortest-path search per destination.
    const graph = new Map();
    const platform = (id, line) => id * 10 + line;
    function connect(a, b, cost, forward = true, backward = true) {
      if (!graph.has(a)) graph.set(a, []);
      if (!graph.has(b)) graph.set(b, []);
      if (backward) graph.get(a).push([b, cost]);
      if (forward) graph.get(b).push([a, cost]);
    }
    this.lines.forEach(({ stops, trains }, l) => {
      const shuttle = stops[0] !== stops.at(-1);
      const forward = shuttle || trains.some((v) => v.dir === 1);
      const backward = shuttle || trains.some((v) => v.dir === -1);
      this.tracks[l].forEach(({ length }, i) =>
        connect(platform(stops[i], l), platform(stops[i + 1], l), length + 65, forward, backward),
      );
    });
    this.atStation.forEach((lines, id) => {
      for (const a of lines) for (const b of lines) if (a < b) connect(platform(id, a), platform(id, b), 220);
    });
    this.paths = Array.from({ length: 6 }, (_, type) => {
      const todo = new Set(graph.keys()),
        costs = new Map();
      for (const p of todo) costs.set(p, this.s.nodes[Math.floor(p / 10)].type === type ? 0 : Infinity);
      while (todo.size) {
        let best,
          distance = Infinity;
        for (const p of todo)
          if (costs.get(p) < distance) {
            best = p;
            distance = costs.get(p);
          }
        if (best === undefined) break;
        todo.delete(best);
        for (const [p, cost] of graph.get(best)) costs.set(p, Math.min(costs.get(p), distance + cost));
      }
      return costs;
    });
  }
  // Structural edits have their own history. Undo never rewinds time, score
  // or demand, even if a train changed position while the player was editing.
  layout() {
    return this.lines.map((l) => ({ stops: l.stops.slice(), count: l.trains.length, cars: l.cars }));
  }
  unload(id, load) {
    const n = this.s.nodes[id];
    for (const type of load) {
      if (type === n.type) this.s.passengers++;
      else n.queue.push(type);
    }
  }
  rebuild(layout) {
    this.lines.forEach((line, i) => {
      if (!layout[i]) return;
      const { stops, count, cars } = layout[i],
        old = line.stops;
      const preserved = [];
      for (const v of line.trains) {
        const a = old[v.edge],
          b = old[v.edge + 1];
        const edge = stops.findIndex((s, j) => s === a && stops[j + 1] === b);
        if (edge >= 0 && preserved.length < count) {
          v.edge = edge;
          this.unload(v.t < 0.5 ? a : b, v.load.splice(6 + cars * 4));
          preserved.push(v);
        } else {
          this.unload(v.t < 0.5 ? a : b, v.load);
        }
      }
      while (preserved.length < count) {
        const amount = stops.length - 1;
        let best = -1,
          position = 0;
        // Put added trains in the largest gap in the round-trip timetable.
        const period = amount * (stops[0] === stops.at(-1) ? 1 : 2);
        for (let k = 0; k < period; k += 0.5) {
          let gap = period;
          for (const v of preserved) {
            const d = Math.abs(k - (v.dir > 0 ? v.edge + v.t : period - v.edge - v.t));
            gap = Math.min(gap, d, period - d);
          }
          if (gap > best) {
            best = gap;
            position = k;
          }
        }
        const d = position >= amount ? period - position : position;
        const e = Math.min(amount - 1, Math.floor(d));
        const added = train(e, d - e, position >= amount ? -1 : 1);
        added.pickup = Number.isInteger(d);
        preserved.push(added);
      }
      line.stops = stops;
      line.trains = preserved;
      line.cars = cars;
    });
    this.refresh();
    this.lines.forEach(({ stops, trains, cars }, l) => {
      for (const v of trains) {
        if (!v.pickup) continue;
        this.board(v, l, this.s.nodes[stops[v.edge + v.t]], cars);
        delete v.pickup;
      }
    });
  }
  edit(i, stops, count, cars) {
    const next = this.layout(),
      before = next[i];
    if (stops.length === 1) stops = [];
    const closed = stops.length > 3 && stops[0] === stops.at(-1);
    if (
      stops.some((id) => id < 0 || id >= this.s.open) ||
      new Set(stops).size !== stops.length - Number(closed)
    )
      return 'Each stop can appear only once';
    if (!stops.length) {
      count = 0;
      cars = 0;
    }
    count ??= Math.max(1, before.count);
    cars ??= before.cars;
    if (count > before.count + this.available) return 'No spare trains. Move one from another line.';
    if (count > stops.length || count < Number(stops.length > 0))
      return 'Keep one train per line, up to one per stop';
    if (cars > this.spareCars + before.cars || cars < 0 || cars > 2) return 'No spare carriages';
    next[i] = { stops, count, cars };
    if (this.usedBridges(next) > this.s.bridges) return 'No spare bridges. Try a shorter crossing.';
    const last = this.layout();
    if (JSON.stringify(last) === JSON.stringify(next)) return '';
    this.s.history.push(last);
    if (this.s.history.length > 32) this.s.history.shift();
    this.rebuild(next);
    return '';
  }
  undo() {
    if (this.s.history.length) this.rebuild(this.s.history.pop());
  }
  spawn(n) {
    const dest = [...new Set(this.stations.map((v) => v.type))].filter((type) => type !== n.type);
    if (dest.length && (!this.s.relaxed || n.queue.length < 16))
      n.queue.push(dest[Math.floor(this.random() * dest.length)]);
  }
  arrive(v, l) {
    const { stops, cars } = this.lines[l];
    const id = stops[v.edge + Number(v.dir > 0)],
      n = this.s.nodes[id];
    v.docked = { ids: stops.slice(v.edge, v.edge + 2), dir: v.dir };
    v.edge += v.dir;
    if (v.edge < 0 || v.edge >= stops.length - 1) {
      if (stops[0] === stops.at(-1)) v.edge = v.dir === 1 ? 0 : stops.length - 2;
      else {
        v.dir *= -1;
        v.edge = v.dir === 1 ? 0 : stops.length - 2;
      }
    }
    v.t = v.dir === 1 ? 0 : 1;
    v.wait = 0.84;
    this.board(v, l, n, cars);
  }
  board(v, l, n, cars) {
    const { stops } = this.lines[l],
      id = n.id;
    const next = stops[v.edge + Number(v.dir > 0)];
    const onward = (type) => this.paths[type].get(next * 10 + l) + this.tracks[l][v.edge].length + 65;
    const best = (type) =>
      Math.min(...this.atStation[id].map((line) => this.paths[type].get(id * 10 + line)));
    const boarding = [];
    for (const type of v.load) {
      if (type === n.type) this.s.passengers++;
      else if (onward(type) <= best(type) + 0.01 && Number.isFinite(onward(type))) boarding.push(type);
      else n.queue.push(type);
    }
    n.queue = n.queue.filter((type) => {
      if (type === n.type) {
        this.s.passengers++;
        return false;
      }
      if (
        boarding.length >= 6 + 4 * cars ||
        !Number.isFinite(onward(type)) ||
        onward(type) > best(type) + 0.01
      )
        return true;
      boarding.push(type);
      return false;
    });
    v.load = boarding;
  }
  step(dt) {
    const s = this.s;
    if (s.loss !== null || s.choice) return;
    s.time += dt;
    this.lines.forEach((line, l) => {
      for (const v of line.trains) {
        if (v.wait > 0) {
          v.wait -= dt;
          continue;
        }
        v.t += (v.dir * dt * 82) / this.tracks[l][v.edge].length;
        if (v.t >= 1 || v.t <= 0) this.arrive(v, l);
      }
    });
    if (s.time >= s.nextStation && s.open < s.nodes.length) {
      const n = s.nodes[s.open++];
      this.spawn(n);
      s.nextStation += s.blank && s.open < 10 ? 20 : Math.max(27, 47 - this.day);
    }
    if (s.time >= s.nextArrival) {
      this.spawn(s.nodes[Math.floor(this.random() * s.open)]);
      s.nextArrival +=
        (0.7 + this.random() * 0.6) *
        (this.rush ? 0.68 : 1.1) *
        Math.max(0.42, 1.36 - 0.043 * this.day) *
        (14 / Math.max(7, s.open));
    }
    for (const n of this.stations) {
      if (n.queue.length > LIMIT && !s.relaxed) n.risk += dt;
      else n.risk = Math.max(0, n.risk - 2.5 * dt);
      if (n.risk >= GRACE) s.loss = n.id;
    }
    if (s.time >= s.week * WEEK && s.loss === null) s.choice = true;
  }
  reward(what) {
    if (!this.s.choice) return;
    this.s.week++;
    this.s.choice = false;
    this.s.fleet++;
    if (what === 'line' && this.lines.length < colors.length)
      this.lines.push({ stops: [], trains: [], cars: 0 });
    if (what === 'bridges') this.s.bridges += 2;
    if (what === 'cars') this.s.carriages += 2;
    if (what === 'train') this.s.fleet++;
    this.refresh();
  }
}
