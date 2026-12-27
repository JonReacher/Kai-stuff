import { Chart } from './renderer.js';
import { Gestures } from './input.js';
import { weekday, HZ, capacity } from './growth.js';
import * as UI from './ui.js';
import { icon } from './icons.js';

const get = (id) => document.getElementById(id);
const instruction = {
  engines: 'Choose a line to add a train',
  cars: 'Choose a train to add six seats',
  hubs: 'Choose a station to upgrade',
  engine: 'Choose a different line for this train',
  car: 'Choose a train for this carriage',
  replace: 'Select a replacement station',
  'move-site': 'Choose a new location on land',
  line: 'Drag or tap between stations',
};

export class Session {
  constructor(g, app, lesson = null, resumed = false) {
    this.g = g;
    this.app = app;
    this.prefs = app.prefs;
    this.lesson = lesson;
    this.tutorial = !!lesson;
    this.chart = new Chart(g, this.prefs);
    this.speed = resumed && !g.s.award ? 0 : 1;
    this.lastSpeed = 1;
    this.time = 0;
    this.debt = 0;
    this.inspector = null;
    this.revision = -1;
    this.lastDay = -1;
    this.lastScore = -1;
    this.input = new Gestures(this, app.canvas);
    g.emit = (event, data) => this.onEvent(event, data);
    get('ui').innerHTML = UI.hud(g);
    this.refresh();
  }
  get enabled() {
    return !this.app.covered() && !this.g.s.award && this.g.s.failed == null;
  }
  destroy() {
    this.input.destroy();
  }
  resize(w, h, dpr, now = true) {
    const top = get('game-top').getBoundingClientRect().bottom + 6;
    const bottom =
      h -
      Math.min(get('game-bottom').getBoundingClientRect().top, get('routes').getBoundingClientRect().top) +
      9;
    this.chart.resize(w, h, dpr, top, bottom, now);
  }
  guideSlot() {
    return this.lesson?.current.slot;
  }
  guide() {
    if (this.tutorial) return this.lesson.current;
    if (!this.g.s.started && !this.input.arm && !this.input.tool && !this.inspector) return { sites: [0, 1] };
    return null;
  }
  inspect(which) {
    if (which && this.tutorial) return;
    this.inspector = which;
    this.refresh();
  }
  onEvent(event, data) {
    const g = this.g,
      c = this.chart;
    if (event === 'station') {
      c.ring(data.station);
      c.cam.target(g.s.stations, this.reduced);
    } else if (event === 'delivery' || event === 'pickup') {
      c.ring(data.station, event, data.riders[0].dest, data.riders.length);
    } else if (event === 'award' || event === 'failure') {
      this.input.cancel();
      this.app.save();
      this.app.open(event);
    }
    this.app.sound.event(event, data);
  }
  get reduced() {
    return !this.prefs.motion;
  }
  hint() {
    const input = this.input,
      g = this.g,
      tool = input.tool,
      arm = input.arm;
    if (this.tutorial) {
      const stage = this.lesson.current;
      const first = `<b class="step">${this.lesson.index + 1}/8</b>`;
      const act = stage.next ? UI.action('next-step', stage.next, 'hint-action') : '';
      const message =
        this.lesson.index === 1 && !this.speed
          ? 'Press play to watch the first trip.'
          : this.lesson.index === 4 && tool
            ? 'Tap the red track or the A button.'
            : stage.text;
      return UI.tip(message + act, false, first);
    }
    if (this.inspector) return '';
    if (arm) {
      const action = UI.action('station:' + arm.origin, 'Station', 'hint-action');
      return UI.tip('Tap another station' + action, true, UI.chip(arm.slot, this.prefs.dark, g.city));
    }
    if (tool)
      return UI.tip(
        instruction[tool.kind],
        true,
        tool.kind === 'line' ? UI.chip(tool.slot, this.prefs.dark, g.city) : ''
      );
    if (!g.s.started) return UI.tip('Drag between stations to start a line', false, icon('lines', 20));
    if (!g.s.routes.length && g.creative)
      return UI.tip('Drag to connect · Use the pencil to place stations', false);
    if (this.speed === 0) return UI.tip('Paused · You can still edit the map', false, icon('pause', 17));
    return '';
  }

  refresh() {
    const g = this.g,
      i = this.input;
    this.revision = g.revision;
    const active = this.inspector?.slot ?? i.arm?.slot ?? i.tool?.slot;
    const rack = get('equipment'),
      routes = get('routes'),
      scroll = routes.scrollLeft;
    const tools = UI.rack(g, i.tool?.kind),
      lines = UI.routes(g, this.prefs, active);
    if (this.equipment !== tools) {
      rack.innerHTML = tools;
      this.equipment = tools;
      this.pendingCost = null;
    }
    if (this.lineButtons !== lines) {
      routes.innerHTML = lines;
      routes.scrollLeft = scroll;
      this.lineButtons = lines;
    }
    if (active != null && routes.scrollWidth > routes.clientWidth) {
      const picked = routes.querySelector('.picked');
      if (picked) routes.scrollLeft = picked.offsetLeft - routes.clientWidth / 2 + picked.clientWidth / 2;
    }
    const tip = get('tip'),
      tray = get('tray');
    tip.innerHTML = this.hint();
    tray.innerHTML = this.inspector ? UI.inspector(g, this.inspector, this.prefs) : '';
    this.trainCounts = tray.querySelectorAll('[data-load]');
    this.waiting = tray.querySelector('[data-waiting]');
    const undo = document.querySelector('.undo-btn');
    if (undo) undo.disabled = !g.history.length;
    document.querySelector('.design-btn')?.classList.toggle('picked', this.inspector?.kind === 'design');
    for (const button of document.querySelectorAll('.speeds button')) {
      const selected = button.dataset.action === 'speed:' + this.speed;
      button.classList.toggle('active', selected);
      button.setAttribute('aria-pressed', selected);
    }
    this.stats();
  }

  stats() {
    const g = this.g;
    // Refresh only the changing figures, preserving tray scroll and focus.
    if (this.waiting) {
      const st = g.station(Number(this.waiting.dataset.waiting));
      if (st && this.waiting.textContent !== String(st.queue.length))
        this.waiting.textContent = st.queue.length;
    }
    for (const node of this.trainCounts) {
      const train = g.train(Number(node.dataset.load));
      if (!train) continue;
      const value = train.riders.length + '/' + capacity(train);
      if (node.textContent !== value) node.textContent = value;
    }
    if (this.lastDay !== g.day + g.week * 7) {
      this.lastDay = g.day + g.week * 7;
      get('day').textContent = weekday[g.day].slice(0, 3);
      get('week').textContent = 'Week ' + g.week;
    }
    if (this.lastScore !== g.s.score) {
      get('score').textContent = UI.fmt(g.s.score);
      this.lastScore = g.s.score;
    }
  }
  setSpeed(speed) {
    if (this.speed) this.lastSpeed = this.speed;
    this.speed = speed;
    this.app.sound.playing(speed > 0 && this.enabled);
    this.refresh();
    if (!speed) this.app.save();
  }
  tick(dt) {
    if (!this.enabled) return;
    this.time += dt;
    if (this.g.active && this.speed) {
      this.debt += dt * this.speed;
      const step = 1 / HZ;
      while (this.debt + 1e-9 >= step && this.g.active) {
        this.debt -= step;
        this.g.step();
      }
      if (this.lesson?.index === 1 && this.g.s.score > 0) this.nextStep();
      this.stats();
    }
    if (this.g.revision !== this.revision) this.refresh();
  }
  draw(ctx, dt) {
    const state = this.input.drawingState;
    const cost = state.draft?.map ? state.draft.map.crossings - this.g.map.crossings : 0;
    if (cost !== this.pendingCost && !this.g.creative) {
      this.pendingCost = cost;
      const button = get('equipment').querySelector('[data-drag="crossings"]');
      button.classList.toggle('preview', !!cost);
      button.classList.toggle('short', cost > this.g.stock.crossings);
      button.querySelector('b').textContent = this.g.stock.crossings - cost;
    }
    this.chart.draw(ctx, this.time, dt, state, this.speed && this.enabled ? this.debt : 0);
  }

  nextStep() {
    if (this.lesson.index === 7) {
      this.app.home();
      return;
    }
    this.input.cancel();
    this.lesson.advance();
    this.refresh();
  }

  complete(error, keep = false) {
    if (error) {
      this.app.notice(error);
      return false;
    }
    if (!keep) this.input.cancel();
    this.refresh();
    this.app.save();
    return true;
  }
  construct(slot, stops, loop = false) {
    if (this.tutorial && !this.lesson.allows(slot, stops, loop)) {
      this.input.cancel();
      this.app.notice('Connect the highlighted stations');
      return;
    }
    const first = !this.g.s.started;
    const ok = this.complete(this.g.edit(slot, stops, loop));
    if (ok && this.tutorial) this.nextStep();
    else if (ok && first) this.app.notice('Match each passenger to a station of the same shape');
  }
  place(p) {
    const g = this.g,
      cam = this.chart.cam;
    const q = cam.world(p);
    const point = { x: Math.round(q.x / 8) * 8, y: Math.round(q.y / 8) * 8, type: this.input.tool.type };
    this.complete(g.site(point), true);
  }

  assign(tool, hit, p) {
    const g = this.g;
    const kind = hit?.kind,
      v = hit?.value;
    const station = kind === 'station' ? g.station(v) : null;
    const slot =
      kind === 'track' || kind === 'train'
        ? v.slot
        : kind === 'badge'
          ? v
          : station
            ? g.s.routes.find((l) => l.stops.includes(v) && l.slot !== g.train(tool.id)?.slot)?.slot
            : null;
    if (this.tutorial && (this.lesson.index !== 4 || tool.kind !== 'engines' || slot !== 0)) {
      this.app.notice('Follow the highlighted step');
      return;
    }
    switch (tool.kind) {
      case 'engine':
      case 'engines': {
        if (slot == null) return this.app.notice('Choose a subway line');
        const err =
          tool.kind === 'engines' ? g.addEngine(slot, station?.id) : g.moveEngine(tool.id, slot, station?.id);
        if (this.complete(err) && this.tutorial) this.nextStep();
        break;
      }
      case 'car':
      case 'cars': {
        const target =
          kind === 'train'
            ? g.train(v.id)
            : g
                .fleet(slot)
                .filter((t) => t.id !== tool.id)
                .sort((a, b) => a.cars - b.cars)[0];
        if (!target) return this.app.notice('Choose a train or line');
        this.complete(g.moveCar(tool.id ?? null, target.id));
        break;
      }
      case 'hubs':
        if (!station || station.hub) return this.app.notice('Choose a station without an interchange');
        this.complete(g.hub(v));
        break;
      case 'replace': {
        if (!station) return this.app.notice('Choose a different station');
        const l = g.route(tool.slot);
        this.construct(
          l.slot,
          l.stops.map((id) => (id === tool.id ? v : id)),
          l.loop
        );
        break;
      }
      case 'move-site': {
        const q = this.chart.cam.world(p);
        const error = g.site(
          { x: Math.round(q.x / 8) * 8, y: Math.round(q.y / 8) * 8, type: g.station(tool.id).type },
          tool.id
        );
        this.complete(error);
        break;
      }
    }
  }

  command(name, a, b) {
    const i = this.input,
      g = this.g;
    if (
      this.tutorial &&
      !['speed', 'fit', 'zoom-in', 'zoom-out', 'cancel', 'next-step', 'stock', 'line', 'menu'].includes(name)
    )
      return;
    switch (name) {
      case 'menu':
        i.release();
        this.app.open('pause');
        break;
      case 'speed':
        this.setSpeed(a);
        break;
      case 'fit':
        this.chart.cam.fit(g.s.stations, this.reduced);
        break;
      case 'zoom-in':
      case 'zoom-out':
        this.chart.cam.zoom(name === 'zoom-in' ? 1.27 : 1 / 1.27);
        break;
      case 'cancel':
        i.cancel();
        break;
      case 'undo':
        if (g.undo()) {
          this.complete(null);
          this.chart.cam.target(g.s.stations);
        }
        break;
      case 'next-step':
        if (this.lesson.current.next) this.nextStep();
        break;
      case 'line': {
        if (['engines', 'engine', 'cars', 'car'].includes(i.tool?.kind))
          return this.assign(i.tool, { kind: 'badge', value: a });
        if (this.tutorial) {
          if (this.lesson.index === 4 && a === 0) this.app.notice('Select the spare locomotive first');
          return;
        }
        const closing = (this.inspector?.kind === 'line' && this.inspector.slot === a) || i.tool?.slot === a;
        i.cancel();
        if (closing) return;
        if (g.route(a)) this.inspect({ kind: 'line', slot: a });
        else i.select({ kind: 'line', slot: a });
        break;
      }
      case 'stock':
        if (this.tutorial && (this.lesson.index !== 4 || a !== 'engines')) return;
        if (a === 'crossings') return this.app.notice('Crossings are used automatically over water');
        if (!g.creative && g.stock[a] <= 0) {
          const type = { engines: 'locomotives', cars: 'carriages', hubs: 'interchanges' }[a];
          return this.app.notice('No spare ' + type + ' · More equipment each week');
        }
        if (i.tool?.kind === a) i.cancel();
        else i.select({ kind: a });
        break;
      case 'station':
        i.cancel();
        this.inspect({ kind: 'station', id: a });
        break;
      case 'train':
        i.cancel();
        this.inspect({ kind: 'train', id: a, slot: g.train(a).slot });
        break;
      case 'stop':
        this.inspect({ kind: 'stop', slot: a, id: b });
        break;
      case 'extend': {
        const l = g.route(a);
        i.start(b ?? l.stops[l.stops.length - 1], a);
        break;
      }
      case 'new':
        if (g.stock.lines <= 0 && !g.creative) return this.app.notice('No spare lines');
        i.start(a, g.freeSlot, true);
        break;
      case 'omit':
        if (g.route(a).stops.length <= 2) this.command('delete', a);
        else this.complete(g.removeStop(a, b));
        break;
      case 'replace':
        i.select({ kind: 'replace', slot: a, id: b });
        break;
      case 'loop': {
        const l = g.route(a);
        this.construct(a, l.stops, !l.loop);
        break;
      }
      case 'delete':
        if (!g.extreme) this.app.open('delete', a);
        break;
      case 'confirm-delete':
        this.complete(g.edit(a, []));
        break;
      case 'car':
        this.complete(g.moveCar(null, a));
        break;
      case 'detach':
        this.complete(g.moveCar(a, null));
        break;
      case 'transfer-car':
        i.select({ kind: 'car', id: a });
        break;
      case 'relocate':
        i.select({ kind: 'engine', id: a });
        break;
      case 'return':
        this.complete(g.moveEngine(a, null));
        break;
      case 'engine':
        this.complete(g.addEngine(a));
        break;
      case 'hub':
        this.complete(g.hub(a));
        break;
      case 'designer': {
        const close = this.inspector?.kind === 'design';
        i.cancel();
        if (!close) {
          i.tool = { kind: 'site', type: 0 };
          this.inspect({ kind: 'design', type: 0 });
        }
        break;
      }
      case 'change':
        this.inspect({ kind: 'design', id: a, type: g.station(a).type });
        break;
      case 'shape':
        if (this.inspector.id != null) {
          const s = g.station(this.inspector.id);
          this.complete(g.site({ ...s, type: a }, s.id));
        } else {
          i.tool.type = a;
          this.inspector.type = a;
          this.refresh();
        }
        break;
      case 'move-site':
        i.select({ kind: 'move-site', id: a });
        break;
      case 'erase':
        this.complete(g.site(null, a));
        break;
      case 'growth':
      case 'demand':
        g.s[name] = !g.s[name];
        this.refresh();
        this.app.save();
        break;
    }
  }
}
