import { dist, lerp, point } from './math.js';

export const endpoint = (l, id) => l && !l.loop && (l.stops[0] === id || l.stops[l.stops.length - 1] === id);
const pass = (event) => point(event.clientX, event.clientY);
const movement = (e) => (e.pointerType === 'touch' ? 8 : 4);
const supply = (kind) => ['cars', 'engines', 'hubs', 'engine', 'car', 'move-site', 'replace'].includes(kind);

export class Gestures {
  constructor(host, canvas) {
    this.host = host;
    this.canvas = canvas;
    this.g = host.g;
    this.view = host.chart;
    this.pointers = new Map();
    this.gesture = null;
    this.arm = null;
    this.tool = null;
    this.hover = null;
    this.pinch = null;
    this.listeners = [];
    const listen = (element, type, fn, opts) => {
      element.addEventListener(type, fn, opts);
      this.listeners.push(() => element.removeEventListener(type, fn, opts));
    };
    listen(document, 'pointerdown', (e) => this.down(e));
    listen(document, 'pointermove', (e) => this.move(e));
    listen(document, 'pointerup', (e) => this.up(e));
    listen(document, 'pointercancel', () => this.release());
    listen(canvas, 'contextmenu', (e) => {
      e.preventDefault();
      this.cancel();
    });
    listen(
      canvas,
      'wheel',
      (e) => {
        e.preventDefault();
        if (this.host.enabled) this.view.cam.zoom(Math.exp(-e.deltaY * 0.0016), pass(e));
      },
      { passive: false }
    );
    listen(window, 'blur', () => this.release());
  }

  destroy() {
    this.release();
    this.listeners.forEach((off) => off());
    this.canvas.style.cursor = '';
  }
  release() {
    this.pointers.clear();
    this.gesture = null;
    this.pinch = null;
    clearTimeout(this.holdId);
    this.canvas.style.cursor = '';
  }
  cancel() {
    this.release();
    this.tool = null;
    this.arm = null;
    this.hover = null;
    this.host.inspect(null);
  }
  select(tool) {
    this.cancel();
    this.tool = tool;
    this.host.refresh();
  }
  begin(id, slot, force = false) {
    const l = slot == null ? this.g.s.routes.find((l) => endpoint(l, id)) : this.g.route(slot);
    const extending = l && endpoint(l, id) && !force;
    const reverse = extending && l.stops[0] === id;
    let stops = extending ? [...l.stops] : [id];
    if (reverse) stops.reverse();
    return {
      origin: id,
      slot: extending ? l.slot : (slot ?? this.g.freeSlot),
      reverse,
      stops,
      initial: stops.length,
      loop: false,
    };
  }
  start(id, slot, force = false) {
    this.cancel();
    this.arm = this.begin(id, slot, force);
    this.host.refresh();
  }
  drawing(id) {
    const inspector = this.host.inspector;
    const selected = inspector && this.g.route(inspector.slot);
    const slot =
      this.host.guideSlot() ??
      (this.tool?.kind === 'line' ? this.tool.slot : endpoint(selected, id) ? selected.slot : undefined);
    return this.begin(id, slot);
  }

  down(e) {
    if (!this.host.enabled || e.button !== 0) return;
    const source = e.target.closest('[data-drag]');
    if (e.target !== this.canvas && !source) return;
    const p = pass(e),
      touch = e.pointerType !== 'mouse';
    this.pointers.set(e.pointerId, p);
    clearTimeout(this.holdId);
    if (this.pointers.size > 1) {
      this.canvas.setPointerCapture(e.pointerId);
      const [a, b] = this.pointers.values();
      this.gesture = null;
      this.pinch = { d: dist(a, b), mid: lerp(a, b, 0.5) };
      return;
    }
    if (!source) {
      this.canvas.setPointerCapture(e.pointerId);
      e.preventDefault();
    }
    const hit = source ? null : this.view.hit(p, touch);
    const gp = (this.gesture = {
      id: e.pointerId,
      start: p,
      pos: p,
      hit,
      touch,
      moved: false,
      source: source?.dataset.drag,
    });
    if (source) {
      e.preventDefault();
      source.setPointerCapture(e.pointerId);
      if (gp.source !== 'crossings') gp.assignment = { kind: gp.source };
      return;
    }
    if (hit?.kind === 'offscreen') {
      gp.offscreen = true;
      return;
    }
    if (this.tool && supply(this.tool.kind)) gp.assignment = this.tool;
    else if (this.tool?.kind === 'site') gp.site = this.tool;
    else if (hit?.kind === 'station') {
      gp.build =
        this.arm && this.arm.origin === hit.value
          ? { ...this.arm, stops: this.arm.stops.slice() }
          : this.drawing(hit.value);
      if (!this.host.tutorial) {
        this.holdId = setTimeout(() => {
          if (this.gesture === gp && !gp.moved) {
            this.cancel();
            this.host.inspect({ kind: 'station', id: hit.value });
          }
        }, 490);
      }
    } else if (hit?.kind === 'badge' && hit.terminal != null) {
      // At a shared terminus the letter always picks the intended line.
      gp.build = this.begin(hit.terminal, hit.value);
    } else if (hit?.kind === 'track') gp.insert = hit.value;
    else if (hit?.kind === 'train') gp.vehicle = hit.value;
    else if (this.arm && !hit) gp.build = { ...this.arm, stops: this.arm.stops.slice() };
  }

  move(e) {
    const p = pass(e);
    if (!this.pointers.has(e.pointerId)) {
      if (e.pointerType === 'mouse' && !this.gesture && this.host.enabled) {
        const hit = e.target === this.canvas && this.view.hit(p);
        this.hover = hit?.kind === 'station' ? hit.value : null;
        this.canvas.style.cursor =
          hit?.kind === 'track' ? 'grab' : hit ? 'pointer' : this.tool || this.arm ? 'crosshair' : '';
      }
      return;
    }
    this.pointers.set(e.pointerId, p);
    if (this.pinch && this.pointers.size > 1) {
      const [a, b] = this.pointers.values(),
        mid = lerp(a, b, 0.5),
        d = dist(a, b);
      const cam = this.view.cam,
        prev = this.pinch;
      if (prev.d > 4 && d > 4) cam.zoom(d / prev.d, prev.mid);
      cam.pan(mid.x - prev.mid.x, mid.y - prev.mid.y);
      this.pinch = { d, mid };
      return;
    }
    const gp = this.gesture;
    if (!gp || gp.id !== e.pointerId) return;
    if (!gp.moved && dist(p, gp.start) < movement(e)) return;
    if (!gp.moved) {
      clearTimeout(this.holdId);
      if (gp.vehicle) gp.assignment = { kind: gp.vehicle.car ? 'car' : 'engine', id: gp.vehicle.id };
      if (gp.source && gp.assignment) this.canvas.setPointerCapture(e.pointerId);
      if (gp.build || gp.insert) this.host.inspect(null);
      gp.moved = true;
    }
    const prev = gp.pos;
    gp.pos = p;
    this.canvas.style.cursor = 'grabbing';
    if (gp.build) {
      // Interpolate sparse pointermove events, including fast touchscreen swipes.
      const steps = Math.max(1, Math.min(100, Math.ceil(dist(prev, p) / 11)));
      for (let i = 1; i <= steps; i++) this.trace(gp, lerp(prev, p, i / steps));
    } else if (gp.insert) {
      const target = this.view.nearest(p, gp.touch);
      if (target === gp.target) return;
      gp.target = target;
      gp.draft = null;
      const seg = gp.insert,
        l = this.g.route(seg.slot);
      if (l && target != null && !l.stops.includes(target)) {
        const stops = l.stops.slice();
        stops.splice(l.stops.indexOf(seg.start) + 1, 0, target);
        gp.change = { slot: l.slot, stops, loop: l.loop };
        gp.draft = this.g.preview(l.slot, stops, l.loop);
      }
    } else if (gp.assignment) gp.target = this.view.nearest(p, gp.touch);
    else if (!gp.source && !gp.offscreen) {
      this.view.cam.pan(p.x - prev.x, p.y - prev.y);
    }
  }

  trace(gp, p) {
    const b = gp.build;
    const site = this.view.nearest(p, gp.touch);
    if (site === gp.target) return;
    gp.target = site;
    if (site == null || b.loop) return;
    const n = b.stops.length;
    if (site === b.stops[n - 1]) return;
    if (n > 1 && site === b.stops[n - 2]) b.stops.pop();
    else if (site === b.stops[0] && n >= 3) b.loop = true;
    else if (!b.stops.includes(site)) b.stops.push(site);
    else return;
    const stops = b.reverse ? b.stops.slice().reverse() : b.stops.slice();
    gp.change = { slot: b.slot, stops, loop: b.loop };
    gp.draft = stops.length >= 2 ? this.g.preview(b.slot, stops, b.loop) : null;
  }

  up(e) {
    if (!this.pointers.has(e.pointerId)) return;
    // Some touch drivers coalesce a short flick into just down and up.
    // Include its final segment in the same station sampling as a move.
    const pending = this.gesture;
    if (!this.pinch && pending?.id === e.pointerId && dist(pending.pos, pass(e)) >= movement(e)) {
      if (pending.source) pending.moved = true;
      else this.move(e);
    }
    this.pointers.delete(e.pointerId);
    if (this.pinch) {
      if (!this.pointers.size) this.pinch = null;
      return;
    }
    const gp = this.gesture;
    clearTimeout(this.holdId);
    this.gesture = null;
    this.canvas.style.cursor = '';
    if (!gp || gp.id !== e.pointerId || !this.host.enabled) return;
    const p = pass(e),
      hit = this.view.hit(p, gp.touch);
    // Android may suppress the synthetic click immediately after a swipe.
    // Handle both stock taps and drags through this same pointer stream.
    if (gp.source && !gp.moved) {
      this.host.command('stock', gp.source);
      return;
    }
    if (gp.assignment && (gp.moved || !gp.vehicle)) {
      this.host.assign(gp.assignment, hit, p);
      return;
    }
    if (!gp.moved) {
      if (gp.site && gp.hit?.kind !== 'station') this.host.place(p);
      else this.tap(gp.hit);
      return;
    }
    if (gp.build) {
      this.trace(gp, p);
      if (gp.change) this.finish(gp);
      return;
    }
    if (gp.insert) {
      const st = this.view.nearest(p, gp.touch);
      if (st != null) {
        const l = this.g.route(gp.insert.slot);
        if (!l || l.stops.includes(st)) return;
        const stops = l.stops.slice();
        stops.splice(l.stops.indexOf(gp.insert.start) + 1, 0, st);
        this.host.construct(l.slot, stops, l.loop);
      }
    }
  }

  finish(gp) {
    const { slot, stops, loop } = gp.change;
    const current = this.g.route(slot);
    if (stops.length < 2) {
      if (current && gp.build.initial === 2) this.host.command('delete', slot);
      return;
    }
    if (current && current.stops.join() === stops.join() && current.loop === loop) {
      this.cancel();
      return;
    }
    this.host.construct(slot, stops, loop);
  }
  tap(hit) {
    if (!hit) {
      this.cancel();
      return;
    }
    const { kind, value } = hit;
    if (kind === 'offscreen') {
      this.view.cam.fit(this.g.s.stations);
      return;
    }
    if (kind === 'station') {
      if (this.tool?.kind === 'site') {
        this.cancel();
        this.host.inspect({ kind: 'station', id: value });
      } else if (!this.arm) {
        this.arm = this.drawing(value);
        this.host.inspect(null);
      } else if (this.arm.origin === value) {
        this.cancel();
        if (!this.host.tutorial) this.host.inspect({ kind: 'station', id: value });
      } else {
        const gp = { build: { ...this.arm, stops: this.arm.stops.slice() }, touch: false };
        this.trace(gp, this.view.points.get(value));
        if (gp.change) this.finish(gp);
        else {
          this.cancel();
          this.host.inspect({ kind: 'station', id: value });
        }
      }
    } else if (kind === 'train') this.host.command('train', value.id);
    else if (kind === 'track' || kind === 'badge') this.host.command('line', value.slot ?? value);
  }

  get drawingState() {
    const gp = this.gesture?.moved ? this.gesture : null;
    const b = gp?.build || this.arm;
    const selected = this.host.inspector;
    const slot = gp?.insert?.slot ?? b?.slot ?? this.tool?.slot ?? this.host.guideSlot();
    const focus = selected?.slot ?? (this.g.route(slot) ? slot : null);
    const guide = this.host.guide();
    return {
      drag: !!gp,
      from: b?.stops[b.stops.length - 1],
      cursor: gp?.pos,
      color: slot ?? this.g.freeSlot,
      inspected: ['station', 'stop'].includes(selected?.kind) ? selected.id : null,
      aim: gp?.target,
      hover: this.hover,
      focus,
      draft: gp?.draft,
      bad: !!gp?.draft?.error,
      guide,
      toolIcon: gp?.assignment,
      ghost: gp?.insert ? { a: gp.insert.start, b: gp.insert.end } : null,
    };
  }
}
