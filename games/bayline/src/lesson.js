import { Game } from './simulation.js';
import { makeStation } from './growth.js';

const sites = [
  [342, 258, 0],
  [544, 258, 1],
  [746, 325, 2],
  [359, 413, 3],
  [568, 615, 4],
];

const stages = [
  { text: 'Drag from the circle to the triangle.', sites: [0, 1], slot: 0 },
  { text: 'The tiny triangle wants a triangle station. Watch it arrive.', slot: 0 },
  { text: 'Extend the red line to the new square.', sites: [1, 2], slot: 0 },
  {
    text: 'Join the diamond to the triangle on line B. Riders can change trains there.',
    sites: [1, 3],
    slot: 1,
  },
  { text: 'Select the spare locomotive, then tap line A.', slot: 0 },
  {
    text: 'A ninth rider starts the red countdown. Clear the queue before the ring fills.',
    sites: [4],
    next: 'Got it',
  },
  { text: 'Extend line B to the star. A bridge or tunnel is used automatically.', sites: [3, 4], slot: 1 },
  { text: 'Watch the trains clear the queue. You can pause and edit at any time.', next: 'Finish' },
];

export class Lesson {
  constructor() {
    this.game = new Game({ city: 'london', mode: 'normal', seed: 537, empty: true });
    this.game.tutorial = true;
    this.game.s.demand = false;
    this.game.s.growth = false;
    this.index = 0;
    this.add(0);
    this.add(1);
    this.game.passenger(this.game.station(0), 1);
  }
  get current() {
    return stages[this.index];
  }
  add(index) {
    const g = this.game,
      [x, y, type] = sites[index];
    const station = makeStation(g.s, { x, y, type });
    g.s.stations.push(station);
    g.rebuild();
    g.emit('station', { station });
  }
  allows(slot, stops, loop) {
    const stage = this.current;
    if (slot !== stage.slot || !stage.sites || loop || stage.sites.length !== 2) return false;
    return (
      stage.sites.every((s) => stops.includes(s)) &&
      stops.length === ((slot === 0 && this.index === 2) || (slot === 1 && this.index === 6) ? 3 : 2)
    );
  }
  advance() {
    const g = this.game;
    this.index++;
    if (this.index === 2) {
      this.add(2);
      g.passenger(g.station(1), 2);
    }
    if (this.index === 3) {
      this.add(3);
      g.passenger(g.station(2), 3);
    }
    if (this.index === 4) {
      for (let i = 0; i < 4; i++) g.passenger(g.station(0), (i % 2) + 2);
    }
    if (this.index === 5) {
      this.add(4);
      for (let i = 0; i < 10; i++) g.passenger(g.station(4), i % 3);
      g.station(4).pressure = 136;
    }
  }
}
