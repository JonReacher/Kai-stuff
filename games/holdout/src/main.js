import { icon } from './icons.js'
const $ = (s) => document.getElementById(s)
document
  .querySelectorAll('[data-icon]')
  .forEach((el) => el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon)))
$('audio').innerHTML = icon('audio')
function distress() {
  const c = document.createElement('canvas')
  c.width = 1110
  c.height = 325
  const ctx = c.getContext('2d', { willReadFrequently: true })
  ctx.fillRect(0, 0, 1110, 325)
  ctx.globalCompositeOperation = 'destination-out'
  for (let i = 0; i < 19900; i++) {
    ctx.globalAlpha = Math.random() * 0.83
    const r = Math.random() ** 6 * 2.9 + 0.53
    ctx.fillRect(Math.random() * 1110, Math.random() * 325, r, 0.4 + Math.random() * r)
  }
  document.querySelector('h1').style.mask = 'url(' + c.toDataURL() + ') 0 0 / 100% 100%'
}
distress()

import { T, lights, release } from './mesh.js'
import { classes, guns, defaults, tune, optics, muzzles, grips } from './arsenal.js'
import { buildGun, teams } from './models.js'
import { Game } from './game.js'
import * as sound from './sound.js'
const panel = $('panel'),
  overlay = $('overlay')
let result = false,
  game,
  renderer,
  screen = 'home',
  origin = 'home',
  returnTo = 'home',
  preview,
  stamp = 0,
  toastTimer,
  dragging = false
const storage = 'holdout-v1'
const prefs = {
  quality: 'Auto',
  volume: 55,
  muted: false,
  sensitivity: 1,
  fov: 72,
  tags: true,
  metrics: false,
}
const kit = [0, guns.findIndex((g) => g.pistol)].map((id) => ({ id, parts: defaults(guns[id]) }))
try {
  const saved = JSON.parse(localStorage.getItem(storage))
  if (saved) {
    Object.assign(prefs, saved.prefs)
    if (saved.kit?.length === 2 && saved.kit.every((k) => guns[k.id])) kit.splice(0, 2, ...saved.kit)
  }
} catch {}
function save() {
  try {
    localStorage.setItem(storage, JSON.stringify({ kit, prefs }))
  } catch {}
}
function audio() {
  sound.volume(prefs.muted ? 0 : prefs.volume / 100)
  const btn = $('audio')
  btn.innerHTML = icon(prefs.muted ? 'mute' : 'audio')
  btn.title = prefs.muted ? 'Enable sound' : 'Mute sound'
  btn.setAttribute('aria-label', btn.title)
}
audio()
function toast(msg, time = 2400) {
  clearTimeout(toastTimer)
  $('message').textContent = msg
  toastTimer = setTimeout(() => ($('message').textContent = ''), time)
}
function initRenderer() {
  if (renderer) return true
  try {
    renderer = new T.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', alpha: true })
    renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault()
      if (game?.active) pause()
      toast('Graphics interrupted. Reload to restart.', 7000)
    })
    return true
  } catch {
    toast('WebGL 2 is unavailable. Enable graphics acceleration or use a WebGL 2 browser.', 7600)
    return false
  }
}
function closePreview() {
  if (!preview) return
  if (preview.root) release(preview.root)
  preview = null
  dragging = false
  if (game) {
    $('scene').append(renderer.domElement)
    game.resize()
    if (origin !== 'home') game.render()
  } else renderer.domElement.remove()
}
function resetScreen() {
  closePreview()
  panel.oninput = null
  overlay.hidden = true
  panel.innerHTML = ''
  panel.className = ''
}
function home() {
  if (game) {
    game.pause()
    game.clear()
  }
  document.exitPointerLock?.()
  resetScreen()
  screen = 'home'
  $('hud').hidden = true
  $('home').hidden = false
  $('scene').hidden = true
}
function lock() {
  if (!document.pointerLockElement) {
    try {
      renderer.domElement.requestPointerLock?.()?.catch(() => {})
    } catch {}
  }
}
function resume() {
  resetScreen()
  screen = 'play'
  $('hud').hidden = false
  $('home').hidden = true
  $('scene').hidden = false
  $('scene').append(renderer.domElement)
  game.resize()
  game.active = true
  stamp = performance.now()
  game.hud()
  lock()
}
function start(mode) {
  if (!initRenderer()) return
  resetScreen()
  if (!game) game = new Game(renderer, prefs, finish)
  game.start(mode, kit)
  resume()
}
const btn = (act, label, cls = '') =>
  '<button class="btn ' + cls + '" data-act="' + act + '">' + label + '</button>'
const sub = (page, label) => '<button data-page="' + page + '">' + label + '</button>'
const pair = (label, value) => '<div class="pair"><span>' + label + '</span>' + value + '</div>'
const options = (arr, v) =>
  arr
    .map(
      (label, i) => '<option value="' + i + '" ' + (i === v ? 'selected' : '') + '>' + label + '</option>',
    )
    .join('')
const toggle = (key, label, on) =>
  '<label class="pair">' +
  label +
  '<input type="checkbox" id="' +
  key +
  '" ' +
  (on ? 'checked' : '') +
  '></label>'
function dialog(name, title, desc, content, wide = false, closable = true) {
  if (game?.active) {
    game.pause()
    document.exitPointerLock?.()
  }
  resetScreen()
  screen = name
  overlay.hidden = false
  panel.className = wide ? 'wide' : ''
  panel.innerHTML =
    '<header><div><div class="eyebrow"><i class="slashes"></i>' +
    desc +
    '</div><h2>' +
    title +
    '</h2></div>' +
    (closable
      ? '<button class="icon" data-act="back" title="Back · Esc" aria-label="Back">' +
        icon('close') +
        '</button>'
      : '') +
    '</header>' +
    content
  panel.scrollTop = 0
}
function pause() {
  dialog(
    'pause',
    'Paused',
    game.mode + ' / Cedar Ridge',
    '<div class="stack">' +
      btn('resume', icon('play') + 'Resume', 'primary') +
      (game.sandbox ? sub('spawn', 'Spawn NPCs') : '') +
      sub('armory', 'Armory') +
      sub('health', 'Injury report') +
      sub('controls', 'Controls') +
      sub('settings', 'Settings') +
      btn('home', 'Main menu') +
      '</div>',
    false,
  )
}
function finish(win) {
  result = win
  const s = game.stats
  dialog(
    'end',
    win ? 'House secured' : 'Defender down',
    game.mode + ' / After action',
    '<div class="section">' +
      pair(
        'Waves cleared',
        win ? 5 : game.sandbox ? '—' : Math.max(0, s.wave - (game.intermission > 0 ? 0 : 1)),
      ) +
      pair('Hostiles stopped', s.kills) +
      pair('Shots fired', s.shots) +
      pair('Projectile hits', s.hits) +
      '</div><div class="stack">' +
      btn('restart', 'Play again', 'primary') +
      sub('health', 'Injury report') +
      btn('home', 'Main menu') +
      '</div>',
    false,
    false,
  )
}
function back() {
  if (screen === 'pause') return resume()
  if (screen === 'end') return home()
  if (returnTo === 'pause') pause()
  else if (returnTo === 'play') resume()
  else if (returnTo === 'end') finish(result)
  else home()
}
function settings() {
  const q = ['Auto', 'Low', 'Medium', 'High']
  const range = (id, label, min, max, step) =>
    '<label class="pair">' +
    label +
    '<div class="row"><span id="' +
    id +
    'Val">' +
    prefs[id] +
    '</span><input id="' +
    id +
    '" type="range" min="' +
    min +
    '" max="' +
    max +
    '" step="' +
    step +
    '" value="' +
    prefs[id] +
    '"></div></label>'
  dialog(
    'settings',
    'Settings',
    'Holdout / Options',
    pair(
      'Render quality',
      '<select aria-label="Render quality" id="quality">' +
        options(q, q.indexOf(prefs.quality)) +
        '</select>',
    ) +
      '<p>Auto adjusts resolution to keep up with your device.</p>' +
      range('fov', 'Field of view', 58, 94, 1) +
      range('sensitivity', 'Sensitivity', 0.2, 2.5, 0.1) +
      range('volume', 'Volume', 0, 100, 1) +
      toggle('muted', 'Mute sound', prefs.muted) +
      toggle('tags', 'NPC labels', prefs.tags) +
      toggle('metrics', 'Frame rate and render scale', prefs.metrics) +
      '<div class="stack section">' +
      btn('back', 'Done', 'primary') +
      '</div>',
  )
  panel.oninput = (e) => {
    const o = e.target
    if (o.id === 'quality') prefs.quality = q[o.value]
    else if (o.type === 'checkbox') prefs[o.id] = o.checked
    else {
      prefs[o.id] = +o.value
      $(o.id + 'Val').textContent = o.value
      if (o.id === 'volume') {
        prefs.muted = false
        $('muted').checked = false
      }
    }
    audio()
    save()
  }
}
function controls() {
  const actions = [
    ['Move', 'W A S D'],
    ['Look', 'Mouse / arrows'],
    ['Fire', 'Left click'],
    ['Aim down sights', 'Right click'],
    ['Reload', 'R'],
    ['Fire selector', 'V'],
    ['Primary / sidearm', '1 / 2'],
    ['Shotgun shells', 'X'],
    ['Inspect weapon', 'Hold I'],
    ['Switch weapon', 'Wheel'],
    ['Sprint / steady aim', 'Shift'],
    ['Toggle crouch', 'C'],
    ['Use medical kit', 'K'],
    ['Injury report', 'H'],
    ['Open armory', 'B'],
    ['Sandbox NPCs', 'N'],
    ['Quick spawn in sandbox', 'F / G / J'],
    ['Pause / back', 'Esc / P'],
  ]
  dialog(
    'controls',
    'Controls',
    'Keyboard & mouse',
    '<div class="grid">' +
      actions.map(([k, v]) => pair(k, '<kbd>' + v + '</kbd>')).join('') +
      '</div><p class="section">Hold right click and Shift to steady your aim. In sandbox, F spawns a friendly, G a neutral, and J a hostile. Press N to change spawn distance and simulation settings.</p>' +
      btn('back', icon('back') + 'Back'),
    true,
  )
}
const spawnPrefs = { team: 'Hostile', count: 1, range: 6, armor: false }
function spawn(team = spawnPrefs.team, count = spawnPrefs.count) {
  const n = game.spawn(team, count, spawnPrefs.range, spawnPrefs.armor)
  game.notify(n ? n + ' ' + team + ' spawned' : 'No free slots', 1.3)
}
function spawnPanel() {
  const teamsUI = Object.keys(teams)
    .map(
      (t) =>
        '<button data-team="' +
        t +
        '" class="' +
        (spawnPrefs.team === t ? 'selected' : '') +
        '">' +
        t +
        '</button>',
    )
    .join('')
  dialog(
    'spawn',
    'Spawn NPCs',
    'Sandbox / ' + game.npcs.filter((n) => n.b.hp > 0).length + ' of 24 active',
    '<div class="flex" id="teams">' +
      teamsUI +
      '</div><p class="section" id="role"></p>' +
      pair(
        'Group size',
        '<select id="count" aria-label="Group size">' +
          [1, 2, 3, 4, 5, 6]
            .map((v) => '<option ' + (spawnPrefs.count === v ? 'selected' : '') + '>' + v + '</option>')
            .join('') +
          '</select>',
      ) +
      pair(
        'Distance ahead',
        '<select id="range" aria-label="Distance ahead">' +
          [3, 6, 10, 15]
            .map(
              (v) =>
                '<option value="' +
                v +
                '" ' +
                (spawnPrefs.range === v ? 'selected' : '') +
                '>' +
                v +
                ' m</option>',
            )
            .join('') +
          '</select>',
      ) +
      toggle('armorSpawn', 'NPC armor', spawnPrefs.armor) +
      toggle('frozen', 'Freeze NPCs', game.frozen) +
      toggle('safe', 'Invulnerable player', game.safe) +
      toggle('supply', 'Infinite reserves', game.supply) +
      '<div class="flex section">' +
      btn('clear', 'Clear NPCs') +
      btn('place', 'Spawn & resume', 'primary') +
      '</div>',
  )
  function description() {
    $('role').textContent = {
      Friendly: 'Follows you and engages hostiles.',
      Neutral: 'Unarmed. Wanders and runs from nearby gunfire.',
      Hostile: 'Seeks out and fires on you and your allies.',
    }[spawnPrefs.team]
  }
  description()
  $('teams').onclick = (e) => {
    if (!e.target.dataset.team) return
    spawnPrefs.team = e.target.dataset.team
    for (const b of $('teams').children) b.classList.toggle('selected', b === e.target)
    description()
  }
  panel.oninput = () => {
    for (const k of ['count', 'range']) spawnPrefs[k] = +$(k).value
    for (const k of ['frozen', 'safe', 'supply']) game[k] = $(k).checked
    spawnPrefs.armor = $('armorSpawn').checked
  }
}
const fact = (k, v) => '<div class="fact"><small>' + k + '</small><b>' + v + '</b></div>'
function health() {
  const report = (a, title) => {
    if (!a)
      return '<div><h3>Last target</h3><p class="section">Hit an NPC to inspect its injuries here.</p></div>'
    const b = a.b
    const log = b.log
      .slice(0, 5)
      .map(
        (e) =>
          '<div class="section"><h4>' +
          e.zone +
          ' · −' +
          e.damage +
          ' HP</h4><p>' +
          (e.affected.join(', ') || 'Soft tissue') +
          (e.absorbed ? ' · Armor absorbed ' + e.absorbed : '') +
          '</p></div>',
      )
      .join('')
    const injuries = [...b.wounds.values()]
      .map((w) => pair(w.name, '<small class="orange">' + w.status + '</small>'))
      .join('')
    return (
      '<div><h3>' +
      title +
      (b.hp <= 0 ? ' · Down' : '') +
      '</h3><div class="facts">' +
      fact('Health', Math.ceil(b.hp)) +
      fact('Blood', Math.ceil(b.blood) + '%') +
      fact('Bleed', b.bleed.toFixed(1) + '/s') +
      fact('Armor', Math.ceil(b.armor)) +
      '</div>' +
      '<div class="hits">' +
      (injuries || '<p>No recorded internal injuries.</p>') +
      log +
      '</div>' +
      '<div class="facts">' +
      fact('Mobility', Math.round((1 - b.leg * 0.68) * 100) + '%') +
      fact('Arm injury', Math.round(b.arm * 100) + '%') +
      fact('Lung injury', Math.round(b.lung * 100) + '%') +
      '</div></div>'
    )
  }
  dialog(
    'health',
    'Injury report',
    'Trauma / ' + game.mode,
    '<div class="split">' +
      report(game.player, 'Defender') +
      report(game.lastTarget, game.lastTarget?.team + ' · Last hit') +
      '</div><p class="section">K uses a medical kit to stop bleeding, restore health and stabilize fractures. Severe blood loss can bring you down even with health remaining.</p>' +
      btn('back', icon('back') + 'Back'),
    true,
  )
}
let selected, parts
function drawPreview() {
  const p = preview
  if (!p) return
  const el = $('preview'),
    w = el.clientWidth,
    h = el.clientHeight
  if (!w || !h) return
  if (p.w !== w || p.h !== h) {
    p.w = w
    p.h = h
    renderer.setPixelRatio(Math.min(1.6, devicePixelRatio))
    renderer.setSize(w, h)
  }
  const c = p.camera,
    ratio = w / h
  const r = Math.max(p.size.x / ratio, p.size.y) * 0.63
  Object.assign(c, { left: -r * ratio, right: r * ratio, top: r, bottom: -r })
  c.updateProjectionMatrix()
  p.root.rotation.y = p.rotation
  renderer.autoClear = true
  renderer.setClearColor(0x000000, 0)
  renderer.render(p.scene, c)
}
function showModel() {
  if (!preview) return
  const p = preview
  if (p.root) release(p.root)
  const g = tune(guns[selected], parts),
    m = buildGun(g)
  p.root = new T.Group()
  p.root.add(m.root)
  p.root.rotation.y = Math.PI * 0.5
  const bounds = new T.Box3().setFromObject(m.root)
  m.root.position.copy(bounds.getCenter(new T.Vector3())).negate()
  p.root.rotation.x = 0.13
  p.root.rotation.z = -0.042
  p.scene.add(p.root)
  p.size = new T.Box3().setFromObject(p.root).getSize(new T.Vector3())
  p.rotation = Math.PI * 0.5 - 0.2
  drawPreview()
}
function info() {
  const g = tune(guns[selected], parts)
  $('specs').innerHTML =
    '<div class="facts">' +
    fact('Impact', g.pellets > 1 ? g.pellets + ' × ' + g.power : g.power) +
    fact('Penetration', g.pen.toFixed(2)) +
    fact('Dispersion', g.spread.toFixed(2) + '°') +
    fact('Side kick', g.side.toFixed(2) + '°') +
    fact('Zoom', g.zoom + '×') +
    '</div>'
  $('facts').innerHTML =
    fact('Caliber', g.ammo) +
    fact('Magazine', g.cap) +
    fact('RPM', g.rpm) +
    fact('Recoil', g.kick.toFixed(2) + '°') +
    fact('ADS', Math.round(g.ads * 1000) + ' ms')
  $('detail').textContent =
    g.modes.join(' / ') +
    '   ·   ' +
    Math.round(g.speed) +
    ' m/s   ·   ' +
    g.reload +
    ' s ' +
    (g.shells ? 'per shell' : 'reload')
  showModel()
}
function pick(id) {
  selected = id
  const g = guns[id],
    slot = +g.pistol
  parts = { ...(kit[slot].id === id ? kit[slot].parts : defaults(g)) }
  for (const b of $('weapons').children) b.classList.toggle('selected', +b.dataset.id === id)
  $('parts').innerHTML = [
    ['optic', optics],
    ['muzzle', muzzles],
    ['grip', grips],
  ]
    .map(
      ([k, list]) =>
        '<label>' +
        k +
        '<select id="' +
        k +
        '" ' +
        (g.pistol && k === 'grip' ? 'disabled' : '') +
        '>' +
        options(list, parts[k]) +
        '</select></label>',
    )
    .join('')
  $('equip').textContent = 'Equip ' + (slot ? 'sidearm' : 'primary')
  $('title').textContent = g.name
  info()
}
function category(cat, initial) {
  const list = guns.map((g, i) => ({ ...g, i })).filter((g) => g.cat === cat)
  $('weapons').innerHTML = list
    .map(
      (g) =>
        '<button data-id="' +
        g.i +
        '">' +
        g.name +
        (kit.some((e) => e.id === g.i) ? icon('check') : '') +
        '</button>',
    )
    .join('')
  for (const b of $('categories').children) b.classList.toggle('selected', +b.dataset.cat === cat)
  pick(initial ?? list.find((g) => kit.some((k) => k.id === g.i))?.i ?? list[0].i)
  $('weapons').scrollTop = 0
  $('weapons').querySelector('.selected').scrollIntoView({ block: 'nearest' })
}
function armory() {
  const id = origin === 'home' ? kit[0].id : game.w.id
  dialog(
    'armory',
    'Armory',
    guns.length + ' weapons / Loadout',
    '<div class="flex" id="categories">' +
      classes.map((c, i) => '<button data-cat="' + i + '">' + c + '</button>').join('') +
      '</div><div class="arm"><div id="weapons"></div><div><div class="pair" style="border:0;padding-top:0"><h3 id="title"></h3><span class="note" id="detail"></span></div><div id="preview"></div><div class="facts" id="facts"></div><div id="parts" class="parts"></div><div id="specs" hidden></div><div class="row end"><div><p>' +
      kit.map((k) => guns[k.id].name).join('  /  ') +
      '</p><button id="toggleSpecs" aria-expanded="false">+ Ballistics</button></div><button id="equip" class="btn primary" data-act="equip"></button></div></div></div>',
    true,
  )
  if (initRenderer()) {
    preview = { scene: new T.Scene(), camera: new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 10) }
    lights(preview.scene, 4.5)
    preview.scene.add(new T.AmbientLight(0xffffff, 2.55))
    preview.camera.position.z = 3
    $('preview').append(renderer.domElement)
    $('preview').onpointerdown = (e) => {
      dragging = true
      e.target.setPointerCapture(e.pointerId)
    }
    $('preview').onpointermove = (e) => {
      if (dragging) {
        preview.rotation += e.movementX * 0.011
        drawPreview()
      }
    }
    $('preview').onlostpointercapture = () => (dragging = false)
  } else $('preview').textContent = 'WebGL 2 required'
  $('categories').onclick = (e) => {
    if (e.target.dataset.cat) category(+e.target.dataset.cat)
  }
  $('weapons').onclick = (e) => {
    const b = e.target.closest('button')
    if (b) pick(+b.dataset.id)
  }
  $('toggleSpecs').onclick = (e) => {
    const specs = $('specs')
    specs.hidden = !specs.hidden
    e.target.setAttribute('aria-expanded', String(!specs.hidden))
    e.target.textContent = (specs.hidden ? '+' : '−') + ' Ballistics'
    if (!specs.hidden) $('equip').scrollIntoView({ block: 'nearest' })
  }
  $('parts').oninput = (e) => {
    parts[e.target.id] = +e.target.value
    info()
  }
  category(guns[id].cat, id)
}
function openPage(page) {
  returnTo = screen
  origin = screen === 'home' ? 'home' : 'play'
  ;({ settings, controls, armory, spawn: spawnPanel, health })[page]()
}
const commands = {
  back,
  resume,
  home,
  restart: () => start(game.mode),
  equip: () => {
    const g = guns[selected]
    kit[+g.pistol] = { id: selected, parts: { ...parts } }
    save()
    if (origin !== 'home') game.equip(selected, parts)
    back()
    toast(g.name + ' equipped', 1300)
  },
  clear: () => {
    game.clearNPCs()
    spawnPanel()
  },
  place: () => {
    spawn()
    resume()
  },
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('button')
  if (!b) return
  sound.unlock()
  audio()
  sound.click()
  if (b.id === 'full') {
    if (document.fullscreenElement) document.exitFullscreen()
    else
      document.documentElement
        .requestFullscreen?.()
        .catch(() => toast('Fullscreen unavailable in this browser'))
  }
  if (b.id === 'audio') {
    prefs.muted = !prefs.muted
    audio()
    save()
  }
  const { page, act, mode } = b.dataset
  if (page) openPage(page)
  if (act) commands[act]()
  if (mode) start(mode)
})
document.addEventListener('pointerlockchange', () => {
  if (!document.pointerLockElement && game?.active) pause()
})
document.addEventListener('keydown', (e) => {
  const k = e.code
  if (screen !== 'play') {
    if (k === 'Escape' && screen !== 'home' && !e.repeat) back()
    if (
      !e.repeat &&
      ((screen === 'spawn' && k === 'KeyN') ||
        (screen === 'armory' && k === 'KeyB') ||
        (screen === 'health' && k === 'KeyH') ||
        (screen === 'pause' && k === 'KeyP'))
    )
      back()
    return
  }
  if (e.ctrlKey && !['ControlLeft', 'KeyW', 'KeyA', 'KeyD', 'KeyS'].includes(k)) return
  e.preventDefault()
  if (e.repeat) return
  game.keys[k] = true
  if (k === 'Escape' || k === 'KeyP') return pause()
  if (k === 'KeyB') return openPage('armory')
  if (k === 'KeyH') return openPage('health')
  if (game.sandbox) {
    if (k === 'KeyN') return openPage('spawn')
    const t = { KeyF: 'Friendly', KeyG: 'Neutral', KeyJ: 'Hostile' }[k]
    if (t) return spawn(t, 1)
  }
  game.key(k)
})
document.addEventListener('keyup', (e) => {
  if (game) game.keys[e.code] = false
})
document.addEventListener('mousemove', (e) => {
  if (game?.active) game.look(e.movementX, e.movementY)
})
document.addEventListener('mousedown', (e) => {
  if (!game?.active) return
  lock()
  if (e.button === 0) game.trigger(true)
  if (e.button === 2) game.aiming = true
})
document.addEventListener('mouseup', (e) => {
  if (!game?.active) return
  if (e.button === 0) game.trigger(false)
  if (e.button === 2) game.aiming = false
})
document.addEventListener('contextmenu', (e) => e.preventDefault())
document.addEventListener('wheel', (e) => {
  if (game?.active && !game.w.delay) game.switch(1 - game.slot)
})
window.addEventListener('resize', () => {
  if (preview) drawPreview()
  else if (game) game.resize()
})
window.addEventListener('blur', () => {
  if (game?.active) pause()
})
function frame(now) {
  requestAnimationFrame(frame)
  if (!game?.active) return
  const elapsed = Math.max(0, (now - stamp) / 1000)
  stamp = now
  const k = game.keys
  if (k.ArrowRight || k.ArrowLeft || k.ArrowUp || k.ArrowDown)
    game.look(
      (!!k.ArrowRight - !!k.ArrowLeft) * elapsed * 960,
      (!!k.ArrowDown - !!k.ArrowUp) * elapsed * 650,
    )
  game.frame(elapsed)
}
requestAnimationFrame(frame)
