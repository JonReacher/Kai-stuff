import { banks, wet } from './cities.js';

const tau = Math.PI * 2;
function seed(n) {
  return () => {
    n = (Math.imul(1664525, n) + 1013904223) >>> 0;
    return n / 4294967296;
  };
}
export function disc(c, x, y, r, color) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, tau);
  c.fill();
}
export function stroke(c, color, w) {
  c.lineWidth = w;
  c.strokeStyle = color;
  c.stroke();
}
export function rect(c, x, y, w, h, r, color) {
  c.fillStyle = color;
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
}
function poly(c, points, color) {
  c.beginPath();
  for (const [x, y] of points) c.lineTo(x, y);
  c.closePath();
  c.fillStyle = color;
  c.fill();
}
function path(c, points, color, width) {
  c.beginPath();
  for (const [x, y] of points) c.lineTo(x, y);
  stroke(c, color, width);
}
function tree(c, x, y, r, rand) {
  disc(c, x + 2, y + 3, r, '#65856929');
  disc(c, x, y + 1, r, rand() < 0.5 ? '#85be8b' : '#92c68b');
  disc(c, x - 0.5, y - 0.9, r * 0.88, rand() < 0.5 ? '#abd68e' : '#9fd096');
  disc(c, x - r * 0.25, y - r * 0.33, r * 0.38, '#cee89a79');
}
function park(c, [x, y, w, h], rand) {
  c.save();
  c.translate(x, y);
  c.rotate(rand() * 1.8 - 0.9);
  const points = [];
  for (let i = 0; i < 12; i++) {
    const t = (i / 12) * tau;
    points.push([Math.cos(t) * w * (0.86 + rand() * 0.23), Math.sin(t) * h * (0.9 + rand() * 0.16)]);
  }
  c.beginPath();
  c.moveTo((points[11][0] + points[0][0]) / 2, (points[11][1] + points[0][1]) / 2);
  points.forEach(([x, y], i) => {
    const [a, b] = points[(i + 1) % 12];
    c.quadraticCurveTo(x, y, (a + x) / 2, (b + y) / 2);
  });
  c.closePath();
  stroke(c, '#fffdf4', 8);
  c.fillStyle = '#cee6b4';
  c.fill();
  c.clip();
  c.beginPath();
  c.moveTo(-w, -0.4 * h);
  c.bezierCurveTo(0, h, 0, -h, w, h * 0.25);
  c.moveTo(0, -h);
  c.bezierCurveTo(w * 0.7, h * 0.2, -w * 0.6, 0, -w * 0.2, h);
  stroke(c, '#f6f5dc', 3.4);
  for (let i = 0; i < (w * h) / 780; i++) {
    const x = rand() * 2 * w - w,
      y = rand() * 2 * h - h;
    disc(c, x, y, rand() * 14 + 7, '#bddfa7');
    for (let j = 0; j < 3; j++) tree(c, x + rand() * 26 - 13, y + rand() * 24 - 12, 3 + rand() * 4.5, rand);
  }
  c.restore();
}
function blocks(c, rand, angle) {
  c.save();
  c.rotate(angle);
  let x = -2450;
  while (x < 2800) {
    const w = 36 + rand() * 50;
    let y = -1900;
    while (y < 2700) {
      const h = 30 + rand() * 53;
      if (x > -1500 && x < 2500 && y > -1500 && y < 2200) {
        const off = rand();
        const color = off < 0.16 ? '#f1eddd' : off < 0.39 ? '#f5f1e4' : '#f3efdf';
        rect(c, x, y, w, h, 4, color);
        if (rand() < 0.63) {
          // Individual buildings along the street wall.
          c.fillStyle = '#eae6d6';
          if (rand() < 0.5) {
            const len = 8 + rand() * (w - 17);
            c.fillRect(x + 4, y + 4, len, 5 + rand() * 6);
            c.fillRect(x + 4, y + 4, 7, h * 0.4);
          } else c.fillRect(x + w * 0.4, y + h * 0.58, w * 0.53, h * 0.32);
        }
      }
      y += h + (rand() < 0.2 ? 8 : 4);
    }
    x += w + (rand() < 0.2 ? 9 : 4);
  }
  c.restore();
}
function land(c, rand) {
  c.fillStyle = '#fdfbf2';
  c.fillRect(-3000, -3000, 7500, 7000);
  const zones = [
    [
      [-2500, -2200],
      [603, -2200],
      [603, 143],
      [315, 426],
      [-2500, 426],
    ],
    [
      [-2500, 434],
      [319, 434],
      [607, 151],
      [820, 151],
      [820, 2340],
      [-2500, 2340],
    ],
    [
      [611, 143],
      [611, -2200],
      [2500, -2200],
      [2500, 240],
      [1300, 240],
      [828, 712],
      [828, 143],
    ],
    [
      [828, 724],
      [1304, 248],
      [2500, 248],
      [2500, 2340],
      [828, 2340],
    ],
  ];
  zones.forEach((pts, i) => {
    c.save();
    poly(c, pts, '#fffdf3');
    c.clip();
    blocks(c, rand, [-0.29, 0.12, 0.28, -0.34][i]);
    c.restore();
  });
  for (const [x, y, end] of [
    [-150, 15, 640],
    [112, 950, 1053],
    [705, 900, 1509],
    [861, -166, 1512],
  ]) {
    c.beginPath();
    c.moveTo(x, y);
    c.bezierCurveTo(x + 400, y + 39, end - 300, 466, end, 464);
    stroke(c, '#fffdf3', 9);
  }
  for (let i = 0; i < 112; i++) {
    const x = rand() * 1930 - 230,
      y = rand() * 1340 - 250;
    if (rand() < 0.54) {
      c.save();
      c.translate(x, y);
      c.rotate(x < 700 ? 0.12 : -0.34);
      rect(c, -19, -9, 40, 21, 5, '#dfeacb');
      c.restore();
    }
    for (let j = 0; j < rand() * 5; j++)
      tree(c, x + rand() * 28 - 14, y + rand() * 17 - 8, 2.6 + rand() * 3, rand);
  }
}
function water(c, city, rand) {
  const r = city.river;
  // Beveled waterfront, beach and two bands of shallow water.
  const contour = [...r.map(([y, x]) => [x, y]), ...r.map(([y, , x]) => [x, y]).reverse()];
  c.save();
  c.lineJoin = 'round';
  poly(c, contour, '#89d6e6');
  stroke(c, '#fffdf2', 26);
  stroke(c, '#e4d7b7', 12);
  stroke(c, '#faf1d1', 9);
  c.fillStyle = '#88d4e6';
  c.fill();
  c.clip();
  stroke(c, '#9adee9', 53);
  stroke(c, '#afe7ee', 28);
  stroke(c, '#c8eff1', 13);
  stroke(c, '#fbffff', 3);
  c.lineCap = 'round';
  for (let i = 0; i < 5600; i++) {
    const x = rand() * 2320 - 300,
      y = rand() * 1840 - 400;
    if (!wet(city, { x, y })) continue;
    const w = 4 + rand() * 15;
    path(
      c,
      [
        [x, y],
        [x + w, y],
      ],
      rand() < 0.6 ? '#d1f6f684' : '#5abbce5c',
      1.4 + rand(),
    );
    if (rand() < 0.47)
      path(
        c,
        [
          [x - 3, y + 5],
          [x + w / 2, y + 5],
        ],
        '#fffefa9c',
        1.6,
      );
    if (rand() < 0.16) disc(c, x + 8, y + 8, 1.8, '#e7fbff');
  }
  c.restore();
}
function dock(c, city, y, side, rand) {
  const x = banks(city, y)[side];
  c.save();
  c.translate(x, y);
  c.scale(side === 0 ? 1 : -1, 1);
  for (let j = 0; j < 3; j++) {
    const w = 23 + rand() * 19,
      h = j * 18;
    rect(c, -3, h + 2, w, 8, 1, '#619ea981');
    rect(c, -4, h, w, 7, 1, '#cba87d');
    rect(c, -4, h, w - 1, 5, 1, '#efd3a1');
    for (let i = 0; i < w - 2; i += 4)
      path(
        c,
        [
          [i, h],
          [i, h + 5],
        ],
        '#dbb58b',
        0.9,
      );
    for (const v of [4, w - 6]) for (const k of [1, 5]) disc(c, v, h + k, 1.4, '#927b64');
  }
  c.restore();
}
function sailboat(c, x, y, a, k) {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.scale(k, k);
  c.lineCap = 'round';
  for (const s of [-1, 1]) {
    path(
      c,
      [
        [s * 5, 0],
        [s * 10, 17],
        [s * 14, 26],
      ],
      '#fffdf7b3',
      1.8,
    );
    path(
      c,
      [
        [s * 6, 16],
        [s * 8, 23],
      ],
      '#f2fcff93',
      1.6,
    );
  }
  c.beginPath();
  c.moveTo(1, -18);
  c.quadraticCurveTo(-11, -2, -5, 14);
  c.lineTo(5, 14);
  c.quadraticCurveTo(11, -2, 1, -18);
  c.closePath();
  c.shadowColor = '#35778794';
  c.shadowOffsetX = 2;
  c.shadowOffsetY = 3;
  c.fillStyle = '#47617a';
  c.fill();
  c.shadowColor = 'transparent';
  stroke(c, '#fff7e3', 2);
  rect(c, -4, 1, 8, 10, 2, '#f6a67b');
  poly(
    c,
    [
      [-1, -16],
      [-12, 6],
      [-1, 3],
    ],
    '#fffef3',
  );
  poly(
    c,
    [
      [1, -13],
      [1, 2],
      [10, 5],
    ],
    '#edf4ed',
  );
  c.restore();
}
function lighthouse(c, rand) {
  c.save();
  c.scale(0.92, 0.92);
  const isle = [
    [-41, 8],
    [-24, -10],
    [4, -15],
    [35, -6],
    [41, 13],
    [10, 19],
    [-31, 18],
  ];
  c.lineJoin = 'round';
  poly(c, isle, '#bddba2');
  stroke(c, '#b1eaf199', 25);
  stroke(c, '#fcffef', 13);
  stroke(c, '#ebd6ac', 10);
  stroke(c, '#efdcb6', 7);
  for (let i = 0; i < 10; i++) disc(c, -50 + rand() * 106, 21 + rand() * 5, 2 + rand() * 3, '#8ba8a0');
  tree(c, -24, 2, 9, rand);
  tree(c, 26, 0, 7, rand);
  tree(c, 32, 5, 5, rand);
  poly(
    c,
    [
      [-11, 4],
      [9, 4],
      [33, 8],
      [12, 12],
    ],
    '#87967e7a',
  );
  rect(c, -14, 0, 28, 9, 2, '#536478');
  poly(
    c,
    [
      [-11, 4],
      [-6, -35],
      [6, -35],
      [11, 4],
    ],
    '#fffbeb',
  );
  poly(
    c,
    [
      [-9, -9],
      [-8, -20],
      [8, -20],
      [9, -9],
    ],
    '#f56449',
  );
  poly(
    c,
    [
      [4, 4],
      [3, -35],
      [6, -35],
      [11, 4],
    ],
    '#b752413d',
  );
  rect(c, -2.5, -4, 5, 9, 1, '#495568');
  rect(c, -10, -37, 20, 5, 1, '#465469');
  rect(c, -7, -49, 14, 12, 1, '#526276');
  rect(c, -4, -46, 8, 7, 1, '#ffdc79');
  poly(
    c,
    [
      [-11, -48],
      [0, -58],
      [11, -48],
    ],
    '#ee5741',
  );
  disc(c, 0, -58, 1.7, '#4c6374');
  c.restore();
}
function label(c, x, y, text, size, color, angle = 0) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = '800 ' + size + 'px DM, sans-serif';
  c.letterSpacing = size * 0.19 + 'px';
  c.fillStyle = color;
  c.fillText(text.toUpperCase(), 0, 0);
  c.restore();
}
export function drawChart(c, city, portrait, scale) {
  const rand = seed(673);
  land(c, rand);
  for (const p of city.parks) park(c, p, rand);
  water(c, city, rand);
  const port = city.name === 'Port Azure';
  for (const [y, i] of port
    ? [
        [153, 0],
        [371, 1],
        [493, 0],
        [605, 1],
      ]
    : [
        [236, 0],
        [558, 1],
      ])
    dock(c, city, y, i, rand);
  for (const [x, y, a] of city.boats) if (wet(city, { x, y })) sailboat(c, x, y, a, rand() * 0.4 + 0.72);
  if (city.light) {
    c.save();
    c.translate(...city.light);
    if (portrait) c.rotate(-Math.PI / 2);
    lighthouse(c, rand);
    c.restore();
  }
  if (scale > 0.46) {
    const [x, y, text, a] = city.waterLabel;
    label(c, x, y, text, 15, '#438fa6', a);
    for (const [x, y, text] of city.labels)
      label(c, x, y, text, Math.min(17, Math.max(13, 11 / scale)), '#8e9788', portrait ? -Math.PI / 2 : 0);
  }
}

// A quiet diagram layer shares the exact banks used by the bridge simulation.
export function drawDiagram(c, city, portrait, scale) {
  const r = city.river;
  const extent = 20000;
  const banksAt = (side) =>
    [[-extent, ...banks(city, -extent)], ...r, [extent, ...banks(city, extent)]]
      .map((p) => [p[side], p[0]]);
  const water = [...banksAt(1), ...banksAt(2).reverse()];
  poly(c, water, '#bce3f5');
  c.save();
  c.clip();
  c.lineJoin = 'round';
  stroke(c, '#d3eef9', 14 / scale);
  for (const [x, y, a] of city.boats) {
    c.save();
    c.translate(x, y);
    c.rotate(a);
    const k = Math.min(1, 1 / scale);
    c.scale(k, k);
    poly(c, [[-9,6], [8,6], [5,10], [-5,10]], '#70b0cf');
    poly(c, [[-7,4], [0,-12], [0,4]], '#ffffff');
    poly(c, [[2,4], [2,-6], [8,4]], '#ffffff');
    c.restore();
  }
  c.restore();
  if (scale < 0.55) return;
  for (const [x, y, name] of city.labels)
    label(c, x, y, name, 11 / scale, '#a6b2b7', portrait ? -Math.PI / 2 : 0);
}
