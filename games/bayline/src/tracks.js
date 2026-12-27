import { point, dist, lerp, gap, measure, roundPath, along, clamp } from './math.js';
import { isWater } from './geography.js';

export const pair = (a, b) => (a < b ? a + '/' + b : b + '/' + a);
export const edgeCount = (line) => line.stops.length - (line.loop ? 0 : 1);
export const stopAfter = (line, i) => line.stops[(i + 1) % line.stops.length];

// Use the two shortest octilinear elbows and some slightly longer doglegs.
// Variant numbers are persisted, so unrelated construction never moves existing track.
export function corners(a, b, variant = 0) {
  const dx = b.x - a.x,
    dy = b.y - a.y;
  const ax = Math.abs(dx),
    ay = Math.abs(dy),
    sx = Math.sign(dx) || 1,
    sy = Math.sign(dy) || 1;
  const d = Math.min(ax, ay),
    nx = sx * d,
    ny = sy * d;
  const at = (x, y) => point(a.x + x, a.y + y);
  let path;
  switch (variant) {
    case 0:
      path = [at(dx - nx, dy - ny)];
      break;
    case 1:
      path = [at(nx, ny)];
      break;
    case 2:
      path = [at((dx - nx) / 2, (dy - ny) / 2), at((dx + nx) / 2, (dy + ny) / 2)];
      break;
    case 3:
      path = [at(nx / 2, ny / 2), at(dx - nx / 2, dy - ny / 2)];
      break;
    case 4:
      path = [at(dx, 0)];
      break;
    case 5:
      path = [at(0, dy)];
      break;
    default: {
      const k = Math.min(59, (Math.max(ax, ay) - d) * 0.45);
      const u = variant === 6 ? k : k + d,
        v = variant === 6 ? k + d : k;
      const sign = variant === 6 ? -1 : 1;
      path =
        ax > ay
          ? [at(sx * u, sign * sy * u), at(dx - sx * v, dy + sign * sy * v)]
          : [at(sign * sx * u, sy * u), at(dx + sign * sx * v, dy - sy * v)];
    }
  }
  const out = [a];
  for (const p of path) if (dist(p, out[out.length - 1]) > 0.01 && dist(p, b) > 0.01) out.push(p);
  return [...out, b];
}

export function waterSpans(city, path) {
  const steps = Math.max(2, Math.ceil(path.length / 4)),
    spans = [];
  let wet = false;
  for (let i = 0; i <= steps; ++i) {
    const water = isWater(city, along(path, (i * path.length) / steps));
    if (wet === water) continue;
    const at = Math.max(0, (i - 0.5) / steps);
    if (water) {
      const last = spans[spans.length - 1];
      if (!last || (at - last[1]) * path.length > 12) spans.push([at, 1]);
    } else spans[spans.length - 1][1] = at;
    wet = water;
  }
  return spans.filter(([start, end]) => (end - start) * path.length >= 5);
}

function grade(path, stops, previous) {
  const { vertices: v, length, water } = path;
  let cost = length + water.length * 88 + (v.length - 2) * 14;
  for (let i = 1; i < v.length; i++) {
    const a = v[i - 1],
      b = v[i];
    if (dist(a, b) < 31) cost += 4;
    for (const s of stops) {
      if (s === v[0] || s === v[v.length - 1]) continue;
      const d = gap(s, a, b);
      if (d < 45) cost += (45 - d) * 6;
    }
    // Prefer different exits at a junction and discourage near-collinear tracks.
    const p = lerp(a, b, 0.25),
      q = lerp(a, b, 0.75);
    for (const other of previous.values()) {
      for (let j = 1; j < other.vertices.length; j++) {
        const c = other.vertices[j - 1],
          d = other.vertices[j];
        if (gap(p, c, d) < 12 && gap(q, c, d) < 12) cost += 140;
        else if (gap(p, c, d) < 10 || gap(q, c, d) < 10) cost += 22;
        if (a === c || a === d) cost += gap(lerp(a, b, Math.min(1, 44 / dist(a, b))), c, d) < 9 ? 150 : 0;
        if (b === c || b === d) cost += gap(lerp(b, a, Math.min(1, 44 / dist(a, b))), c, d) < 9 ? 150 : 0;
      }
    }
  }
  return cost;
}

export function track(city, a, b, variant, stops = [], previous = new Map()) {
  if (a.id > b.id) [a, b] = [b, a];
  const make = (k) => {
    const vertices = corners(a, b, k),
      path = measure(roundPath(vertices, 34));
    return { ...path, vertices, variant: k, a: a.id, b: b.id, water: waterSpans(city, path), slots: [] };
  };
  if (variant != null) return make(variant);
  let best,
    score = Infinity;
  const seen = new Set();
  for (let k = 0; k < 8; ++k) {
    const v = corners(a, b, k);
    const key = v.map((p) => p.x + ',' + p.y).join(' ');
    if (seen.has(key)) continue;
    seen.add(key);
    const path = make(k),
      cost = grade(path, stops, previous);
    if (cost < score) {
      score = cost;
      best = path;
    }
  }
  return best;
}

// Transactional planning. The stock check takes place against the entire proposed network.
export function plan(city, stations, routes, variants = {}, oldMap = null) {
  const stops = new Map(stations.map((s) => [s.id, s]));
  const paths = new Map(),
    lines = new Map(),
    layout = {};
  let crossings = 0;
  for (const route of routes) {
    const segments = [];
    for (let i = 0; i < edgeCount(route); i++) {
      const start = route.stops[i],
        end = stopAfter(route, i);
      const key = pair(start, end);
      let path = paths.get(key);
      if (!path) {
        const old = oldMap?.paths.get(key);
        if (
          old &&
          old.variant === variants[key] &&
          stops.get(old.a) === old.vertices[0] &&
          stops.get(old.b) === old.vertices[old.vertices.length - 1]
        )
          path = { ...old, slots: [] };
        else path = track(city, stops.get(start), stops.get(end), variants[key], stations, paths);
        crossings += path.water.length;
        paths.set(key, path);
        layout[key] = path.variant;
      }
      path.slots.push(route.slot);
      segments.push({ start, end, path, key });
    }
    lines.set(route.slot, { ...route, segments });
  }
  return { stops, paths, lines, crossings, layout };
}

// Constant acceleration at each end, with a cruising section on longer tracks.
const SPEED = 112,
  RAMP = 0.57,
  ACCEL = SPEED / RAMP;
export const travelTime = (length) =>
  length < SPEED * RAMP ? 2 * Math.sqrt(length / ACCEL) : RAMP + length / SPEED;
export function progress(length, elapsed) {
  const tMax = travelTime(length);
  const t = clamp(elapsed, 0, tMax),
    x = Math.min(t, tMax - t);
  const r = Math.min(RAMP, tMax / 2);
  const distance = x <= r ? 0.5 * ACCEL * x * x : SPEED * (x - r / 2);
  return t > tMax / 2 ? 1 - distance / length : distance / length;
}

export function timeAt(length, fraction) {
  const tMax = travelTime(length),
    d = length * Math.min(fraction, 1 - fraction);
  const time = d < (SPEED * RAMP) / 2 ? Math.sqrt((2 * Math.max(0, d)) / ACCEL) : d / SPEED + RAMP / 2;
  return fraction > 0.5 ? tMax - time : time;
}
