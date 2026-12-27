import { travelTime, pair, progress } from './tracks.js';
import { along, wrap } from './math.js';
import { capacity } from './growth.js';

export const legKey = (slot, a, b) => slot + ':' + a + '>' + b;
export const trainLeg = (service, t) => service.legs.get(legKey(t.slot, t.a, t.b));
export const dwell = (s) => (s.hub ? 0.49 : 0.82);

export function pose(r, t) {
  const fraction = progress(r.path.length, t);
  return along(r.path, r.path.length * (r.a === r.path.a ? fraction : 1 - fraction));
}

// A shuttle visits outbound and return platforms in one cycle. A loop may have
// two independent cycles. Only cycles with assigned trains enter the router.
export function timetables(map) {
  const cycles = [],
    legs = new Map();
  for (const line of map.lines.values()) {
    const forward = line.stops,
      order = line.loop
        ? [forward, [...forward].reverse()]
        : [forward.concat(forward.slice(1, -1).reverse())];
    for (const stops of order) {
      const cycle = { slot: line.slot, runs: [], period: 0, trains: [] };
      for (let i = 0; i < stops.length; ++i) {
        const a = stops[i],
          b = stops[(i + 1) % stops.length];
        const path = map.paths.get(pair(a, b));
        const run = {
          slot: line.slot,
          a,
          b,
          index: i,
          cycle,
          path,
          time: travelTime(path.length),
          dwell: dwell(map.stops.get(a)),
          offset: cycle.period,
        };
        cycle.period += run.time + run.dwell;
        cycle.runs.push(run);
        legs.set(legKey(line.slot, a, b), run);
      }
      cycle.runs.forEach((r, i) => {
        r.next = cycle.runs[wrap(i + 1, stops.length)];
        r.prev = cycle.runs[wrap(i - 1, stops.length)];
      });
      cycles.push(cycle);
    }
  }
  return { cycles, legs };
}

export function assignCycles(service, trains) {
  for (const c of service.cycles) c.trains.length = 0;
  for (const t of trains) trainLeg(service, t).cycle.trains.push(t);
}

// Identify the largest headway on the least served direction.
export function placement(service, slot, from) {
  const choices = service.cycles.filter((c) => c.slot === slot);
  const c = choices.sort((a, b) => a.trains.length - b.trains.length)[0];
  const at = (r, t) => ({ slot, a: r.a, b: r.b, t });
  if (from != null || !c.trains.length) {
    const r = from == null ? c.runs[0] : c.runs.find((r) => r.a === from) || c.runs[0];
    return at(r, -r.dwell);
  }
  const phases = c.trains
    .map((t) => {
      const r = trainLeg(service, t);
      return wrap(r.offset + r.dwell + t.t, c.period);
    })
    .sort((a, b) => a - b);
  let slotTime = 0,
    longest = -1;
  for (let i = 0; i < phases.length; i++) {
    const gap = (i + 1 < phases.length ? phases[i + 1] : c.period + phases[0]) - phases[i];
    if (gap > longest) {
      longest = gap;
      slotTime = wrap(phases[i] + gap / 2, c.period);
    }
  }
  const r = c.runs.find((r) => r.offset + r.time + r.dwell > slotTime) || c.runs[0];
  return at(r, slotTime - r.offset - r.dwell);
}

// Reverse multi-source Dijkstra. There is a public node for each station and
// one node for each directed departure. Waiting is paid when boarding, never
// for staying on the same train. Distances are cached per destination shape.
function solve(edges, sources) {
  const d = new Float64Array(edges.length).fill(Infinity);
  const heap = [];
  function push(node, cost) {
    if (cost >= d[node]) return;
    d[node] = cost;
    let i = heap.length;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heap[p].cost <= cost) break;
      heap[i] = heap[p];
      i = p;
    }
    heap[i] = { node, cost };
  }
  for (const s of sources) push(s, 0);
  while (heap.length) {
    const first = heap[0],
      tail = heap.pop();
    if (heap.length) {
      let i = 0;
      while (i * 2 + 1 < heap.length) {
        let j = i * 2 + 1;
        if (j + 1 < heap.length && heap[j + 1].cost < heap[j].cost) ++j;
        if (heap[j].cost >= tail.cost) break;
        heap[i] = heap[j];
        i = j;
      }
      heap[i] = tail;
    }
    if (first.cost === d[first.node]) {
      for (const [from, cost] of edges[first.node]) push(from, cost + first.cost);
    }
  }
  return d;
}

export class Router {
  constructor(map, service) {
    this.platform = new Map();
    this.costs = new Map();
    this.targets = new Map();
    const e = (this.edges = []);
    for (const station of map.stops.values()) {
      const node = e.length;
      this.platform.set(station.id, node);
      e.push([]);
      if (!this.targets.has(station.type)) this.targets.set(station.type, []);
      this.targets.get(station.type).push(node);
    }
    for (const c of service.cycles) {
      if (!c.trains.length) continue;
      for (const run of c.runs) {
        run.node = e.length;
        e.push([]);
      }
      const seats = c.trains.reduce((n, t) => n + capacity(t), 0);
      const headway = c.period / c.trains.length;
      const wait = Math.max(0.6, headway * 0.5) + 0.55 + Math.min(4, (c.period / seats) * 0.22);
      for (const r of c.runs) {
        const at = this.platform.get(r.a);
        r.cost = r.time + r.next.dwell;
        e[r.node].push([at, wait]); // board
        e[at].push([r.node, 0]); // alight
        e[r.next.node].push([r.node, r.cost]); // ride one stop
      }
    }
  }
  times(dest) {
    if (!this.costs.has(dest)) this.costs.set(dest, solve(this.edges, this.targets.get(dest) || []));
    return this.costs.get(dest);
  }
  journey(station, dest) {
    return this.times(dest)[this.platform.get(station)];
  }
  take(run, dest) {
    // A train already here has zero additional wait. Board only for a strict
    // improvement. Disconnected destinations (Infinity) always stay in queue.
    if (!run.cycle.trains.length) return false;
    const d = this.times(dest);
    if (!(d[run.next.node] + run.cost < d[this.platform.get(run.a)] - 0.0001)) return false;
    // An open line can arrive here again after reversing at a terminus.
    // Don't use a seat for that detour when the rider can just wait here.
    for (let leg = run.next; leg.a !== run.a; leg = leg.next) {
      if (d[this.platform.get(leg.a)] <= d[leg.node] + 0.0001) return true;
    }
    return false;
  }
}
