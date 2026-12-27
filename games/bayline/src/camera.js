import { point, clamp, mix } from './math.js';

export class Camera {
  constructor() {
    this.x = 600;
    this.y = 415;
    this.scale = 1;
    this.w = 1;
    this.h = 1;
    this.auto = true;
    this.goal = null;
    this.version = 0;
  }
  resize(w, h, stations, top, bottom, immediate = true) {
    this.w = w;
    this.h = h;
    this.top = top;
    this.bottom = bottom;
    this.cx = w / 2;
    this.cy = top + (h - top - bottom) / 2;
    this.vertical = h > w * 1.18;
    this.version++;
    if (this.auto || immediate) this.fit(stations, immediate);
  }
  fit(stations, immediate = false) {
    this.auto = true;
    this.target(stations, immediate);
  }
  target(stations, immediate = false) {
    if (!this.auto) return;
    const xs = stations.length ? stations.map((p) => p.x) : [230, 970];
    const ys = stations.length ? stations.map((p) => p.y) : [112, 718];
    const l = Math.min(...xs),
      r = Math.max(...xs),
      t = Math.min(...ys),
      b = Math.max(...ys);
    const mapW = Math.max(r - l, 548);
    const mapH = Math.max(b - t, 307);
    const availableH = this.h - this.top - this.bottom;
    const pad = Math.min(140, this.w * 0.28, availableH * 0.36);
    const scale = Math.max(
      0.06,
      Math.min(
        2.2,
        (this.w - pad) / (this.vertical ? mapH : mapW),
        (availableH - pad) / (this.vertical ? mapW : mapH)
      )
    );
    this.goal = { x: (l + r) / 2, y: (t + b) / 2, scale };
    this.fitScale = scale;
    if (immediate) this.update(1);
  }
  update(dt) {
    if (!this.goal) return;
    const g = this.goal;
    let k = 1 - Math.exp(-dt * 7);
    if (
      dt >= 0.9 ||
      Math.abs(g.x - this.x) + Math.abs(g.y - this.y) + Math.abs(g.scale - this.scale) * 200 < 0.35
    ) {
      k = 1;
      this.goal = null;
    }
    this.x = mix(this.x, g.x, k);
    this.y = mix(this.y, g.y, k);
    this.scale = mix(this.scale, g.scale, k);
    this.version++;
  }
  world(p) {
    const x = (p.x - this.cx) / this.scale,
      y = (p.y - this.cy) / this.scale;
    return this.vertical ? point(this.x + y, this.y - x) : point(this.x + x, this.y + y);
  }
  screen(p) {
    const x = (p.x - this.x) * this.scale,
      y = (p.y - this.y) * this.scale;
    return this.vertical ? point(this.cx - y, this.cy + x) : point(this.cx + x, this.cy + y);
  }
  apply(ctx) {
    ctx.translate(this.cx, this.cy);
    if (this.vertical) ctx.rotate(Math.PI / 2);
    ctx.scale(this.scale, this.scale);
    ctx.translate(-this.x, -this.y);
  }
  pan(dx, dy) {
    this.goal = null;
    this.auto = false;
    const target = this.world(point(this.cx - dx, this.cy - dy));
    this.x = clamp(target.x, -9000, 10200);
    this.y = clamp(target.y, -9000, 9830);
    this.version++;
  }
  zoom(factor, at = point(this.cx, this.cy)) {
    const anchor = this.world(at);
    this.scale = clamp(
      this.scale * factor,
      Math.min(0.3, this.fitScale * 0.6),
      Math.max(4, this.fitScale * 3)
    );
    const target = this.screen(anchor);
    this.pan(at.x - target.x, at.y - target.y);
  }
}
