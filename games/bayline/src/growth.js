import { random, dist, clamp, TAU, point } from './math.js';
import { buildable, isWater } from './geography.js';
import { corners } from './tracks.js';

export const shapes = [
  'Circle',
  'Triangle',
  'Square',
  'Diamond',
  'Star',
  'Pentagon',
  'Cross',
  'Hexagon',
  'Crescent',
];
export const DAY = 12,
  WEEK = DAY * 7,
  HZ = 30;
export const weekday = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const weekOf = (s) => 1 + Math.floor(s.tick / (WEEK * HZ));
export const dayOf = (s) => Math.floor(s.tick / (DAY * HZ)) % 7;
export const stationLimit = (s) => (s.hub ? 16 : 8);
export const GRACE = 32;
export const capacity = (train) => 6 * (1 + train.cars);
export const modes = {
  normal: ['Normal', 'Connect a growing city. Keep queues moving to stay open.'],
  endless: ['Endless', 'Limited equipment, with no shutdowns. Take your time.'],
  extreme: ['Extreme', 'Each track is permanent. You can extend lines and move trains.'],
  creative: ['Creative', 'Place your own stations and use unlimited equipment.'],
  daily: ['Daily challenge', 'One city and one timetable for everyone today.'],
};

const snap = (n) => 12 * Math.round(n / 12);
const stream = (seed, n) => random((seed ^ Math.imul(n + 1, 0x9e3779b1)) >>> 0);
function typeFor(n, seed) {
  const rnd = stream(seed + 731, n);
  if (n < 3) return (n + (seed % 3)) % 3;
  if (n === 3) return 0;
  const special = [6, 10, 15, 21, 27, 33].indexOf(n);
  if (special >= 0) return [3, 4, 5, 6, 7, 8][special];
  const p = rnd();
  if (n > 12 && p > 0.93) return 3 + Math.floor(rnd() * Math.min(6, 1 + Math.floor((n - 6) / 6)));
  return p < 0.44 ? 0 : p < 0.75 ? 1 : 2;
}

function startPoint(city, n, rnd) {
  const base = city.sites[n];
  for (let t = 0; t < 45; ++t) {
    const p = point(snap(base.x + 92 * (rnd() - 0.5)), snap(base.y + 108 * (rnd() - 0.5)));
    if (buildable(city, p, 30)) return p;
  }
  return { ...base };
}

// An inexpensive preference for early sites on an already occupied bank.
// It uses potential connections, never the player's current tracks.
function dryLink(city, a, b) {
  for (let k = 0; k < 2; k++) {
    const v = corners(a, b, k);
    let dry = true;
    for (let i = 1; i < v.length && dry; ++i) {
      const p = v[i - 1],
        q = v[i],
        steps = Math.ceil(dist(p, q) / 12);
      for (let j = 1; j < steps; j++) {
        if (isWater(city, { x: p.x + ((q.x - p.x) * j) / steps, y: p.y + ((q.y - p.y) * j) / steps })) {
          dry = false;
          break;
        }
      }
    }
    if (dry) return true;
  }
  return false;
}

function district(city, stations, n, rnd) {
  const target = city.centres[Math.floor(rnd() * Math.min(city.centres.length, 1 + Math.floor(n / 3)))];
  const desired = clamp(190 - n * 4, 104, 172);
  // The city can grow beyond the initial viewport in long Endless sessions.
  const expand = Math.sqrt(Math.max(0, n - 39)) * 66;
  const halfW = Math.min(546, 254 + 22 * n) + expand;
  const halfH = Math.min(359, 125 + 22 * n) + expand * 0.71;
  let best,
    quality = -Infinity;
  for (let i = 0; i < 160; i++) {
    const anchor = stations[Math.floor(rnd() * stations.length)];
    const angle = TAU * rnd(),
      r = desired * (0.8 + 1.15 * rnd());
    const p =
      i % 4
        ? point(snap(anchor.x + Math.cos(angle) * r), snap(anchor.y + Math.sin(angle) * r))
        : point(snap(600 + (2 * rnd() - 1) * halfW), snap(415 + (2 * rnd() - 1) * halfH));
    if (Math.abs(p.x - 600) > halfW || Math.abs(p.y - 415) > halfH) continue;
    let d = Infinity,
      near;
    for (const s of stations) {
      const l = dist(s, p);
      if (l < d) {
        d = l;
        near = s;
      }
    }
    if (d < (i > 120 ? 81 : Math.max(92, desired * 0.78)) || d > 365 || !buildable(city, p, 26)) continue;
    let score = 65 * rnd() - 0.46 * Math.abs(d - desired) - 0.115 * dist(p, target);
    if (n < 7 && !dryLink(city, p, near)) score -= 96;
    if (
      Math.min(
        Math.abs(p.x - near.x),
        Math.abs(p.y - near.y),
        Math.abs(Math.abs(p.x - near.x) - Math.abs(p.y - near.y))
      ) < 4
    )
      score += 14;
    if (score > quality) {
      best = p;
      quality = score;
    }
  }
  // Dense custom layouts or a narrow headland can defeat a local search.
  if (!best) {
    for (let ring = 1; ring < 160 && !best; ++ring) {
      for (let i = 0; i < ring * 12; i++) {
        const a = (TAU * i) / (ring * 12);
        const p = point(snap(600 + Math.cos(a) * ring * 60), snap(410 + Math.sin(a) * ring * 60));
        if (stations.every((s) => dist(s, p) >= 92) && buildable(city, p, 26)) {
          best = p;
          break;
        }
      }
    }
  }
  return best;
}

export function generate(city, state) {
  const n = state.generated,
    rnd = stream(state.seed, n);
  // Growth can be switched back on after a Creative player clears the map.
  // Use a fresh central site when there is no station to expand from.
  const pos =
    n < 3 || !state.stations.length ? startPoint(city, n % 3, rnd) : district(city, state.stations, n, rnd);
  return { ...pos, type: typeFor(n, state.seed) };
}

export function nextOpening(state) {
  const n = state.generated;
  return (
    HZ *
    (n === 3
      ? 17
      : Math.round(21 + stream(state.seed + 67, n)() * 9 + Math.min(30, Math.max(0, n - 24) * 0.8)))
  );
}

// A passenger's timing and preference are indexed by station and arrival number.
// Congestion on one bank can't perturb the random stream on the other.
export function demand(state, s) {
  const rnd = stream(state.seed + Math.imul(s.id, 0x92d68ca2), s.arrivals);
  const weeks = state.tick / (WEEK * HZ);
  const rush = 1 + 0.12 * Math.cos(TAU * (state.tick / (HZ * DAY) - 0.34));
  const base = state.mode === 'creative' ? 11 : Math.max(2.1, 13.2 / (1 + 0.145 * weeks));
  const delay = Math.round((HZ * base * (0.71 + 0.58 * rnd()) * rush) / s.traffic);
  const destinations = [],
    counts = new Map();
  for (const site of state.stations) {
    if (site.type !== s.type) counts.set(site.type, (counts.get(site.type) || 0) + 1);
  }
  let total = 0;
  for (const [type, count] of counts) {
    total += Math.pow(count, 0.72) * (type < 3 ? 1 : Math.min(1.15, 0.55 + weeks * 0.08));
    destinations.push({ type, total });
  }
  const pick = rnd() * total;
  return { delay, dest: destinations.find((d) => d.total > pick)?.type };
}

export function makeStation(state, spec) {
  const id = state.nextStation++;
  const rnd = stream(state.seed + 11, id);
  return {
    id,
    x: spec.x,
    y: spec.y,
    type: spec.type,
    hub: false,
    queue: [],
    pressure: 0,
    created: state.tick,
    next: state.tick + Math.round(HZ * (4 + 7 * rnd())),
    traffic: 0.87 + rnd() * 0.26,
    arrivals: 0,
  };
}
