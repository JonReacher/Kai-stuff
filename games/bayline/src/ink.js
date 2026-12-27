import { TAU, clamp, point, mix } from './math.js';

const light = {
  paper: '#faf9f4',
  fill: '#fffefb',
  ink: '#192c3b',
  muted: '#61717b',
  park: '#e0ecd9',
  water: '#b6dded',
  subtle: '#e6e7e2',
  warning: '#dc4234',
  lines: [
    '#f2543f',
    '#069987',
    '#f6af25',
    '#3874dc',
    '#9e5bc6',
    '#e26097',
    '#8ca538',
    '#ae6c49',
    '#398baa',
    '#d2436b',
  ],
};
const night = {
  paper: '#10202e',
  fill: '#172a3b',
  ink: '#eff6f6',
  muted: '#9eb6c5',
  park: '#193736',
  water: '#21445e',
  subtle: '#314657',
  warning: '#ff7868',
  lines: [
    '#ff6f57',
    '#1cc5ac',
    '#ffc54a',
    '#6ca4ff',
    '#c792f1',
    '#fa89b4',
    '#aacb5d',
    '#ea9364',
    '#61bfd6',
    '#ff678d',
  ],
};
export const theme = (dark) => (dark ? night : light);
// Reorder each local network's line colours while keeping distant hues
// adjacent in the equipment rack. The atlas colour leads every network.
const palettes = {
  london: [0, 1, 2, 3, 4, 5],
  paris: [3, 0, 1, 2, 5, 4],
  'new-york': [2, 3, 0, 1, 4, 5],
  tokyo: [5, 1, 3, 2, 4, 0],
  berlin: [1, 2, 4, 0, 3, 5],
  sydney: [3, 2, 5, 1, 0, 4],
  amsterdam: [0, 3, 1, 5, 2, 4],
  stockholm: [3, 1, 5, 2, 0, 4],
  'hong-kong': [5, 2, 1, 3, 0, 4],
  chicago: [3, 0, 2, 4, 1, 5],
  singapore: [1, 0, 4, 2, 3, 5],
  montreal: [4, 2, 1, 0, 3, 5],
};
function index(slot, city) {
  return palettes[city?.id]?.[slot] ?? slot;
}
export function labelInk(slot, dark, city) {
  return dark || (slot !== 0 && [2, 6].includes(index(slot, city))) ? '#122635' : '#fff';
}
export function lineColor(slot, colors, city) {
  if (city && slot === 0 && colors === light && city.id !== 'london') return city.color;
  return (
    colors.lines[index(slot, city)] ||
    'hsl(' + Math.round((slot * 137.508 + 19) % 360) + ',65%,' + (colors === night ? 67 : 45) + '%)'
  );
}
export function label(slot) {
  let key = '';
  for (let n = slot + 1; n > 0; n = Math.floor((n - 1) / 26))
    key = String.fromCharCode(65 + ((n - 1) % 26)) + key;
  return key;
}
export function mixColor(a, b, k) {
  const c = (i) => Math.round(mix(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), k));
  return 'rgb(' + c(1) + ',' + c(3) + ',' + c(5) + ')';
}
export function trace(ctx, points, closed = false) {
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
  if (closed) ctx.closePath();
}
export function disk(ctx, x, y, r, fill, stroke, w = 1) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.lineWidth = w;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}
export function box(ctx, x, y, w, h, r) {
  r = clamp(r, 0, Math.min(w, h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function radial(n, start, outer, inner = outer) {
  return Array.from({ length: n }, (_, i) => {
    const angle = start + (i * TAU) / n,
      r = i % 2 ? inner : outer;
    return point(Math.cos(angle) * r, Math.sin(angle) * r);
  });
}
const glyphs = [
  null,
  [point(0, -1.18), point(1.09, 0.84), point(-1.09, 0.84)],
  [point(-0.91, -0.91), point(0.91, -0.91), point(0.91, 0.91), point(-0.91, 0.91)],
  radial(4, 0, 1.19),
  radial(10, -Math.PI / 2, 1.28, 0.61),
  radial(5, -Math.PI / 2, 1.1),
  [
    [-0.4, -1],
    [0.4, -1],
    [0.4, -0.4],
    [1, -0.4],
    [1, 0.4],
    [0.4, 0.4],
    [0.4, 1],
    [-0.4, 1],
    [-0.4, 0.4],
    [-1, 0.4],
    [-1, -0.4],
    [-0.4, -0.4],
  ].map(([x, y]) => point(x, y)),
  radial(6, 0, 1.07),
  null,
];

export function symbol(ctx, type, x, y, r, fill, stroke, width = 0) {
  if (!type) return disk(ctx, x, y, r, fill, stroke, width);
  ctx.beginPath();
  if (type === 8) {
    ctx.arc(x, y, r, -Math.PI / 3, Math.PI / 3, true);
    ctx.bezierCurveTo(x - r * 0.32, y + r * 0.5, x - r * 0.32, y - r * 0.5, x + 0.5 * r, y - 0.866 * r);
  } else {
    const points = glyphs[type];
    ctx.moveTo(x + points[0].x * r, y + points[0].y * r);
    for (let i = 1; i < points.length; i++) ctx.lineTo(x + points[i].x * r, y + points[i].y * r);
  }
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineJoin = 'round';
    ctx.lineWidth = width;
    ctx.stroke();
  }
}

export function symbolPath(type) {
  if (!type) return 'M12 3a9 9 0 1 1 0 18A9 9 0 1 1 12 3Z';
  if (type === 8) return 'M16 4a9 9 0 1 0 0 16q-11-8 0-16Z';
  return (
    'M' +
    glyphs[type].map((p) => (12 + p.x * 8.5).toFixed(2) + ',' + (12 + p.y * 8.5).toFixed(2)).join('L') +
    'Z'
  );
}

export function paintCity(ctx, city, colors) {
  const water = colors === night ? mixColor(colors.water, city.water, 0.08) : city.water;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const f of city.features) {
    if (f.type === 'park') {
      trace(ctx, f.points, true);
      ctx.fillStyle = colors.park;
      ctx.fill();
    }
  }
  for (const f of city.features) {
    if (f.type === 'park') continue;
    trace(ctx, f.points, !f.width);
    if (f.width) {
      ctx.lineWidth = f.width;
      ctx.strokeStyle = water;
      ctx.stroke();
    } else {
      ctx.fillStyle = f.type === 'water' ? water : colors.paper;
      ctx.fill();
    }
  }
}

// A small rounded rail car, with a windscreen and six visible seats.
export function railcar(
  ctx,
  p,
  angle,
  length,
  width,
  color,
  colors,
  riders = [],
  engine = true,
  poster = false
) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(angle);
  const l = length,
    w = width;
  box(ctx, -l / 2, -w / 2, l, w, w * 0.27);
  ctx.lineWidth = Math.max(1.7, w * 0.18);
  ctx.strokeStyle = colors.paper;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.fill();
  const white = '#fffefa';
  if (engine) {
    box(ctx, l * 0.26, -w * 0.31, l * 0.114, w * 0.62, w * 0.082);
    ctx.fillStyle = white;
    ctx.fill();
  }
  if (poster) {
    for (let i = 0; i < 3; i++) {
      box(ctx, (-0.383 + i * 0.197) * l, -w * 0.27, l * 0.13, w * 0.54, w * 0.058);
      ctx.fillStyle = white;
      ctx.fill();
    }
  } else {
    const r = Math.min(w * 0.156, l * 0.077);
    for (let i = 0; i < 6; i++) {
      const x = ((i % 3) - 1) * l * 0.208 - (engine ? l * 0.078 : 0),
        y = (i < 3 ? -1 : 1) * w * 0.207;
      if (riders[i]) symbol(ctx, riders[i].dest, x, y, r, white);
      else disk(ctx, x, y, r * 0.58, 'rgba(15,34,55,.24)');
    }
  }
  ctx.restore();
}
