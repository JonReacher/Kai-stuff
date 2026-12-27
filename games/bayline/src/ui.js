import { icon, mark } from './icons.js';
import { cityById, cities } from './cities.js';
import { modes, weekOf, weekday, shapes } from './growth.js';
import { lineColor, label, theme, labelInk } from './ink.js';

export const action = (id, body, cls = '', attributes = '') =>
  `<button type="button" data-action="${id}" class="${cls}" ${attributes}>${body}</button>`;
export const control = (id, name, title, cls = '', size = 22) =>
  action(id, icon(name, size), 'control ' + cls, `title="${title}" aria-label="${title}"`);
export const row = (id, name, text, suffix = '', cls = '') =>
  action(id, `${icon(name, 23)}<span>${text}</span>${suffix}`, 'row ' + cls);
export const primary = (id, title) => action(id, `<span>${title}</span>${icon('arrow', 25)}`, 'primary');
export const fmt = (n) => Number(n).toLocaleString('en-US');

export function home(store) {
  const { dark, muted } = store.settings;
  const current = store.recent();
  return `<section class="home enter ${current ? 'has-save' : ''}">
    <div class="home-main">
      <div class="brand">${mark}<h1>Bayline</h1></div>
      <div class="home-actions">
        ${current ? primary('resume', 'Continue') : primary('play', 'Play')}
        ${current ? `<p class="resume-note">${cityById(current.city).name} · ${modes[current.mode][0]} · Week ${weekOf(current)}</p>${row('play', 'map', 'New game')}` : ''}
        ${row('daily', 'calendar', 'Daily challenge')}
        ${row('tutorial', 'learn', 'How to play')}
      </div>
    </div>
    <div class="home-utilities">
      ${control('settings', 'settings', 'Settings')}
      ${control('theme', dark ? 'sun' : 'moon', dark ? 'Light theme' : 'Dark theme')}
      ${control('mute', muted ? 'muted' : 'audio', muted ? 'Unmute' : 'Mute')}
    </div>
    </section>`;
}

export const topbar = (back, title, extra = '') =>
  `<header class="bar">${control(back, 'back', 'Go back')}<h2>${title}</h2>${extra || '<i></i>'}</header>`;
const modeIcons = { normal: 'lines', endless: 'loop', extreme: 'lock', creative: 'edit', daily: 'calendar' };
export function atlas(store) {
  return `<section class="page enter">${topbar('home', 'Choose a city', control('settings', 'settings', 'Settings'))}
    <div class="atlas">
      ${cities
        .map((c) => {
          const best = store.high(c.id, 'normal');
          const save = ['normal', 'endless', 'extreme', 'creative'].some((m) => store.current(c.id, m));
          return action(
            'city:' + c.id,
            `<canvas data-city="${c.id}" width="328" height="328"></canvas>
          <span>${c.name}${save ? '<b class="saved-dot"></b>' : ''}</span>
          ${best ? `<small>${icon('medal', 14)} ${fmt(best)}</small>` : ''}`,
            'city'
          );
        })
        .join('')}
    </div>
  </section>`;
}

export function setup(store, city, mode, date) {
  const challenge = mode === 'daily',
    save = store.current(city.id, mode, date);
  const high = store.high(city.id, mode, date);
  const dateString = challenge
    ? new Date(date + 'T00:00:00Z').toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      })
    : '';
  return `<section class="page setup-page enter">
    ${topbar(challenge ? 'home' : 'play', challenge ? 'Daily challenge' : 'New game')}
    <div class="setup">
      <div class="preview">
        <canvas data-city="${city.id}" width="840" height="840"></canvas>
      </div>
      <div class="choices">
        <div class="city-name">
          <p class="eyebrow">${challenge ? dateString : city.country}</p>
          <h2>${city.name}</h2>
          <p class="city-note">${city.note}</p>
        </div>
        ${
          challenge
            ? `<div class="daily-copy"><h3>${icon('calendar')} Today’s network</h3>
          <p>Every attempt today has the same stations and passenger timetable. Normal rules apply.</p>
          <p>The challenge changes at midnight UTC.</p></div>`
            : `<div class="modes" aria-label="Game mode">
            ${Object.entries(modes)
              .filter(([k]) => k !== 'daily')
              .map(([k, [name]]) =>
                action(
                  'mode:' + k,
                  icon(modeIcons[k], 21) + name,
                  k === mode ? 'selected' : '',
                  `aria-pressed="${k === mode}"`
                )
              )
              .join('')}
          </div><p class="mode-note">${modes[mode][1]}</p>`
        }
        <div class="launch">
          ${
            save
              ? `<p class="record">${icon('clock', 18)} Week ${weekOf(save)} · ${fmt(save.score)} delivered</p>
           <div class="paired">${primary('restore', 'Continue')}${action('start', 'New game', 'text-link')}</div>`
              : `<p class="record">${high ? icon('medal', 19) + ' Personal best ' + fmt(high) : ''}</p>${primary('start', challenge ? 'Play challenge' : 'Start game')}`
          }
        </div>
      </div>
    </div>
  </section>`;
}

export function modal(title, body, close = 'close', cls = '') {
  return `<div class="scrim" data-dismiss="${close}"><section role="dialog" aria-modal="true" aria-label="${title}" class="sheet enter ${cls}">
    <header><h2>${title}</h2>${close ? control(close, 'close', 'Close') : ''}</header>${body}
  </section></div>`;
}
const toggle = (id, text, on) =>
  action(id, `<span>${text}</span><i class="switch"></i>`, 'toggle', `role="switch" aria-checked="${on}"`);
function volume(id, text, value) {
  const pct = Math.round(value * 100);
  return `<label class="volume"><span>${text}</span><input type="range" min="0" max="100" step="1" aria-label="${text}" value="${pct}" name="${id}" style="--pct:${pct}%"><output>${pct}%</output></label>`;
}
export function settings(p) {
  return modal(
    'Settings',
    `
    <div class="options">
    ${toggle('theme', 'Dark theme', p.dark)}
    ${toggle('labels', 'Line letters', p.labels)}
    ${toggle('motion', 'Interface animations', p.motion)}
    </div>
    <div class="options">
    ${toggle('mute', 'Mute all', p.muted)}
    ${volume('sound', 'Sounds', p.sound)}
    ${volume('music', 'Music', p.music)}
    </div>
    <div class="foot-actions">${action('help', 'Controls', 'text-link')}
    ${action('close', 'Done', 'pill')}</div>`
  );
}
export function controls() {
  const tip = (name, title, body) =>
    `<li>${icon(name, 22)}<div><strong>${title}</strong><p>${body}</p></div></li>`;
  return modal(
    'Controls',
    `<ul class="help">
    ${tip('lines', 'Build a line', 'Drag through stations or tap two stops. Start at an endpoint to extend it. Finish on the opposite end to make a loop.')}
    ${tip('edit', 'Edit track', 'Drag track onto a station to insert it. Tap a line letter, then a stop to replace or remove it. Hold a station to see all its lines.')}
    ${tip('passengers', 'Deliver riders', 'Each little shape wants a matching station. Lines that share a stop allow transfers.')}
    ${tip('engines', 'Manage trains', 'Drag a spare train to a line, or a carriage to a train. Tap a moving train to manage it.')}
    ${tip('crossings', 'Cross water', 'Bridges and tunnels are placed automatically. Lines on the same stretch share a crossing.')}
    ${tip('hubs', 'Prevent crowding', 'A ninth waiting rider starts a 32-second countdown. An interchange doubles the limit to 16.')}
    ${tip('zoom', 'Explore the city', 'Pan on open land. Pinch or scroll to zoom. Tap the frame icon to fit all stations.')}
    ${tip('play', 'Keyboard', 'Space pauses, F changes speed, Z undoes, M mutes and 0 fits the view. Escape closes a tool or opens the menu.')}
    </ul>`
  );
}
export function confirm(title, body, yes, caption = 'Start over') {
  return modal(
    title,
    `<p class="explain">${body}</p><div class="foot-actions">
    ${action('close', 'Cancel', 'text-link')}${action(yes, caption, 'pill danger')}</div>`
  );
}

import { tools, MAX_CARS } from './simulation.js';
import { capacity, stationLimit, GRACE } from './growth.js';

const stockNames = {
  engines: 'Locomotives',
  cars: 'Carriages',
  crossings: 'Bridges and tunnels',
  hubs: 'Interchanges',
};
export const chip = (slot, dark, city) =>
  `<b class="chip" style="--line:${lineColor(slot, theme(dark), city)};--ltext:${labelInk(slot, dark, city)}">${label(slot)}</b>`;
export function hud(g) {
  return `<div id="game-ui" class="enter">
    <header id="game-top">
      <div class="address">${control('menu', 'menu', 'Pause menu', 'menu-btn', 24)}
        <div><h3>${g.city.name}</h3><p>${g.tutorial ? 'Tutorial' : modes[g.s.mode][0]}</p></div></div>
      <div class="score" title="Passengers delivered">${icon('passengers', 25)}<strong id="score">0</strong></div>
      <div class="time">
        <div class="calendar"><div id="day"></div><small id="week"></small></div>
        <div class="speeds">
          ${control('speed:0', 'pause', 'Pause', '', 18)}${control('speed:1', 'play', 'Normal speed', '', 17)}${control('speed:3', 'fast', 'Fast forward', '', 19)}
        </div>
      </div>
    </header>
    <div id="tip"></div>
    <div id="tray"></div>
    <footer id="game-bottom">
      <div class="equipment" id="equipment"></div>
      <div class="routes" id="routes"></div>
      <div class="view-controls">
        ${g.creative ? control('designer', 'edit', 'Place stations', 'design-btn') : ''}
        ${!g.extreme && !g.tutorial ? control('undo', 'undo', 'Undo edit', 'undo-btn') : ''}
        ${control('zoom-out', 'minus', 'Zoom out', 'zoom-btn')}
        ${control('fit', 'fit', 'Fit network', 'fit-btn')}
        ${control('zoom-in', 'plus', 'Zoom in', 'zoom-btn')}
      </div>
    </footer>
  </div>`;
}

export function rack(g, tool) {
  const stock = g.stock;
  return Object.entries(stockNames)
    .map(([key, title]) =>
      action(
        'stock:' + key,
        `${icon(key, 24)}
    <b>${g.creative ? '∞' : stock[key]}</b>`,
        'stock' + (tool === key ? ' picked' : '') + (!g.creative && !stock[key] ? ' spent' : ''),
        `aria-label="${title}, ${g.creative ? 'unlimited' : stock[key]} available" title="${title}" data-drag="${key}"`
      )
    )
    .join('');
}

export function routes(g, prefs, selected) {
  const slots = g.creative
    ? [...new Set([...g.s.routes.map((l) => l.slot), g.freeSlot])].sort((a, b) => a - b)
    : Array.from({ length: g.s.stock.lines }, (_, index) => index);
  return slots
    .map((slot) => {
      const line = g.route(slot),
        name = (line ? 'Line ' : 'New line ') + label(slot);
      return action(
        'line:' + slot,
        chip(slot, prefs.dark, g.city),
        'route' +
          (line ? ' built' : ' free') +
          (selected === slot ? ' picked' : '') +
          (line && !g.fleet(slot).length ? ' empty' : ''),
        `title="${name}" aria-label="${name}" aria-pressed="${slot === selected}"`
      );
    })
    .join('');
}

export function tip(message, exit = true, extra = '') {
  if (!message) return '';
  return `<div class="hint">${extra}<span>${message}</span>${exit ? control('cancel', 'close', 'Cancel tool', '', 18) : ''}</div>`;
}
const item = (id, text, title, cls = '') =>
  action(id, text, 'mini ' + cls, `aria-label="${title}" title="${title}"`);
const toolBtn = (id, image, title, cls = '') => item(id, icon(image, 20), title, cls);
const count = (n) => n + ' stop' + (n === 1 ? '' : 's');
const trayClose = () => control('cancel', 'close', 'Dismiss', 'tray-close', 19);
const load = (t) => `<span data-load="${t.id}">${t.riders.length}/${capacity(t)}</span>`;
const trainBtn = (t) => item('train:' + t.id, icon('engines', 18) + load(t), 'Manage train ' + (t.id + 1));

export function inspector(g, which, prefs) {
  const dark = prefs.dark,
    city = g.city;
  const { kind, id, slot } = which;
  const line = g.route(slot);
  let head = '',
    tools = '';
  if (kind === 'line' && line) {
    const fleet = g.fleet(slot);
    const stops = line.stops
      .map((s) =>
        item(
          'stop:' + slot + ':' + s,
          icon(g.station(s).type, 19),
          'Edit ' + shapes[g.station(s).type] + ' station',
          'station-btn'
        )
      )
      .join('<i class="link"></i>');
    head = `${chip(slot, dark, city)}<strong>Line ${label(slot)}</strong><small>${count(line.stops.length)}${fleet.length ? '' : ' · No train'}</small>`;
    tools = `<div class="tool-row line-diagram" style="--line:${lineColor(slot, theme(dark), city)}">${stops}
      ${line.loop ? icon('loop', 18) : ''}</div><div class="tool-row">${fleet.map((t) => trainBtn(t)).join('')}
      ${item('engine:' + slot, icon('plus', 14) + icon('engines', 19), 'Assign locomotive')}
      ${!line.loop ? toolBtn('extend:' + slot, 'lines', 'Extend from last station') : ''}
      ${line.stops.length >= 3 && (!line.loop || !g.extreme) ? item('loop:' + slot, icon('loop', 19) + '<span>' + (line.loop ? 'Open' : 'Loop') + '</span>', line.loop ? 'Open loop' : 'Close loop') : ''}
      ${!g.extreme ? toolBtn('delete:' + slot, 'delete', 'Delete line', 'destructive') : ''}</div>`;
  } else if ((kind === 'station' || kind === 'stop') && g.station(id)) {
    const s = g.station(id);
    const served = g.s.routes.filter((l) => l.stops.includes(id));
    head = `${kind === 'stop' ? chip(slot, dark, city) : icon(s.type, 26)}<strong>${shapes[s.type]}</strong><small><span data-waiting="${s.id}">${s.queue.length}</span>/${stationLimit(s)} waiting</small>`;
    if (kind === 'stop' && line) {
      const ends = !line.loop && (line.stops[0] === id || line.stops[line.stops.length - 1] === id);
      tools = `<div class="tool-row">${toolBtn('line:' + slot, 'back', 'Back to line')}
        ${ends ? item('extend:' + slot + ':' + id, 'Extend', 'Extend this end') : ''}
        ${
          !g.extreme
            ? item('replace:' + slot + ':' + id, 'Replace', 'Replace stop') +
              item('omit:' + slot + ':' + id, 'Remove', 'Remove stop', 'destructive')
            : icon('lock', 19)
        }</div>`;
    } else {
      tools = `<div class="tool-row">
        ${served.map((l) => action('stop:' + l.slot + ':' + id, chip(l.slot, dark, city), 'route built', `aria-label="Edit line ${label(l.slot)}"`)).join('')}
        ${item('new:' + id, icon('plus', 16) + ' Line', 'Start new line here')}
        ${s.hub || g.creative || g.stock.hubs ? item('hub:' + id, icon('hubs', 19) + '<span>' + (s.hub ? 'Return' : 'Upgrade') + '</span>', s.hub ? 'Return interchange' : 'Make interchange') : ''}
        ${g.creative ? toolBtn('change:' + id, 'edit', 'Change station') + toolBtn('move-site:' + id, 'move', 'Move station') + toolBtn('erase:' + id, 'delete', 'Remove station', 'destructive') : ''}
      </div>`;
    }
  } else if (kind === 'train' && g.train(id)) {
    const t = g.train(id);
    head = `${chip(t.slot, dark, city)}<strong>Train ${id + 1}</strong><small>${load(t)} aboard</small>`;
    tools = `<div class="tool-row">
       ${toolBtn('line:' + t.slot, 'lines', 'Manage line')}
       ${item('relocate:' + id, icon('move', 17) + ' Move', 'Relocate train')}
       ${t.cars < MAX_CARS ? item('car:' + id, icon('plus', 14) + icon('cars', 19), 'Attach carriage') : ''}
       ${t.cars ? item('detach:' + id, icon('minus', 14) + icon('cars', 19), 'Return carriage') + item('transfer-car:' + id, 'Move car', 'Relocate carriage') : ''}
       ${item('return:' + id, 'Return', 'Return train to depot')}</div>`;
  } else if (kind === 'design') {
    head = `${icon('edit', 21)} <strong>${id == null ? 'Place stations' : 'Change shape'}</strong>`;
    tools = `<div class="tool-row shapes">${shapes.map((name, type) => toolBtn('shape:' + type, type, name, which.type === type ? 'picked' : '')).join('')}</div>
      ${
        id == null
          ? `<div class="tool-row">${item('growth', 'City growth ' + (g.s.growth ? 'on' : 'off'), 'Automatic station growth')}
      ${item('demand', 'Demand ' + (g.s.demand ? 'on' : 'off'), 'Passenger demand')}</div>`
          : ''
      }`;
  } else return '';
  return `<div class="inspector enter"><header>${head}${trayClose()}</header>${tools}</div>`;
}

export function pause(g, store) {
  return modal(
    'Paused',
    `
    <p class="summary">${g.city.name} · ${modes[g.s.mode][0]} · Week ${g.week}</p>
    <div class="menu-list">
      ${row('close', 'play', 'Resume')}
      ${row('settings', 'settings', 'Settings')}
      ${row('help', 'help', 'Controls')}
      ${row('restart', 'loop', 'Restart')}
      ${row('home', 'home', store.working ? 'Save and exit' : 'Exit to title')}
    </div>`
  );
}
export function award(g) {
  const { week, score, options } = g.s.award;
  return modal(
    'Week ' + week + ' complete',
    `
    <p class="summary">${fmt(score)} passenger${score === 1 ? '' : 's'} delivered this week</p>
    <div class="bonus">${icon('engines', 28)}<b>+1 locomotive</b></div>
    <h4>Choose an upgrade</h4>
    ${options
      .map(({ key, amount }, index) => {
        const [name, desc] = tools[key];
        const copy =
          key === 'cars'
            ? 'Six extra seats per carriage.'
            : key === 'crossings'
              ? 'Build bridges or tunnels over water.'
              : desc;
        return action(
          'choose:' + index,
          `${icon(key, 29)}<span>${amount} ${name.toLowerCase()}${amount > 1 ? 's' : ''}<small>${copy}</small></span>${icon('next', 18)}`,
          'award-opt'
        );
      })
      .join('')}`,
    '',
    'week-end'
  );
}
export function result(g, high) {
  const s = g.s;
  const stat = (name, value) => `<div><b>${fmt(value)}</b><small>${name}</small></div>`;
  return modal(
    'Service ended',
    `
    <p class="summary">${g.city.name} · ${weekday[g.day]}, week ${g.week}</p>
    <div class="final-count">${fmt(s.score)}</div><p class="eyebrow">Passengers delivered</p>
    <p class="explain">A ${shapes[g.station(s.failed).type].toLowerCase()} station stayed overcrowded for ${GRACE} seconds.</p>
    <div class="stats">${stat('Best', high)}${stat('Stations', s.stations.length)}${stat('Transfers', s.transfers)}</div>
    <div class="foot-actions">${action('home', 'Main menu', 'text-link')}${primary('retry', 'Try again')}</div>`,
    '',
    'result'
  );
}
