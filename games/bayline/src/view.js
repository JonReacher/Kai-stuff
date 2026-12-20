import { colors, types, distance } from './cities.js';
import { symbols } from './icons.js';
import { createRenderer, flatCars } from './rolling-stock.js';
import { GRACE, LIMIT } from './game.js';
import { drawDiagram, drawChart, disc, rect, stroke } from './chart.js';

const ink = '#172e42',
  paper = '#fffdf7',
  tau = 2 * Math.PI;
const glyphs = types.map((name) => new Path2D(symbols[name]));
function glyph(c, type, x, y, r, color, border = false) {
  c.save();
  c.translate(x - r / 2, y - r / 2);
  c.scale(r / 24, r / 24);
  c.fillStyle = color;
  if (border) {
    c.strokeStyle = paper;
    c.lineWidth = 4;
    c.lineJoin = 'round';
    c.stroke(glyphs[type]);
  }
  c.fill(glyphs[type], 'evenodd');
  c.restore();
}
export const letter = (i) => String.fromCharCode(65 + i);
function line(c, points, color, width) {
  c.beginPath();
  for (const p of points) c.lineTo(p.x, p.y);
  stroke(c, color, width);
}
function arc(c, x, y, r, start, end, color, width) {
  c.beginPath();
  c.arc(x, y, r, start, end);
  stroke(c, color, width);
}
function distTo(p, a, b) {
  const dx = b.x - a.x,
    dy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}

export class View {
  constructor() {
    this.chart = document.querySelector('#chart').getContext('2d', { alpha: false });
    this.rail = document.querySelector('#rail').getContext('2d');
    this.c = document.querySelector('#front').getContext('2d');
    this.carCanvas = document.querySelector('#cars');
    this.scaleLabel = document.querySelector('#scale');
    this.detailed = false;
    this.zoom = 1;
    this.panX = this.panY = 0;
    this.focus = null;
    this.hover = null;
    this.selected = null;
    this.preview = null;
    this.dirty = true;
    this.terrain = true;
  }
  setGame(game) {
    this.game = game;
    this.follow = true;
    this.zoom = 1;
    this.panX = this.panY = 0;
    this.resize();
  }
  resize() {
    const { clientWidth: w, clientHeight: h } = this.c.canvas.parentNode;
    this.w = w;
    this.h = h;
    this.dpr = Math.min(2.5, devicePixelRatio, Math.sqrt(6200000 / (w * h)));
    this.portrait = h > w * 1.11;
    this.compact = w <= 740 || h < 540;
    for (const c of [this.chart, this.rail, this.c]) {
      c.canvas.width = Math.round(w * this.dpr);
      c.canvas.height = Math.round(h * this.dpr);
      c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }
    this.gl?.resize(w, h, Math.min(this.dpr, 2));
    const phone = w <= 600 && h > 540;
    const top = phone ? 126 : this.compact ? 70 : 104;
    const bottom = phone ? 146 : this.compact ? 84 : 125;
    this.space = { w: Math.max(80, w - (this.compact ? 92 : 164)), h: Math.max(76, h - top - bottom - 70) };
    this.fit = Math.min(
      this.space.w / (this.portrait ? 680 : 1170),
      this.space.h / (this.portrait ? 1170 : 680),
    );
    this.cx = w / 2;
    this.cy = (h + top - bottom) / 2;
    this.transition = null;
    if (this.follow) this.frameNetwork(false);
    else this.fitCity();
  }
  frameNetwork(animate = true) {
    // Fit the live stations as the city grows, until the player moves the camera.
    const xs = this.game.stations.map(n => n.x - 701);
    const ys = this.game.stations.map(n => n.y - 442);
    const mid = a => (Math.max(...a) + Math.min(...a)) / 2;
    const span = a => Math.max(...a) - Math.min(...a);
    const [u, v] = this.portrait ? [ys.map(y => -y), xs] : [xs, ys];
    const scale = Math.min(this.fit * 2.12, this.space.w / (span(u) + 56), this.space.h / (span(v) + 56));
    const target = { zoom: scale / this.fit, panX: -mid(u) * scale, panY: -mid(v) * scale };
    if (animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.transition = { start: performance.now(), from: { zoom: this.zoom, panX: this.panX, panY: this.panY }, target };
    } else {
      Object.assign(this, target);
      this.camera();
    }
  }
  animateCamera(now) {
    if (!this.transition) return false;
    const { start, from, target } = this.transition;
    const t = Math.min(1, Math.max(0, (now - start) / 650));
    for (const key of ['zoom', 'panX', 'panY'])
      this[key] = from[key] + (target[key] - from[key]) * t * t * (3 - 2 * t);
    if (t === 1) this.transition = null;
    this.camera();
    return true;
  }
  fitCity() {
    this.follow = false;
    this.transition = null;
    this.zoom = 1;
    this.panX = this.panY = 0;
    this.camera();
  }
  camera() {
    this.s = this.fit * this.zoom;
    this.k = Math.min(Math.max(this.s, this.compact ? 0.60 : 0.76), 1.48);
    this.width = 10 * this.k;
    const dx = (this.portrait ? 340 : 585) * this.s,
      dy = (this.portrait ? 585 : 340) * this.s;
    this.panX = Math.min(dx, Math.max(-dx, this.panX));
    this.panY = Math.min(dy, Math.max(-dy, this.panY));
    this.scaleLabel.textContent = Math.round(this.zoom * 100) + '%';
    this.dirty = this.terrain = true;
  }
  changeZoom(z, p = { x: this.cx, y: this.cy }) {
    this.follow = false;
    this.transition = null;
    const next = Math.max(0.55, Math.min(5, z));
    this.panX = p.x - this.cx - ((p.x - this.cx - this.panX) * next) / this.zoom;
    this.panY = p.y - this.cy - ((p.y - this.cy - this.panY) * next) / this.zoom;
    this.zoom = next;
    this.camera();
  }
  pos(p) {
    const x = (p.x - 701) * this.s,
      y = (p.y - 442) * this.s;
    return {
      x: this.cx + this.panX + (this.portrait ? -y : x),
      y: this.cy + this.panY + (this.portrait ? x : y),
    };
  }
  node(id) {
    return this.pos(this.game.s.nodes[id]);
  }
  hit(p, exclude) {
    let min = Math.max(28, 32 * this.k),
      id = null;
    for (const n of this.game.stations) {
      if (n.id === exclude) continue;
      const d = distance(p, this.pos(n));
      if (d < min) {
        id = n.id;
        min = d;
      }
    }
    return id;
  }
  trackHit(p) {
    let min = Math.max(14, this.width * 1.35),
      result = null;
    for (const b of this.badges || []) if (distance(b, p) < Math.max(17, this.k * 18)) return b;
    this.paths?.forEach((tracks, l) =>
      tracks.forEach((pts, i) => {
        for (let j = 1; j < pts.length; j++) {
          const d = distTo(p, pts[j - 1], pts[j]);
          if (d < min) {
            result = { l, i };
            min = d;
          }
        }
      }),
    );
    return result;
  }
  background() {
    this.carCanvas.hidden = !this.detailed;
    if (this.detailed && this.gl === undefined) {
      this.gl = createRenderer(this.carCanvas) || null;
      this.gl?.resize(this.w, this.h, Math.min(this.dpr, 2));
    }
    const c = this.chart;
    c.save();
    c.fillStyle = this.detailed ? '#f4f0df' : '#f8f8f4';
    c.fillRect(0, 0, this.w, this.h);
    if (!this.detailed) {
      const pitch = 36 * Math.max(0.7, Math.min(1.3, this.s));
      c.fillStyle = '#dfe4e2';
      for (let x = (this.cx + this.panX) % pitch; x < this.w; x += pitch)
        for (let y = (this.cy + this.panY) % pitch; y < this.h; y += pitch)
          c.fillRect(x, y, 1.5, 1.5);
    }
    c.translate(this.cx + this.panX, this.cy + this.panY);
    if (this.portrait) c.rotate(Math.PI / 2);
    c.scale(this.s, this.s);
    c.translate(-701, -442);
    (this.detailed ? drawChart : drawDiagram)(c, this.game.city, this.portrait, this.s);
    c.restore();
    this.terrain = false;
  }
  // Separate services sharing a crossing while keeping a single bridge deck.
  lanePoint(p, seg, l) {
    const lane = this.lanes[l].get(seg);
    const q = this.pos(p);
    return { x: q.x + lane.x, y: q.y + lane.y };
  }
  layoutLanes() {
    const services = new Map();
    const target = (seg) => [seg.points[0].id, seg.points.at(-1).id].sort().join('/');
    this.game.tracks.forEach((tracks, l) =>
      tracks.forEach((seg) => {
        const id = target(seg);
        if (!services.has(id)) services.set(id, []);
        services.get(id).push(l);
      }),
    );
    this.lanes = this.game.tracks.map((tracks, l) => {
      const lanes = new Map();
      for (const seg of tracks) {
        const shared = services.get(target(seg));
        const a = this.node(seg.points[0].id),
          b = this.node(seg.points.at(-1).id);
        const offset =
          ((shared.indexOf(l) - (shared.length - 1) / 2) *
            this.width *
            1.15 *
            Math.sign(seg.points[0].id - seg.points.at(-1).id)) /
          distance(a, b);
        lanes.set(seg, {
          x: (a.y - b.y) * offset,
          y: (b.x - a.x) * offset,
          shared: shared.length,
          first: shared[0] === l,
        });
      }
      return lanes;
    });
    this.paths = this.game.tracks.map((tracks, l) =>
      tracks.map((seg) => seg.points.map((p) => this.lanePoint(p, seg, l))),
    );
  }
  rails() {
    const c = this.rail,
      k = this.k,
      w = this.width;
    c.clearRect(0, 0, this.w, this.h);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    this.badges = [];
    this.layoutLanes();
    const lines = this.game.tracks.map((segs, l) => {
      const points = this.paths[l].flat();
      for (const seg of segs) {
        const lane = this.lanes[l].get(seg);
        if (!lane.first) continue;
        const deck = w + (lane.shared - 1) * w * 1.15;
        for (const [a, b] of seg.spans) {
          const pts = [];
          for (let d = a - 7; d <= b + 9; d += 3) pts.push(this.pos(seg.at(d)));
          c.lineCap = 'butt';
          if (!this.detailed) {
            line(c, pts, '#ffffff', deck + 9 * k);
            c.lineCap = 'round';
            continue;
          }
          line(
            c,
            pts.map((p) => ({ x: p.x + 1 * k, y: p.y + 5 * k })),
            '#31617d63',
            deck + 17 * k,
          );
          line(c, pts, '#617d87', deck + 16 * k);
          line(c, pts, '#f7f6e7', deck + 12 * k);
          c.setLineDash([3 * k, 9 * k]);
          line(c, pts, '#93a8ac', deck + 12 * k);
          c.setLineDash([]);
          c.lineCap = 'round';
        }
      }
      return { points, l };
    });
    for (const { points, l } of lines) {
      if (!points.length) continue;
      c.globalAlpha = this.selected === null || l === this.selected ? 1 : 0.51;
      c.shadowColor = this.detailed ? '#61432c29' : 'transparent';
      c.shadowOffsetY = 2 * this.dpr * k;
      line(c, points, paper, w + 5 * k);
      c.shadowColor = 'transparent';
      line(c, points, colors[l], w);
      line(
        c,
        points.map((p) => ({ x: p.x, y: p.y + 0.9 * k })),
        '#ffffff14',
        w - 2 * k,
      );
      c.globalAlpha = 1;
      const stops = this.game.lines[l].stops;
      if (stops[0] === stops.at(-1)) continue;
      for (const sign of [1, -1]) {
        const p = sign === 1 ? points[0] : points.at(-1);
        let q = sign === 1 ? points[1] : points.at(-2);
        const d = distance(p, q) || 1;
        const len = 42 * k;
        const x = p.x + ((p.x - q.x) / d) * len,
          y = p.y + ((p.y - q.y) / d) * len;
        // Keep the colored terminal marker clear of the screen edge.
        if (x < 15 || x > this.w - 15 || y < 15 || y > this.h - 15) continue;
        if (this.game.stations.some((n) => distance(this.pos(n), { x, y }) < 38 * k)) continue;
        this.badges.push({ x, y, l, end: sign });
        line(c, [p, { x, y }], colors[l], 5 * k);
        disc(c, x, y, 12 * k, paper);
        disc(c, x, y, 10 * k, colors[l]);
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = l === 2 ? ink : 'white';
        c.font = '900 ' + 12 * k + 'px DM,sans-serif';
        c.fillText(letter(l), x, y + k * 0.6);
      }
    }
    this.dirty = false;
  }
  vehicles() {
    const cars = [];
    this.game.lines.forEach(({ trains, cars: trailers }, l) => {
      for (const v of trains) {
        const path = this.game.tracks[l],
          seg = path[v.edge];
        // Follow the rails through bends, keeping couplers a fixed distance apart.
        for (let j = 0; j <= trailers; j++) {
          // Brake a little before the platform, then leave from the same spot.
          const stop = Math.min((43 * this.k) / this.s, seg.length * 0.27);
          let i = v.edge,
            t = v.t * seg.length;
          if (v.wait > 0 && v.docked) {
            i = path.indexOf(this.game.edge(...v.docked.ids));
            if (i < 0) i = v.edge;
            else {
              const gap = Math.min((43 * this.k) / this.s, path[i].length * 0.27);
              const d = gap * (1 - Math.max(0, 1 - v.wait / 0.56) ** 2);
              t = v.docked.dir > 0 ? path[i].length - d : d;
            }
          } else {
            const d = v.dir > 0 ? seg.length - t : t;
            if (d < stop * 2) t -= v.dir * stop * (1 - d / (2 * stop)) ** 2;
          }
          t -= (v.dir * j * 44 * this.k) / this.s;
          if (t < 0 && i > 0) {
            i--;
            t += path[i].length;
          }
          if (t > path[i].length && i < path.length - 1) {
            t -= path[i].length;
            i++;
          }
          if (t < 0 || t > path[i].length) continue;
          const p = this.lanePoint(path[i].at(t), path[i], l),
            q = this.lanePoint(path[i].at(t + v.dir), path[i], l);
          cars.push({
            ...p,
            angle: Math.atan2(q.y - p.y, q.x - p.x),
            k: this.k,
            line: l,
            length: j === 0 ? 52 : 36,
            riders: j === 0 ? v.load.slice(0, 6) : v.load.slice(2 + j * 4, 6 + j * 4),
          });
        }
      }
    });
    if (!this.detailed) {
      const c = this.c;
      for (const { x, y, angle, k, line, length, riders } of cars) {
        c.save();
        c.translate(x, y);
        c.rotate(angle);
        c.scale(k, k);
        const w = length - 7;
        rect(c, -w / 2 - 1.5, -14, w + 3, 28, 6, '#fff');
        rect(c, -w / 2, -12.5, w, 25, 4.5, colors[line]);
        const cols = length === 52 ? 3 : 2;
        for (let i = 0; i < cols * 2; i++) {
          const u = (i % cols - (cols - 1) / 2) * 11;
          const v = i < cols ? -5.4 : 5.4;
          if (i < riders.length) {
            c.save();
            c.translate(u, v);
            c.rotate(-angle);
            glyph(c, riders[i], 0, 0, 9.6, line === 2 ? ink : '#fff');
            c.restore();
          } else disc(c, u, v, 1.65, '#ffffff80');
        }
        c.restore();
      }
    } else if (this.gl) this.gl.draw(cars);
    else flatCars(this.c, cars);
  }
  queue(n, p, r) {
    if (!n.queue.length) return;
    const c = this.c,
      k = this.k,
      step = 16 * k;
    const count = Math.min(8, n.queue.length);
    const cols = Math.min(4, count),
      rows = Math.ceil(count / 4);
    // Score positions so tickets stay clear of the tracks and nearby stations.
    let score = Infinity,
      ox,
      oy;
    for (const [a, b] of [
      [1, -1],
      [-1, -1],
      [1, 1],
      [-1, 1],
      [0, -1],
      [0, 1],
      [1, 0],
      [-1, 0],
    ]) {
      const offset = a * b === 0 ? r + 13 * k : r * 0.77 + 12 * k;
      const x = p.x + a * (offset + (step * (cols - 1)) / 2),
        y = p.y + b * (offset + (step * (rows - 1)) / 2);
      let s = 0;
      for (const v of [0, cols - 1]) {
        const q = { x: x + step * (v - (cols - 1) / 2), y };
        if (q.x < 10 || q.x > this.w - 10 || q.y < 10 || q.y > this.h - 10) s += 100;
        if (this.trackHit(q)) s += 12;
        if (this.hit(q, n.id) !== null) s += 20;
      }
      if (s < score) {
        ox = x;
        oy = y;
        score = s;
      }
      if (s === 0) break;
    }
    const danger = n.queue.length > LIMIT;
    for (let i = 0; i < count; i++) {
      const x = ox + step * ((i % 4) - (cols - 1) / 2),
        y = oy + step * (Math.floor(i / 4) - (rows - 1) / 2);
      if (danger && i === count - 1) {
        rect(c, x - 8 * k, y - 8 * k, 20 * k, 16 * k, 5 * k, '#d93932');
        c.font = '800 ' + 11 * k + 'px DM';
        c.fillStyle = 'white';
        c.fillText('+' + (n.queue.length - 7), x + 2 * k, y);
      } else glyph(c, n.queue[i], x, y, 14 * k, danger ? '#d43f39' : ink, true);
    }
  }
  station(n) {
    const c = this.c,
      k = this.k,
      p = this.pos(n),
      { x, y } = p;
    const lines = this.game.atStation[n.id],
      interchange = lines.length > 1;
    const r = (interchange ? 22 : 17) * k;
    if (!lines.length && this.game.s.time > 0) {
      const a = (this.game.s.time % 2) / 2;
      arc(c, x, y, r + (4 + a * 14) * k, 0, tau, 'rgba(19,125,107,' + (1 - a) + ')', 3 * k);
    }
    if (n.risk > 0) {
      arc(c, x, y, r + 7 * k, 0, tau, '#fffaf3', 7 * k);
      arc(c, x, y, r + 7 * k, -Math.PI / 2, -Math.PI / 2 + (tau * n.risk) / GRACE, '#f04c40', 6 * k);
    }
    if (n.id === this.focus || n.id === this.hover)
      arc(c, x, y, r + 5 * k, 0, tau, colors[this.selected] || '#1d495c', 3 * k);
    c.save();
    c.translate(x, y);
    c.scale(r / 10, r / 10);
    c.translate(-12, -12);
    c.lineJoin = 'round';
    const shape = glyphs[n.type];
    c.fillStyle = '#ffffff';
    c.fill(shape);
    c.strokeStyle = ink;
    c.lineWidth = 2.5;
    c.stroke(shape);
    if (interchange) {
      c.translate(12, 12);
      c.scale(0.68, 0.68);
      c.translate(-12, -12);
      c.lineWidth = 1.7;
      c.stroke(shape);
    }
    c.restore();
    this.queue(n, p, r);
  }
  draw() {
    if (this.terrain) this.background();
    if (this.dirty) this.rails();
    const c = this.c;
    c.clearRect(0, 0, this.w, this.h);
    c.lineCap = 'round';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    this.vehicles();
    if (this.preview) {
      const { from, to, p, l, via = [] } = this.preview;
      c.setLineDash([9 * this.k, 7 * this.k]);
      for (const id of from) {
        let prev = id;
        for (const next of via) {
          line(
            c,
            this.game.edge(prev, next).points.map((q) => this.pos(q)),
            colors[l],
            this.width * 0.75,
          );
          prev = next;
        }
        if (to !== prev) {
          const pts =
            to === null ? [this.node(prev), p] : this.game.edge(prev, to).points.map((q) => this.pos(q));
          line(c, pts, colors[l], this.width * 0.75);
        }
      }
      c.setLineDash([]);
    }
    for (const n of this.game.stations) this.station(n);
  }
}
