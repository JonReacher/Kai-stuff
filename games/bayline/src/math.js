// Small, shared geometry helpers. Points are always in map units unless noted.
export const TAU = Math.PI * 2;
export const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
export const mix = (a, b, t) => a + (b - a) * t;
export const point = (x, y) => ({ x, y });
export const lerp = (p, q, t) => point(mix(p.x, q.x, t), mix(p.y, q.y, t));
export const dist = (a, b) => {
  const dx = a.x - b.x,
    dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
};
export const wrap = (index, count) => ((index % count) + count) % count;

export function hash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; ++i) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

// Mulberry32. Keep random streams for city planning and demand separate.
export function random(seed) {
  return () => {
    let n = (seed = (seed + 0x6d2b79f5) | 0);
    n = Math.imul(n ^ (n >>> 15), n | 1);
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
}

export function project(p, a, b) {
  const x = b.x - a.x,
    y = b.y - a.y;
  return clamp(((p.x - a.x) * x + (p.y - a.y) * y) / (x * x + y * y || 1), 0, 1);
}
export function gap(p, a, b) {
  const t = project(p, a, b);
  const dx = p.x - (a.x + t * (b.x - a.x)),
    dy = p.y - (a.y + t * (b.y - a.y));
  return Math.sqrt(dx * dx + dy * dy);
}

export function polygonContains(p, points) {
  let result = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const a = points[j],
      b = points[i];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) result = !result;
  }
  return result;
}

// Flatten a rounded polyline once. The same points drive drawing, hit tests and train motion.
export function roundPath(points, radius, closed = false) {
  if (points.length < 3 || !radius) return points;
  const out = [],
    n = points.length;
  if (!closed) out.push(points[0]);
  for (let i = closed ? 0 : 1; i < n - (closed ? 0 : 1); i++) {
    const b = points[i],
      a = points[wrap(i - 1, n)],
      c = points[(i + 1) % n];
    const u = dist(a, b),
      v = dist(b, c),
      r = Math.min(radius, 0.47 * u, 0.47 * v);
    if (r < 0.4) {
      out.push(b);
      continue;
    }
    const start = lerp(b, a, r / u),
      end = lerp(b, c, r / v);
    const steps = Math.max(4, Math.min(12, Math.ceil(r / 4)));
    for (let j = 0; j <= steps; j++) {
      const t = j / steps;
      out.push(lerp(lerp(start, b, t), lerp(b, end, t), t));
    }
  }
  if (!closed) out.push(points[n - 1]);
  return out;
}

export function measure(points) {
  const marks = [0];
  for (let i = 1; i < points.length; ++i) marks.push(marks[i - 1] + dist(points[i - 1], points[i]));
  return { points, marks, length: marks[marks.length - 1] };
}

export function along(path, distance) {
  const { points, marks, length } = path;
  const d = clamp(distance, 0, length);
  let lo = 1,
    hi = points.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (marks[mid] < d) lo = mid + 1;
    else hi = mid;
  }
  const a = points[lo - 1],
    b = points[lo];
  const t = (d - marks[lo - 1]) / (marks[lo] - marks[lo - 1] || 1);
  return { x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), angle: Math.atan2(b.y - a.y, b.x - a.x) };
}

export function nearestOnPath(p, path) {
  let distance = Infinity,
    at = 0;
  const { points, marks } = path;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i],
      d = gap(p, a, b);
    if (d < distance) {
      distance = d;
      at = mix(marks[i - 1], marks[i], project(p, a, b));
    }
  }
  return { distance, fraction: at / (path.length || 1) };
}
