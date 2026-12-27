import { point, roundPath, polygonContains, gap } from './math.js';

function shape(type, coords, width, radius) {
  const vertices = coords
    .trim()
    .split(/\s+/)
    .map((pair) => point(...pair.split(',').map(Number)));
  const points = roundPath(vertices, radius, !width);
  const xs = points.map((p) => p.x),
    ys = points.map((p) => p.y);
  const edge = width / 2;
  return {
    type,
    points,
    width,
    left: Math.min(...xs) - edge,
    right: Math.max(...xs) + edge,
    top: Math.min(...ys) - edge,
    bottom: Math.max(...ys) + edge,
  };
}
export const river = (w, coords, radius = 44) => shape('water', coords, w, radius);
export const sea = (coords, r = 26) => shape('water', coords, 0, r);
export const island = (coords, r = 22) => shape('land', coords, 0, r);
export const park = (coords, r = 28) => shape('park', coords, 0, r);

// Check the same layers, back to front, that are painted on the canvas.
export function isWater(city, p) {
  for (let k = city.features.length - 1; k >= 0; k--) {
    const f = city.features[k];
    if (f.type === 'park' || p.x < f.left || p.x > f.right || p.y < f.top || p.y > f.bottom) continue;
    if (!f.width) {
      if (polygonContains(p, f.points)) return f.type === 'water';
      continue;
    }
    for (let i = 1; i < f.points.length; i++) {
      const a = f.points[i - 1],
        b = f.points[i],
        r = f.width / 2;
      if (
        p.x + r < Math.min(a.x, b.x) ||
        p.x - r > Math.max(a.x, b.x) ||
        p.y + r < Math.min(a.y, b.y) ||
        p.y - r > Math.max(a.y, b.y)
      )
        continue;
      if (gap(p, a, b) < r) return true;
    }
  }
  return false;
}

export function buildable(city, p, clearance = 22) {
  if (isWater(city, p)) return false;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    if (isWater(city, { x: p.x + clearance * Math.cos(a), y: p.y + clearance * Math.sin(a) })) return false;
  }
  return true;
}
