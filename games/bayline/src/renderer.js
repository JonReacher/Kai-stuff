import { point, dist, roundPath, measure, along, nearestOnPath, clamp, TAU, lerp } from './math.js';
import {
  trace,
  paintCity,
  disk,
  box,
  symbol,
  railcar,
  lineColor,
  label,
  theme,
  mixColor,
  labelInk,
} from './ink.js';
import { corners, progress, pair } from './tracks.js';
import { trainLeg } from './routing.js';
import { GRACE, HZ } from './growth.js';
import { cityById } from './cities.js';
import { Camera } from './camera.js';

export function paintMiniatures(root, prefs) {
  const colors = theme(prefs.dark);
  for (const canvas of root.querySelectorAll('canvas[data-city]')) {
    const ctx = canvas.getContext('2d'),
      city = cityById(canvas.dataset.city);
    const size = canvas.width,
      small = size < 400,
      scale = size / (small ? 895 : 938);
    ctx.save();
    ctx.translate(size / 2, size / 2);
    ctx.scale(scale, scale);
    ctx.translate(-584, -400);
    paintCity(ctx, city, colors);
    const [a, b, c] = city.sites;
    const points = [...corners(a, b, 1), ...corners(b, c, 0).slice(1)];
    trace(ctx, roundPath(points, 45));
    ctx.lineWidth = small ? 30 : 17;
    ctx.strokeStyle = prefs.dark ? mixColor(city.color, '#ffffff', 0.26) : city.color;
    ctx.stroke();
    for (let i = 0; i < 3; i++) {
      const p = city.sites[i];
      symbol(ctx, i, p.x, p.y, small ? 39 : 25, colors.fill, colors.ink, small ? 14 : 8);
    }
    ctx.restore();
  }
}

// Offset shared track along its local normal. Both directions of a service
// use the same lane through the same curves.
function lane(path, cam, offset) {
  const screen = path.points.map((p) => cam.screen(p));
  if (!offset) return measure(screen);
  return measure(
    screen.map((p, i, all) => {
      const a = all[Math.max(0, i - 1)],
        b = all[Math.min(i + 1, all.length - 1)],
        length = dist(a, b) || 1;
      return point(p.x - (offset * (b.y - a.y)) / length, p.y + (offset * (b.x - a.x)) / length);
    })
  );
}

function directed(path, forward, at) {
  const p = along(path, forward ? at : path.length - at);
  if (!forward) p.angle += Math.PI;
  return p;
}

function pathId(slot, a, b) {
  return slot + ':' + pair(a, b);
}

// Queue labels and terminus markers only need a yes/no collision check.
// Bin the individual track segments as they are projected. This avoids
// scanning every bend in the network for each label on every zoom frame.
class RailGrid {
  constructor(radius) {
    this.size = radius * 5;
    this.margin = radius * 1.7;
    this.cells = new Map();
  }
  add(points) {
    const size = this.size,
      pad = this.margin;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i];
      const dx = b.x - a.x,
        dy = b.y - a.y;
      const seg = { x: a.x, y: a.y, dx, dy, inverse: 1 / (dx * dx + dy * dy || 1) };
      // Split long diagonals into small bounding boxes for indexing only.
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / size));
      for (let j = 0; j < n; j++) {
        const x = a.x + (dx * (j + 0.5)) / n,
          y = a.y + (dy * (j + 0.5)) / n;
        const w = pad + Math.abs(dx) / (2 * n),
          h = pad + Math.abs(dy) / (2 * n);
        const left = Math.floor((x - w) / size),
          right = Math.floor((x + w) / size);
        const top = Math.floor((y - h) / size),
          bottom = Math.floor((y + h) / size);
        for (let row = top; row <= bottom; row++)
          for (let col = left; col <= right; col++) {
            const key = row * 65536 + col;
            let cell = this.cells.get(key);
            if (!cell) this.cells.set(key, (cell = []));
            if (cell[cell.length - 1] !== seg) cell.push(seg);
          }
      }
    }
  }
  near(p, radius) {
    const key = Math.floor(p.y / this.size) * 65536 + Math.floor(p.x / this.size);
    const cell = this.cells.get(key);
    if (!cell) return false;
    for (const s of cell) {
      const dx = p.x - s.x,
        dy = p.y - s.y;
      const t = clamp((dx * s.dx + dy * s.dy) * s.inverse, 0, 1);
      const x = dx - t * s.dx,
        y = dy - t * s.dy;
      if (x * x + y * y < radius * radius) return true;
    }
    return false;
  }
}

export class Chart {
  constructor(game, prefs) {
    this.g = game;
    this.prefs = prefs;
    this.cam = new Camera();
    this.dpr = 1;
    this.cache = document.createElement('canvas');
    this.signature = '';
    this.points = new Map();
    this.paths = new Map();
    this.badges = [];
    this.trainHits = [];
    this.effects = [];
    this.offscreen = [];
    this.now = 0;
  }
  resize(w, h, dpr, top, bottom, immediate = true) {
    this.dpr = dpr;
    if (this.cache.width !== Math.round(w * dpr) || this.cache.height !== Math.round(h * dpr)) {
      this.cache.width = Math.round(w * dpr);
      this.cache.height = Math.round(h * dpr);
    }
    this.cam.resize(w, h, this.g.s.stations, top, bottom, immediate);
    this.signature = '';
  }
  get colors() {
    return theme(this.prefs.dark);
  }
  get mobile() {
    return Math.min(this.cam.w, this.cam.h) < 610;
  }
  get reduced() {
    return !this.prefs.motion;
  }
  color(slot) {
    return lineColor(slot, this.colors, this.g.city);
  }
  get radius() {
    const k = this.cam.scale;
    return this.mobile ? clamp(8 + 7.2 * k, 8, 15.8) : clamp(8 + 6 * k, 9, 19);
  }
  get railWidth() {
    return clamp(this.radius * 0.54, 4.1, 10.5);
  }
  get edge() {
    return Math.max(2.35, this.radius * 0.232);
  }
  get playerRadius() {
    return this.radius * 0.285;
  }
  ring(st, type = 'station', dest = 0, n = 1) {
    if (!this.reduced) this.effects.push({ id: st.id, type, dest, n, start: this.now });
  }
  hit(p, touch = false, allowTrain = true) {
    const r = this.radius;
    let best,
      score = Infinity;
    const attempt = (kind, value, distance, max, terminal) => {
      if (distance <= max && distance < score) {
        best = { kind, value, terminal };
        score = distance;
      }
    };
    for (const edge of this.offscreen) if (dist(p, edge.p) < 24) return { kind: 'offscreen', value: edge.id };
    for (const [id, pos] of this.points) attempt('station', id, dist(p, pos), r + (touch ? 15 : 8));
    if (score <= r + 2) return best;
    for (const badge of this.badges)
      attempt('badge', badge.slot, dist(p, badge), badge.r + (touch ? 8 : 4), badge.terminal);
    if (allowTrain)
      for (const train of this.trainHits) {
        const dx = p.x - train.p.x,
          dy = p.y - train.p.y,
          a = train.p.angle;
        const u = Math.abs(dx * Math.cos(a) + dy * Math.sin(a));
        const v = Math.abs(dy * Math.cos(a) - dx * Math.sin(a));
        const d = Math.hypot(Math.max(0, u - train.length * 0.48), Math.max(0, v - train.length * 0.22));
        attempt('train', train, d, touch ? 10 : 5);
      }
    if (best) return best;
    for (const seg of this.paths.values()) {
      const snap = nearestOnPath(p, seg);
      attempt('track', seg, snap.distance, this.railWidth * 0.5 + (touch ? 13 : 7));
    }
    return best;
  }
  nearest(p, touch, skip = -1) {
    let id = null,
      best = this.radius + (touch ? 17 : 10);
    for (const [key, q] of this.points) {
      const d = dist(p, q);
      if (key !== skip && d < best) {
        id = key;
        best = d;
      }
    }
    return id;
  }
  prepare() {
    const cam = this.cam;
    const sig = [this.g.revision, cam.version, this.prefs.dark, this.prefs.labels].join('/');
    if (this.signature === sig) return;
    this.signature = sig;
    this.points.clear();
    this.paths.clear();
    this.badges = [];
    const ctx = this.cache.getContext('2d', { alpha: false }),
      c = this.colors;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = c.paper;
    ctx.fillRect(0, 0, cam.w, cam.h);
    ctx.save();
    cam.apply(ctx);
    paintCity(ctx, this.g.city, c);
    ctx.restore();
    for (const s of this.g.s.stations) this.points.set(s.id, cam.screen(s));
    const rail = this.railWidth;
    this.railGrid = new RailGrid(this.radius);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    for (const l of this.g.map.lines.values()) {
      for (const seg of l.segments) {
        const { path, start, end } = seg;
        const spread =
          path.slots.length > 1 ? Math.min(rail * 1.26, (this.radius * 1.7) / (path.slots.length - 1)) : 0;
        const offset = spread * (path.slots.indexOf(l.slot) - (path.slots.length - 1) / 2);
        const shape = lane(path, cam, offset);
        this.railGrid.add(shape.points);
        const projected = { ...shape, slot: l.slot, start, end, a: path.a, water: path.water };
        this.paths.set(pathId(l.slot, start, end), projected);
      }
    }
    for (const l of this.g.map.lines.values()) {
      const segments = l.segments.map((s) => this.paths.get(pathId(l.slot, s.start, s.end)));
      this.paintLine(ctx, segments, l.slot, !this.g.fleet(l.slot).length);
    }
    if (this.prefs.labels) this.makeBadges(ctx);
    this.labels = new Map();
    for (const [id, p] of this.points) this.labels.set(id, this.queueSide(id, p));
  }

  paintLine(ctx, segments, slot, empty = false) {
    const rail = this.railWidth,
      c = this.colors;
    ctx.save();
    if (empty) ctx.setLineDash([rail * 1.45, rail * 0.94]);
    for (const seg of segments) {
      trace(ctx, seg.points);
      ctx.strokeStyle = c.paper;
      ctx.lineWidth = rail + 2.6;
      ctx.stroke();
      ctx.strokeStyle = this.color(slot);
      ctx.lineWidth = rail;
      ctx.stroke();
    }
    ctx.setLineDash([]);
    // Shallow spans have paired bridge piers. Longer spans use tunnel
    // portals, with a broken centre stripe indicating underground track.
    for (const seg of segments)
      for (const [a, b] of seg.water || []) {
        const tunnel = ((b - a) * seg.length) / this.cam.scale > 76;
        if (tunnel) {
          const section = [along(seg, seg.length * a)];
          for (let i = 1; i < seg.marks.length - 1; i++) {
            if (seg.marks[i] > a * seg.length && seg.marks[i] < b * seg.length) section.push(seg.points[i]);
          }
          section.push(along(seg, seg.length * b));
          ctx.save();
          trace(ctx, section);
          ctx.strokeStyle = c.paper;
          ctx.lineWidth = rail * 0.32;
          ctx.setLineDash([rail * 0.8, rail * 0.8]);
          ctx.stroke();
          ctx.restore();
        }
        for (const fraction of [a, b]) {
          const p = along(seg, seg.length * fraction);
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle);
          if (tunnel) {
            if (fraction === b) ctx.rotate(Math.PI);
            ctx.lineWidth = rail * 0.33;
            ctx.strokeStyle = c.ink;
            ctx.beginPath();
            ctx.arc(0, 0, rail * 0.83, Math.PI / 2, Math.PI * 1.5);
            ctx.stroke();
          } else {
            ctx.fillStyle = c.ink;
            box(ctx, -rail * 0.18, -rail * 0.98, rail * 0.36, rail * 1.96, 1.4);
            ctx.fill();
            ctx.fillStyle = this.color(slot);
            ctx.fillRect(-rail * 0.24, -rail * 0.5, rail * 0.48, rail);
          }
          ctx.restore();
        }
      }
    ctx.restore();
  }

  makeBadges(ctx) {
    const r = this.radius,
      c = this.colors;
    for (const l of this.g.map.lines.values()) {
      for (const end of l.loop ? [0] : [0, l.stops.length - 1]) {
        const origin = this.points.get(l.stops[end]);
        const seg = l.segments[end ? end - 1 : 0];
        const shape = this.paths.get(pathId(l.slot, seg.start, seg.end));
        const near = directed(shape, l.stops[end] === shape.a, Math.min(37, shape.length * 0.6));
        const angle = Math.atan2(origin.y - near.y, origin.x - near.x);
        const size = Math.max(9.6, r * 0.76);
        for (const da of [0, 0.72, -0.72, 1.57, -1.57, 2.27, -2.27]) {
          const a = angle + da,
            d = r + size + Math.max(10, r * 0.72);
          const p = point(origin.x + d * Math.cos(a), origin.y + d * Math.sin(a));
          if (
            p.x < size ||
            p.x > this.cam.w - size ||
            p.y < this.cam.top + size ||
            p.y > this.cam.h - this.cam.bottom - size
          )
            continue;
          if (this.badges.some((b) => dist(p, b) < 2.3 * size)) continue;
          let blocked = false;
          for (const [id, q] of this.points)
            if (id !== l.stops[end] && dist(p, q) < r + size + 7) {
              blocked = true;
              break;
            }
          if (!blocked) blocked = this.railGrid.near(p, size + this.railWidth * 0.64);
          if (blocked) continue;
          const col = this.color(l.slot);
          ctx.save();
          ctx.lineWidth = Math.max(3, this.railWidth * 0.55);
          ctx.strokeStyle = col;
          ctx.beginPath();
          ctx.moveTo(origin.x, origin.y);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
          disk(ctx, p.x, p.y, size, col, c.paper, 1.5);
          ctx.fillStyle = labelInk(l.slot, this.prefs.dark, this.g.city);
          ctx.font = '670 ' + size * 1.19 + 'px Outfit, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(label(l.slot), p.x, p.y + 0.5, size * 1.52);
          ctx.restore();
          this.badges.push({ ...p, r: size, slot: l.slot, terminal: l.loop ? null : l.stops[end] });
          break;
        }
      }
    }
  }

  queueSide(id, p) {
    const r = this.radius;
    let best,
      score = Infinity;
    const offsets = [
      [1.55, -1.55],
      [0, -2.36],
      [2.2, 0],
      [0, 2.37],
      [-1.55, -1.55],
      [1.55, 1.55],
      [-2.2, 0],
      [-1.55, 1.55],
    ];
    for (let i = 0; i < offsets.length; i++) {
      const [u, v] = offsets[i];
      const x = p.x + u * r,
        y = p.y + v * r;
      let cost = i * 1.6;
      const q = point(x + (u === 0 ? 0 : Math.sign(u) * r), y + Math.sign(v) * r * 0.25);
      if (
        q.x < r * 1.6 ||
        q.x > this.cam.w - r * 1.6 ||
        q.y < this.cam.top + r * 0.4 ||
        q.y > this.cam.h - this.cam.bottom - r * 0.4
      )
        cost += 99;
      for (const b of this.badges) if (dist(b, q) < r * 2.1) cost += 80;
      for (const [key, o] of this.points) if (key !== id && dist(o, q) < r * 2.7) cost += 90;
      if (this.railGrid.near(q, r * 1.37)) cost += 30;
      if (cost < score) {
        best = { x, y, u: Math.sign(u), v: Math.sign(v) || 1 };
        score = cost;
      }
      if (score === 0) break;
    }
    return best;
  }

  movingPoint(r, distance) {
    let line, reverse;
    for (let i = 0; i < 40; i++) {
      line = this.paths.get(pathId(r.slot, r.a, r.b));
      if (!line) return null;
      reverse = line.a !== r.a;
      if (distance >= 0) break;
      r = r.prev;
      distance += this.paths.get(pathId(r.slot, r.a, r.b)).length;
    }
    return directed(line, !reverse, distance);
  }

  paintTrains(ctx, interpolation, focus) {
    this.trainHits = [];
    const r = this.radius,
      colors = this.colors;
    for (const t of this.g.s.trains) {
      const run = trainLeg(this.g.service, t);
      const leg = this.paths.get(pathId(t.slot, t.a, t.b));
      const fraction = progress(run.path.length, t.t + interpolation);
      // Fit a whole reversing consist onto a short terminal approach.
      // Reserve some travel even when the line has only two close stops.
      const turn = run.prev.a === t.b,
        terminal = run.next.b === t.a;
      const endScale = turn || terminal ? 0.68 / (1 + t.cars) : 0.5;
      const unit = Math.min(48, r * 2.52, Math.max(9, leg.length * endScale));
      const width = Math.max(6, unit * 0.458),
        interval = unit * 1.084;
      const inset = Math.max(
        0,
        Math.min(r * 1.23 + unit * 0.51, (leg.length * 0.78 - interval * t.cars) / 2)
      );
      const start = turn ? inset + interval * t.cars : -inset;
      const distance = start + (leg.length - inset - start) * fraction;
      ctx.save();
      if (focus != null && focus !== t.slot) ctx.globalAlpha = 0.34;
      for (let i = t.cars; i >= 0; i--) {
        const p = this.movingPoint(run, distance - i * interval);
        if (!p) continue;
        const color = this.color(t.slot);
        railcar(ctx, p, p.angle, unit, width, color, colors, t.riders.slice(i * 6, i * 6 + 6), !i);
        this.trainHits.push({ id: t.id, p, car: i, slot: t.slot, length: unit });
      }
      ctx.restore();
    }
  }

  queue(ctx, s) {
    const n = s.queue.length;
    if (!n) return;
    const anchor = this.labels.get(s.id),
      c = this.colors,
      r = Math.max(3, this.playerRadius);
    const spacing = r * 2.79,
      cols = 4;
    const total = Math.min(n, 8);
    const halo = this.g.s.routes.length > 0;
    const offset = s.hub ? this.radius * 0.45 : 0;
    for (let i = 0; i < total; i++) {
      const x =
        anchor.x +
        offset * anchor.u +
        (anchor.u ? anchor.u * (i % cols) : (i % cols) - (Math.min(n, cols) - 1) / 2) * spacing;
      const y = anchor.y + (offset + Math.floor(i / cols) * spacing) * anchor.v;
      if (halo) symbol(ctx, s.queue[i].dest, x, y, r, c.paper, c.paper, 2.2);
      symbol(ctx, s.queue[i].dest, x, y, r, c.ink);
    }
    if (n > 8) {
      const text = '+' + (n - 8);
      ctx.font = '630 ' + Math.max(10, r * 2.6) + 'px Outfit, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const x = anchor.x + anchor.u * (offset + spacing * 0.82),
        y = anchor.y + anchor.v * (offset + 2.1 * spacing);
      ctx.lineWidth = 3;
      ctx.strokeStyle = c.paper;
      ctx.strokeText(text, x, y);
      ctx.fillStyle = s.pressure ? c.warning : c.ink;
      ctx.fillText(text, x, y);
    }
  }

  arrows(ctx, s, p) {
    if (!s.pressure && this.g.s.routes.some((l) => l.stops.includes(s.id))) return;
    const cam = this.cam,
      c = this.colors,
      mid = point(cam.cx, cam.cy);
    const dx = p.x - mid.x,
      dy = p.y - mid.y;
    const f = Math.min(
      (cam.w / 2 - 20) / Math.abs(dx),
      ((cam.h - cam.top - cam.bottom) / 2 - 22) / Math.abs(dy)
    );
    const at = lerp(mid, p, clamp(f, 0, 1));
    if (this.offscreen.some((item) => dist(item.p, at) < 27)) return;
    this.offscreen.push({ id: s.id, p: at });
    const col = s.pressure ? c.warning : c.ink;
    ctx.save();
    ctx.translate(at.x, at.y);
    disk(ctx, 0, 0, 13, c.fill, col, 2);
    symbol(ctx, s.type, 0, 0, 6, col);
    ctx.rotate(Math.atan2(dy, dx));
    trace(ctx, [point(15, -4), point(19, 0), point(15, 4)], true);
    ctx.fillStyle = col;
    ctx.fill();
    ctx.restore();
  }

  stations(ctx, input) {
    this.offscreen = [];
    const r = this.radius,
      c = this.colors,
      g = this.g,
      cam = this.cam;
    for (const s of g.s.stations) {
      const p = this.points.get(s.id);
      if (p.x < -r || p.x > cam.w + r || p.y < cam.top - r * 1.4 || p.y > cam.h - cam.bottom + r * 1.4) {
        this.arrows(ctx, s, p);
        continue;
      }
      const { x, y } = p;
      const selected =
        input.from === s.id || input.hover === s.id || input.aim === s.id || input.inspected === s.id;
      const growing = s.created > 0 && g.s.tick - s.created < HZ * 4;
      if (selected || input.guide?.sites?.includes(s.id) || (growing && !this.reduced)) {
        const pulse = this.reduced ? 0 : Math.sin(this.now * 4);
        ctx.save();
        ctx.globalAlpha = selected ? 0.18 : 0.12;
        const col = input.bad ? c.warning : this.color(input.color ?? 0);
        disk(ctx, x, y, r * (2.05 + 0.18 * pulse), col);
        ctx.globalAlpha = 0.7;
        disk(ctx, x, y, r * (1.7 + 0.12 * pulse), null, col, 2);
        ctx.restore();
      }
      const border = s.hub ? 1.62 : 1;
      if (s.pressure > 0) {
        const radius = r * (border + 0.51);
        disk(ctx, x, y, radius, null, c.paper, this.edge + 4);
        disk(ctx, x, y, radius, null, c.subtle, this.edge + 1);
        ctx.beginPath();
        ctx.arc(x, y, radius, -Math.PI / 2, -Math.PI / 2 + TAU * (s.pressure / (GRACE * HZ)));
        ctx.lineWidth = this.edge + 1;
        ctx.strokeStyle = c.warning;
        ctx.stroke();
      }
      if (!g.s.routes.some((l) => l.stops.includes(s.id)) && !s.pressure) {
        // A new, unserved station may land directly on old track.
        // Give it a clear break in the track until it is actually connected.
        disk(ctx, x, y, r * 1.46, c.paper);
      }
      if (s.hub) disk(ctx, x, y, r * 1.61, c.fill, c.ink, this.edge * 0.87);
      symbol(ctx, s.type, x, y, s.hub ? r * 0.93 : r, c.fill, c.ink, this.edge);
      this.queue(ctx, s);
    }
  }

  particles(ctx) {
    const r = this.radius,
      c = this.colors;
    this.effects = this.effects.filter((e) => this.now - e.start < (e.type === 'station' ? 2 : 0.76));
    for (const e of this.effects) {
      const p = this.points.get(e.id);
      if (!p) continue;
      const t = this.now - e.start;
      ctx.save();
      if (e.type === 'station') {
        const f = t % 1;
        ctx.globalAlpha = (1 - f) * 0.57;
        disk(ctx, p.x, p.y, (1.1 + 2.65 * f) * r, null, c.ink, 2);
      } else if (e.type === 'delivery') {
        const f = t / 0.76;
        const x = p.x,
          y = p.y - r * (2.3 + f * 1.55);
        ctx.globalAlpha = Math.min(1, (1 - f) * 2);
        ctx.font = '650 ' + clamp(r * 1.1, 12, 20) + 'px Outfit, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 4;
        ctx.strokeStyle = c.paper;
        ctx.strokeText('+' + e.n, x, y);
        ctx.fillStyle = c.ink;
        ctx.fillText('+' + e.n, x, y);
      } else if (e.type === 'pickup' && t < 0.35) {
        const anchor = this.labels.get(e.id);
        const q = lerp(anchor, p, t / 0.35);
        ctx.globalAlpha = 1 - t / 0.35;
        symbol(ctx, e.dest, q.x, q.y, r * 0.28, c.ink);
      }
      ctx.restore();
    }
  }

  drawGuide(ctx, guide, color) {
    const [a, b] = guide.sites || [];
    if (a == null || b == null) return;
    const p = this.points.get(a),
      q = this.points.get(b);
    if (!p || !q) return;
    ctx.save();
    const guidePath = measure(roundPath(corners(p, q, 0), 30));
    trace(ctx, guidePath.points);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.3;
    ctx.setLineDash([4, 9]);
    ctx.globalAlpha = 0.61;
    ctx.stroke();
    ctx.setLineDash([]);
    if (!this.reduced) {
      const fraction = clamp(((this.now % 2.6) - 0.3) / 1.7, 0, 1);
      const spot = along(guidePath, guidePath.length * (fraction * fraction * (3 - 2 * fraction)));
      disk(ctx, spot.x, spot.y, 5, color);
    }
    ctx.restore();
  }

  drawDraft(ctx, state) {
    const { draft, cursor, from, aim } = state;
    const color = state.bad ? this.colors.warning : this.color(state.color ?? 0);
    if (draft?.map) {
      const line = draft.map.lines.get(state.color);
      if (line) {
        const segments = line.segments.map((seg) => ({
          ...lane(seg.path, this.cam, 0),
          water: seg.path.water,
        }));
        ctx.save();
        ctx.globalAlpha = state.bad ? 0.5 : 0.86;
        this.paintLine(ctx, segments, line.slot);
        ctx.restore();
      }
    }
    if (cursor && from != null && aim == null) {
      const start = this.points.get(from);
      if (start && dist(start, cursor) > 1) {
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = this.railWidth;
        ctx.globalAlpha = 0.75;
        trace(ctx, roundPath(corners(start, cursor), 30));
        ctx.stroke();
        disk(ctx, cursor.x, cursor.y, this.railWidth * 0.89, color);
        ctx.restore();
      }
    }
    if (state.ghost && cursor && aim == null) {
      ctx.save();
      const { a, b } = state.ghost;
      const p = this.points.get(a),
        q = this.points.get(b);
      trace(ctx, roundPath(corners(p, cursor).concat(corners(cursor, q).slice(1)), 25));
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.8;
      ctx.lineWidth = this.railWidth;
      ctx.stroke();
      ctx.restore();
    }
  }

  draw(ctx, time, dt, state = {}, interpolation = 0) {
    this.now = time;
    const cam = this.cam;
    if (!state.drag) cam.update(this.reduced ? 1 : dt);
    this.prepare();
    const c = this.colors;
    ctx.save();
    ctx.drawImage(this.cache, 0, 0, cam.w, cam.h);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    if (state.focus != null || state.draft) {
      const slot = state.focus ?? state.color;
      ctx.save();
      ctx.globalAlpha = 0.47;
      ctx.fillStyle = c.paper;
      ctx.fillRect(0, 0, cam.w, cam.h);
      ctx.restore();
      if (!state.draft)
        this.paintLine(
          ctx,
          [...this.paths.values()].filter((s) => s.slot === slot),
          slot
        );
    }
    if (state.guide && !state.drag) this.drawGuide(ctx, state.guide, this.color(state.color ?? 0));
    this.drawDraft(ctx, state);
    this.paintTrains(ctx, interpolation, state.focus);
    this.stations(ctx, state);
    this.particles(ctx);
    if (state.toolIcon && state.cursor) {
      const { x, y } = state.cursor;
      ctx.save();
      disk(ctx, x, y - 29, 17, c.ink);
      ctx.fillStyle = c.paper;
      ctx.font = '600 20px Outfit, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('+', x, y - 30);
      ctx.restore();
    }
    ctx.restore();
  }
}
