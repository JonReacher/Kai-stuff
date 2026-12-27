// The title is a moving, hand-laid transit poster. Coordinates are independent
// of the simulated cities, so a saved network is never run behind the menu.
import { point, roundPath, measure, along, wrap } from './math.js';
import { trace, disk, symbol, railcar } from './ink.js';

const xy = (coords) => coords.map(([x, y]) => point(x, y));
function route(index, coords, trains) {
  const path = measure(roundPath(xy(coords), 48));
  return { index, path, trains };
}
const rails = [
  route(
    3,
    [
      [-500, 1250],
      [60, 690],
      [417, 690],
      [758, 1031],
      [758, 1440],
    ],
    [[997, 24]]
  ),
  route(
    1,
    [
      [153, -510],
      [153, 109],
      [333, 289],
      [333, 550],
      [119, 764],
      [119, 1389],
    ],
    [
      [844, 24],
      [1400, -26],
    ]
  ),
  route(
    2,
    [
      [602, -595],
      [602, 139],
      [743, 280],
      [743, 543],
      [605, 681],
      [605, 1260],
    ],
    [
      [963, 24],
      [1430, -25],
    ]
  ),
  route(
    0,
    [
      [59, 335],
      [269, 335],
      [404, 470],
      [719, 470],
      [1270, -81],
    ],
    [
      [146, -26],
      [460, 26],
    ]
  ),
];
// Primary transfer stops have an outer ring.
const stops = [
  [153, 62, 0],
  [236, 192, 1],
  [333, 399, 0, 1],
  [333, 539, 2],
  [193, 690, 0, 1],
  [119, 820, 1],
  [59, 335, 0],
  [460, 470, 1],
  [593, 470, 0],
  [743, 446, 2, 1],
  [836, 353, 0],
  [602, 108, 2],
  [743, 293, 0],
  [686, 600, 0],
  [605, 735, 3],
  [605, 878, 0, 1],
  [-23, 773, 1],
  [382, 690, 0],
  [518, 791, 1],
  [717, 990, 0],
];
const river = roundPath(
  xy([
    [-1060, 1145],
    [-345, 1145],
    [180, 620],
    [180, 548],
    [287, 441],
    [418, 441],
    [512, 347],
    [512, 238],
    [719, 31],
    [978, 31],
    [1380, -371],
  ]),
  92
);
const inlet = roundPath(
  xy([
    [1435, 496],
    [1004, 496],
    [841, 659],
    [841, 789],
    [735, 895],
    [735, 1600],
  ]),
  65
);
const parks = [
  roundPath(
    xy([
      [-68, -51],
      [43, -51],
      [43, 127],
      [129, 213],
      [67, 275],
      [-68, 139],
    ]),
    35,
    true
  ),
  roundPath(
    xy([
      [725, 132],
      [892, 132],
      [1014, 254],
      [846, 422],
      [667, 243],
      [667, 190],
    ]),
    50,
    true
  ),
  roundPath(
    xy([
      [309, 761],
      [391, 761],
      [451, 821],
      [451, 918],
      [313, 1056],
      [200, 943],
      [200, 870],
    ]),
    39,
    true
  ),
];

export function poster(ctx, w, h, colors, seconds, portrait) {
  if (portrait) return phonePoster(ctx, w, h, colors, seconds);
  const scale = Math.max((w * 0.59) / 900, Math.min(h / 903, (w * 0.653) / 900));
  ctx.save();
  ctx.translate(w * 0.695 - 434 * scale, h / 2 - 447 * scale);
  ctx.scale(scale, scale);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const zone of parks) {
    trace(ctx, zone, true);
    ctx.fillStyle = colors.park;
    ctx.fill();
  }
  ctx.strokeStyle = colors.water;
  trace(ctx, river);
  ctx.lineWidth = 79;
  ctx.stroke();
  trace(ctx, inlet);
  ctx.lineWidth = 106;
  ctx.stroke();
  for (const line of rails) {
    trace(ctx, line.path.points);
    ctx.lineWidth = 15;
    ctx.strokeStyle = colors.lines[line.index];
    ctx.stroke();
  }
  for (const line of rails) {
    for (const [start, speed] of line.trains) {
      const distance = wrap(start + seconds * speed, line.path.length);
      const p = along(line.path, distance);
      railcar(
        ctx,
        p,
        p.angle + (speed < 0 ? Math.PI : 0),
        64,
        27,
        colors.lines[line.index],
        colors,
        [],
        true,
        true
      );
    }
  }
  for (const [x, y, k, hub] of stops) {
    ctx.save();
    ctx.translate(x, y);

    if (hub) {
      disk(ctx, 0, 0, 32, colors.fill, colors.ink, 5);
      symbol(ctx, k, 0, 0, 16.5, colors.fill, colors.ink, 5);
    } else symbol(ctx, k, 0, 0, 18.8, colors.fill, colors.ink, 5.5);
    ctx.restore();
  }
  ctx.restore();
}

// A separate composition keeps every endpoint away from the title on tall screens.
const portraitRails = [
  route(
    3,
    [
      [-550, 473],
      [-228, 151],
      [8, 151],
      [97, 240],
      [249, 240],
      [310, 301],
    ],
    [[798, 14]]
  ),
  route(
    1,
    [
      [231, -200],
      [231, 30],
      [136, 125],
      [136, 313],
    ],
    [[231, -16]]
  ),
  route(
    2,
    [
      [352, -200],
      [352, 188],
      [418, 254],
      [800, 254],
    ],
    [[298, 14]]
  ),
  route(
    0,
    [
      [-350, 77],
      [89, 77],
      [194, 182],
      [290, 182],
      [658, -186],
    ],
    [
      [582, 13],
      [380, -13],
    ]
  ),
];
const portraitStops = [
  [231, 28, 2],
  [184, 77, 0],
  [136, 124, 0, 1],
  [136, 240, 0, 1],
  [136, 313, 2],
  [39, 77, 1],
  [221, 182, 1],
  [290, 182, 0],
  [352, 120, 0, 1],
  [352, 26, 1],
  [375, 211, 2],
  [50, 193, 0],
  [235, 240, 2],
  [310, 301, 0],
];
const portraitRiver = roundPath(
  xy([
    [-800, 15],
    [62, 15],
    [173, 126],
    [269, 126],
    [305, 162],
    [305, 202],
    [419, 316],
    [1100, 316],
  ]),
  44
);
const garden = roundPath(
  xy([
    [275, -18],
    [317, -18],
    [317, 49],
    [257, 109],
    [201, 109],
  ]),
  13,
  true
);
function phonePoster(ctx, w, h, colors, seconds) {
  const scale = Math.min(w / 382, (h * 0.417) / 330);
  ctx.save();
  ctx.translate(w * 0.5 - 195 * scale, h * 0.184 - 144 * scale);
  ctx.scale(scale, scale);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  trace(ctx, garden, true);
  ctx.fillStyle = colors.park;
  ctx.fill();
  trace(ctx, portraitRiver);
  ctx.lineWidth = 40;
  ctx.strokeStyle = colors.water;
  ctx.stroke();
  for (const line of portraitRails) {
    trace(ctx, line.path.points);
    ctx.lineWidth = 8.4;
    ctx.strokeStyle = colors.lines[line.index];
    ctx.stroke();
  }
  for (const line of portraitRails) {
    for (const [start, speed] of line.trains) {
      const p = along(line.path, wrap(start + seconds * speed, line.path.length));
      railcar(
        ctx,
        p,
        p.angle + (speed < 0 ? Math.PI : 0),
        34,
        15,
        colors.lines[line.index],
        colors,
        [],
        true,
        true
      );
    }
  }
  for (const [x, y, k, hub] of portraitStops) {
    if (hub) disk(ctx, x, y, 16.5, colors.fill, colors.ink, 3);
    symbol(ctx, k, x, y, hub ? 8.5 : 10, colors.fill, colors.ink, 3);
  }
  ctx.restore();
}
