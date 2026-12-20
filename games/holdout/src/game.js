import { T, lights, box, mesh, cyl, release } from './mesh.js'
import { makeWorld } from './world.js'
import { blocks, move, nearest, path, raycast } from './navigation.js'
import { buildGun, buildNPC, teams } from './models.js'
import { body, trace, wound, vitals, treat } from './trauma.js'
import { guns, tune, weapon, reload, advance, consume, defaults } from './arsenal.js'
import * as sound from './sound.js'
const V = T.Vector3,
  $ = (id) => document.getElementById(id)
const clamp = (n, max = 1, min = 0) => Math.min(max, Math.max(min, n))
const rnd = () => Math.random() * 2 - 1
const smooth = (x, target, k, dt) => T.MathUtils.lerp(x, target, 1 - Math.exp(-k * dt))
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const normAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a))
const down = (a) => a.b.hp <= 0
const basic = (color) => new T.MeshBasicMaterial({ color })

const npcAmmo = [0, 16, 2, 1].map((id) => tune(guns[id], defaults(guns[id])))
const text = (id, v) => {
  const el = $(id)
  if (el.textContent !== String(v)) el.textContent = v
}
function flame(parent, tex) {
  const material = new T.SpriteMaterial({
    map: tex,
    color: 0xffbb4f,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  const o = new T.Sprite(material)
  parent.add(o)
  o.visible = false
  return o
}
function disposeActor(n) {
  n.tag.remove()
  n.flash.material.dispose()
  release(n.model.root)
  n.shadow.removeFromParent()
}
function recoilKick(w, g, p) {
  // Oscillating sideways component changes with the design and magazine position.
  const t = w.chain,
    amount =
      (1 + 0.58 * p.arm) * (1 - 0.28 * p.crouch) * (1 - 0.23 * p.ads) * (0.94 + Math.min(t, 8) * 0.03)
  const x = (Math.sin(t * 0.69 + w.id * 0.83) + rnd() * 0.54) * g.side * amount
  const y = g.kick * amount * (1 + 0.09 * rnd())
  return [(x * Math.PI) / 180, (y * Math.PI) / 180]
}
export class Game {
  constructor(renderer, settings, finish) {
    this.settings = settings
    this.finish = finish
    this.renderer = renderer
    this.world = new T.Scene()
    this.soft = makeWorld(this.world)
    this.camera = new T.PerspectiveCamera(72, 1, 0.042, 104)
    this.hands = new T.Scene()
    this.eye = new T.PerspectiveCamera(57, 1, 0.008, 4)
    lights(this.hands, 2.45)
    this.flash = flame(this.hands, this.soft)
    this.flashLight = new T.PointLight(0xffaf5e, 0, 1.5)
    this.hands.add(this.flashLight)
    this.casing = cyl(new T.Group(), 0xcaa468, 0, 0, 0, 0.006, 0.027, 'y', 8)
    this.shadow = mesh(
      new T.Group(),
      new T.PlaneGeometry(1.55, 1.1),
      new T.MeshBasicMaterial({
        map: this.soft,
        color: 0x040811,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      }),
      0,
      0,
      0,
    )
    this.shadow.rotation.x = -Math.PI / 2
    this.mark = box(new T.Group(), basic(0x201c17), 0, 0, 0, 0.035, 0.035, 0.035)
    this.tracer = box(new T.Group(), basic(0xffdd95), 0, 0, 0, 0.008, 0.008, 1)
    this.npcs = []
    this.effects = []
    this.particles = []
    this.holes = []
    this.adaptive = 0.92
    this.active = false
    this.fps = 0
    this.frameTime = 0
    this.frames = 0
  }
  resize() {
    const w = innerWidth,
      h = innerHeight
    const quality = this.settings.quality
    const scale =
      quality === 'Auto' ? this.adaptive : quality === 'Low' ? 0.62 : quality === 'Medium' ? 0.84 : 1
    this.renderer.setPixelRatio(Math.min(1, Math.sqrt(1950000 / (w * h))) * scale)
    this.renderer.setSize(w, h)
    for (const c of [this.camera, this.eye]) {
      c.aspect = w / h
      c.updateProjectionMatrix()
    }
  }
  start(mode, kit) {
    this.clear()
    this.mode = mode
    this.sandbox = mode === 'Sandbox'
    this.supply = this.sandbox
    this.safe = this.sandbox
    this.frozen = false
    this.player = { x: 0, z: 1.1, height: 1, angle: Math.PI, b: body(100, 75), team: 'Friendly' }
    this.yaw = 0
    this.pitch = -0.038
    this.clock = 0
    this.bob = 0
    this.vel = 0
    this.crouch = 0
    this.ads = 0
    this.stats = { hits: 0, shots: 0, kills: 0, wave: 0 }
    this.mx = 0
    this.my = 0
    this.rx = 0
    this.ry = 0
    this.kick = 0
    this.roll = 0
    this.medkits = 3
    this.heal = 0
    this.inspect = 0
    this.hitTime = 0
    this.feedTime = 0
    this.hurtTime = 0
    this.hurtDir = 0
    this.stepTime = 0
    this.stamina = 100
    this.wind = false
    this.intermission = this.sandbox ? 0 : 4
    this.lastTarget = null
    this.noticeTime = 0
    this.uiClock = 0
    this.spawnID = 0
    this.frameTime = this.frames = 0
    this.keys = {}
    this.aiming = this.firing = false
    this.tap = 0
    this.slots = kit.map(({ id, parts }) => weapon(id, { ...parts }))
    this.switch(0)
    this.resize()
    text('feed', '')
    $('shortcuts').innerHTML =
      (this.sandbox ? '<span><kbd>N</kbd> Spawn NPC</span>' : '') +
      '<span><kbd>B</kbd> Armory</span><span><kbd>H</kbd> Injuries</span><span><kbd>Esc</kbd> Pause</span>'
    if (this.sandbox) this.notify('N  /  Spawn NPCs', 3.3)
    this.camera.position.set(0, 1.62, 1.1)
    this.view(0.001)
    this.hud()
  }
  clear() {
    this.clearNPCs()
    this.particles = []
    for (const o of this.effects) o.mesh.removeFromParent()
    for (const o of this.holes) o.removeFromParent()
    this.effects = []
    this.holes = []
  }
  clearNPCs() {
    this.npcs.forEach(disposeActor)
    this.npcs = []
    this.lastTarget = null
  }
  get w() {
    return this.slots[this.slot]
  }
  switch(slot) {
    this.slot = slot
    const w = this.w
    this.g = tune(guns[w.id], w.parts, w.slug)
    if (this.model) release(this.model.root)
    this.model = buildGun(this.g, true)
    this.hands.add(this.model.root)
    w.delay = 0.24
    this.kick = this.ads = 0
    this.tap = 0
    for (const other of this.slots) {
      other.reload = 0
      other.burst = 0
    }
    sound.clack()
  }
  equip(id, parts) {
    const slot = guns[id].pistol ? 1 : 0
    this.slots[slot] = weapon(id, { ...parts })
    this.switch(slot)
  }
  notify(msg, time = 1.5) {
    this.noticeTime = time
    text('notice', msg)
  }
  key(code) {
    const w = this.w
    if (code === 'Digit1' || code === 'Digit2') this.switch(code === 'Digit1' ? 0 : 1)
    if (code === 'KeyR' && !this.heal && reload(w)) sound.clack()
    if (code === 'KeyV') {
      const modes = this.g.modes
      w.mode = modes[(modes.indexOf(w.mode) + 1) % modes.length]
      w.burst = 0
      this.notify(w.mode.toUpperCase() + (modes.length === 1 ? ' ONLY' : ''), 0.78)
      sound.click()
    }
    if (code === 'KeyX' && this.g.cat === 2 && !w.reload && !this.heal) {
      w.slug = !w.slug
      this.g = tune(guns[w.id], w.parts, w.slug)
      this.notify(w.slug ? 'Switching to slugs' : 'Switching to buckshot', 1.2)
      w.delay = 0.94
      sound.clack()
    }
    if (code === 'KeyC') this.keys.crouching = !this.keys.crouching
    if (code === 'KeyK' && !this.heal) {
      if (!this.medkits && !this.sandbox) return this.notify('No med kits')
      if (this.player.b.hp >= 100 && this.player.b.bleed === 0) return this.notify('No treatment needed')
      w.reload = 0
      w.burst = 0
      this.heal = 2.3
      this.tap = 0
    }
  }
  look(dx, dy) {
    const factor = (this.settings.sensitivity * 0.002) / (1 + (this.g.zoom - 1) * this.ads)
    this.yaw -= dx * factor
    this.pitch = clamp(this.pitch - dy * factor, 1.44, -1.44)
    this.mx = clamp(this.mx - dx * 0.00013, 0.07, -0.07)
    this.my = clamp(this.my + dy * 0.00013, 0.06, -0.06)
  }
  trigger(down) {
    this.firing = down
    if (down) {
      this.tap = Math.max(0.16, this.w.delay + 0.025)
      if (!this.w.mag && !this.w.reload) sound.click()
    }
  }
  pause() {
    this.active = false
    this.keys = {}
    this.firing = this.aiming = false
    this.tap = 0
    this.w.burst = 0
  }
  spawn(team, count = 1, range = 6, armor = false, entry = null) {
    let placed = 0
    for (let i = 0; i < count; i++) {
      if (this.npcs.filter((n) => !down(n)).length >= 24) break
      const p = this.player,
        a = this.yaw,
        dx = (i - (count - 1) / 2) * 1.34
      const start = entry || {
        x: p.x - Math.sin(a) * range + Math.cos(a) * dx,
        z: p.z - Math.cos(a) * range - Math.sin(a) * dx,
      }
      const point = nearest(start.x, start.z, [p, ...this.npcs.filter((n) => !down(n))])
      if (!point) continue
      const { x, z } = point,
        model = buildNPC(team)
      const tag = document.createElement('div')
      tag.className = 'name'
      tag.textContent = team
      tag.style.color = teams[team]
      $('names').appendChild(tag)
      const flash = flame(model.torso, this.soft)
      flash.position.set(0, 1.34, 0.86)
      flash.scale.setScalar(0.42)
      const shadow = this.shadow.clone()
      this.world.add(shadow, model.root)
      const gun = npcAmmo[this.spawnID++ % npcAmmo.length]
      const n = {
        team,
        x,
        z,
        b: body(armor ? 85 : 0, armor ? 52 : 0),
        height: 1,
        angle: Math.atan2(p.x - x, p.z - z),
        gun,
        ammo: gun.cap,
        tag,
        model,
        shadow,
        flash,
        flashing: 0,
        phase: 0,
        cool: 0.8 + Math.random(),
        burst: 0,
        dead: 0,
        path: [],
        plan: 0,
        think: 0,
        seen: false,
        visible: true,
        panic: 0,
        stun: 0,
        facing: 0,
      }
      this.npcs.push(n)
      this.pose(n, 0, 0)
      placed++
    }
    return placed
  }
  wave(dt) {
    if (this.sandbox) return
    if (this.intermission > 0) {
      this.intermission -= dt
      this.notify(
        'Wave 0' + (this.stats.wave + 1) + '  /  ' + Math.max(1, Math.ceil(this.intermission)),
        0.18,
      )
      if (this.intermission <= 0) {
        const w = ++this.stats.wave
        const starts = [
          [0, -17],
          [-3, -19],
          [4, -19],
          [-18, 0],
          [17, 0],
          [1, 17],
          [9, 18],
          [-9, -20],
          [16, 12],
        ]
        for (let i = 0; i < w + 2; i++) {
          const [x, z] = starts[(i + (w === 1 ? 0 : w - 2)) % starts.length]
          this.spawn('Hostile', 1, 0, w > 2 && i % 2 === 0, { x, z })
        }
        this.notify('Defend the house', 1.7)
      }
    } else if (!this.npcs.some((n) => !down(n))) {
      if (this.stats.wave === 5) return this.finish(true)
      this.intermission = 7
      for (const w of this.slots) w.reserve = Math.max(w.reserve, guns[w.id].cap * 3)
      this.medkits = Math.min(this.medkits + 1, 4)
    }
  }
  // AI decisions run at a lower frequency than the animation and ballistics.
  decide(n) {
    const civil = n.team === 'Neutral'
    let target = null,
      dist = 99,
      seen = false
    const from = new V(n.x, 1.42, n.z)
    for (const a of [this.player, ...this.npcs]) {
      if (n === a || down(a) || a.team === 'Neutral' || (!civil && a.team === n.team)) continue
      const d = gap(a, n)
      if (d > dist && seen) continue
      const to = new V(a.x, 1.27 * a.height, a.z).sub(from)
      const l = to.length()
      const visible = !raycast(from, to.normalize(), l, true).what
      if ((visible && !seen) || (visible === seen && d < dist)) {
        target = a
        dist = d
        seen = visible
      }
    }
    if (n.target !== target || (!n.seen && seen)) n.cool = Math.max(n.cool, 0.56 + Math.random() * 0.46)
    n.target = target
    n.seen = seen
    n.think = 0.19 + Math.random() * 0.12
    const v = new V(n.x, 1.45, n.z).sub(this.camera.position)
    const d = v.length()
    n.visible = !raycast(this.camera.position, v.normalize(), d, true).what
  }
  ai(n, dt) {
    if (down(n)) {
      n.dead += dt
      n.tag.hidden = true
      n.flash.visible = false
      n.model.root.rotation.x = -(Math.min(1, n.dead * 2.6) ** 2) * Math.PI * 0.5
      n.model.root.position.y = Math.min(0.18, n.dead * 0.47)
      return
    }
    if (this.frozen) {
      n.flash.visible = false
      return
    }
    vitals(n.b, dt)
    if (down(n)) {
      this.onDown(n, n.attacker)
      return
    }
    n.cool -= dt
    n.think -= dt
    n.plan -= dt
    n.flashing -= dt
    n.panic -= dt
    n.stun -= dt
    if (n.think <= 0) this.decide(n)
    let target = n.target,
      civil = n.team === 'Neutral',
      moveTo = null
    const canSee = target && !down(target) && n.seen
    if (civil) {
      if (n.plan <= 0) {
        const retreat = n.panic > 0 && target
        n.destination = nearest(
          n.x + (retreat ? (n.x - target.x) * 1.3 : rnd() * 5),
          n.z + (retreat ? (n.z - target.z) * 1.3 : rnd() * 5),
        )
      }
      moveTo = n.destination
    } else if (!canSee || gap(n, target) > (n.team === 'Hostile' ? 4.8 : 12)) {
      if (n.team === 'Hostile') moveTo = target || this.player
      else if (gap(n, this.player) > 3.7) moveTo = this.player
    }
    if (moveTo && n.plan <= 0) {
      n.path = path(n, moveTo)
      n.plan = civil ? (n.panic > 0 ? 1 : 4 + Math.random() * 4) : 0.67 + Math.random() * 0.4
    }
    if (!moveTo) n.path = []
    let speed = 0
    if (n.path.length && n.stun <= 0) {
      const goal = n.path.at(-1),
        d = gap(goal, n)
      if (d < 0.13) n.path.pop()
      else {
        speed = (civil && n.panic <= 0 ? 0.68 : 1.68 + this.stats.wave * 0.12) * (1 - n.b.leg * 0.77)
        const k = Math.min((speed * dt) / d, 1)
        move(n, (goal.x - n.x) * k, (goal.z - n.z) * k)
        n.facing = Math.atan2(goal.x - n.x, goal.z - n.z)
      }
    }
    if (canSee && !civil) {
      n.facing = Math.atan2(target.x - n.x, target.z - n.z)
      if (n.cool <= 0 && n.stun <= 0 && Math.abs(normAngle(n.facing - n.angle)) < 0.28)
        this.npcShoot(n, target)
    }
    n.angle += normAngle(n.facing - n.angle) * Math.min(1, dt * 9)
    for (const other of [this.player, ...this.npcs]) {
      if (n === other || down(other)) continue
      const d = gap(n, other)
      if (d < 0.73 && d > 0.001) {
        const k = ((0.73 - d) * dt * 7) / d
        move(n, (n.x - other.x) * k, (n.z - other.z) * k)
      }
    }
    this.pose(n, speed, dt)
  }
  pose(n, speed, dt) {
    n.phase += dt * speed * 5
    const { root, torso, legs } = n.model
    root.position.set(n.x, 0, n.z)
    root.rotation.y = n.angle
    n.shadow.position.set(n.x, 0.028, n.z)
    n.flash.visible = n.flashing > 0
    const gait = Math.sin(n.phase) * speed * 0.225
    legs[0].rotation.x = gait
    legs[1].rotation.x = -gait
    torso.position.y = Math.abs(gait) * 0.065
    torso.rotation.z = n.stun > 0 ? 0.066 : 0
  }
  npcShoot(n, target) {
    const from = new V(n.x, 1.34, n.z),
      d = gap(n, target)
    const spread =
      (0.124 + Math.min(d, 18) * (0.043 - 0.0028 * this.stats.wave)) * (1 + n.b.arm + n.b.pain * 0.34)
    const dir = new V(
      target.x + rnd() * spread,
      1.18 * target.height + rnd() * spread,
      target.z + rnd() * spread,
    )
      .sub(from)
      .normalize()
    const g = n.gun
    this.launch(from, dir, n, g, target === this.player ? 0.35 : 1)
    n.flashing = 0.05
    const rel = Math.atan2(n.x - this.player.x, n.z - this.player.z)
    sound.shot(g, 0.49 / (1 + gap(n, this.player) * 0.071), clamp(Math.sin(rel - this.yaw), 1, -1))
    n.burst++
    n.ammo--
    n.cool = 60 / g.rpm
    if (n.burst >= 3) {
      n.burst = 0
      n.cool = 1.04 + Math.random() * 0.69
    }
    if (!n.ammo) {
      n.ammo = g.cap
      n.cool = g.reload
    }
  }
  launch(start, dir, owner, g, mult) {
    this.particles.push({
      p: start.clone(),
      v: dir.multiplyScalar(g.speed),
      power: g.power * mult,
      pen: g.pen,
      owner,
      life: 0.58,
      travel: 0,
    })
  }
  fire() {
    const w = this.w,
      g = this.g,
      b = this.player.b
    if (this.heal || this.sprint || !consume(w, g)) return
    const aim = this.ads
    const spread =
      ((g.spread * (g.pellets === 1 ? 1 + w.heat * 1.8 : 1) +
        (1 - aim) * (0.94 + this.vel * 0.32) +
        b.arm * 0.7 +
        b.pain * 0.16) *
        (1 - this.crouch * 0.16) *
        Math.PI) /
      180
    for (let i = 0; i < g.pellets; i++) {
      const a = Math.random() * Math.PI * 2,
        r = Math.sqrt(Math.random()) * spread
      const dir = new V(Math.cos(a) * r, Math.sin(a) * r, -1)
        .normalize()
        .applyQuaternion(this.camera.quaternion)
      this.launch(this.camera.position, dir, this.player, g, 1)
    }
    this.stats.shots++
    this.tap = 0
    const [x, y] = recoilKick(w, g, { ads: aim, arm: b.arm, crouch: this.crouch })
    this.rx += x
    this.ry += y
    // The transient spring recovers most of each kick. Longer strings leave a small drift.
    this.pitch = clamp(this.pitch + y * Math.min(0.13, (w.chain - 1) * 0.014), 1.44, -1.44)
    this.kick = Math.min(0.12, this.kick + 0.018 + g.kick * 0.013)
    this.roll += rnd() * 0.025
    if (['Pump', 'Bolt'].includes(g.mode)) w.actionTime = 27 / g.rpm
    else this.casingFx()
    sound.shot(g)
    for (const n of this.npcs) if (gap(n, this.player) < (g.muzzle === 2 ? 6 : 22)) n.panic = 4
  }
  casingFx() {
    if (this.g.design === 'wheel') return
    const shell = this.casing.clone()
    shell.position.copy(this.model.root.position)
    shell.position.x += 0.058
    this.hands.add(shell)
    this.effects.push({
      mesh: shell,
      time: 0.59,
      vel: new V(0.87 + Math.random(), 0.76 + Math.random() * 0.69, rnd() * 0.56),
    })
  }
  streak(a, b) {
    const m = this.tracer.clone()
    m.position.copy(a).lerp(b, 0.5)
    m.scale.z = Math.min(a.distanceTo(b), 5.6)
    m.lookAt(b)
    this.world.add(m)
    this.effects.push({ mesh: m, time: 0.043 })
  }
  onDown(target, owner) {
    if (owner === this.player && target.team === 'Hostile') this.stats.kills++
    if (owner === this.player) {
      $('hit').style.color = '#ff7035'
      this.hitTime = 0.25
    }
  }
  impact(b, target, contact) {
    if (target === this.player && this.safe) return
    const entry = wound(target.b, contact, b.power, b.pen)
    target.attacker = b.owner
    target.stun = 0.14
    target.panic = 5
    if (target === this.player) {
      this.hurtTime = 0.5
      this.hurtDir = Math.atan2(b.owner.x - this.player.x, b.owner.z - this.player.z)
      sound.hurt()
    }
    if (b.owner === this.player) {
      sound.hit()
      this.stats.hits++
      this.lastTarget = target
      this.hitTime = 0.14
      this.feedTime = 3.5
      $('hit').style.color = 'white'
      text(
        'feed',
        target.team +
          '  /  ' +
          entry.zone +
          '  −' +
          entry.damage +
          '\n' +
          (entry.affected.slice(0, 3).join(' · ') || (entry.absorbed ? 'Armor' : 'Soft tissue')),
      )
    }
    if (down(target)) this.onDown(target, b.owner)
  }
  bullets(dt) {
    for (const b of this.particles) {
      b.life -= dt
      b.v.y -= 9.81 * dt
      const dir = b.v.clone().normalize(),
        length = b.v.length() * dt
      b.v.multiplyScalar(1 - 0.14 * dt)
      b.power *= Math.exp(-0.003 * length)
      const start = b.p.clone()
      let left = length
      for (let i = 0; i < 5 && left > 0; i++) {
        const { distance, what } = raycast(b.p, dir, left)
        let contact = null,
          target = null
        for (const a of [this.player, ...this.npcs]) {
          if (a === b.owner || down(a)) continue
          const hit = trace(a, b.p, dir, contact?.distance ?? distance)
          if (hit) {
            contact = hit
            target = a
          }
        }
        if (contact) {
          this.impact(b, target, contact)
          b.life = 0
          b.p.addScaledVector(dir, contact.distance)
          break
        }
        b.p.addScaledVector(dir, distance)
        if (!what) break
        if (!what.glass) {
          const m = this.mark.clone()
          m.position.copy(b.p)
          this.world.add(m)
          this.holes.push(m)
          if (this.holes.length > 66) this.holes.shift().removeFromParent()
        }
        if (b.pen <= what.cost) {
          b.life = 0
          break
        }
        b.pen -= what.cost
        b.power *= what.glass ? 0.95 : 0.62
        // Advance through the exit face to avoid counting one object twice.
        const exit = Math.min(
          ...['x', 'y', 'z'].map((k) =>
            dir[k] === 0 ? Infinity : ((dir[k] > 0 ? what.max : what.min)[k] - b.p[k]) / dir[k],
          ),
        )
        const advance = Math.max(0.001, exit + 0.002)
        b.p.addScaledVector(dir, advance)
        left -= distance + advance
      }
      b.travel += length
      if (b.owner !== this.player && b.travel < 50) this.streak(start, b.p)
      if (b.p.y < 0 || b.travel > 70) b.life = 0
    }
    this.particles = this.particles.filter((b) => b.life > 0)
  }
  locomotion(dt) {
    const p = this.player,
      k = this.keys,
      b = p.b
    const dx = +!!k.KeyD - +!!k.KeyA,
      dz = +!!k.KeyW - +!!k.KeyS,
      l = Math.hypot(dx, dz)
    const shift = k.ShiftLeft || k.ShiftRight,
      duck = k.crouching || k.ControlLeft
    this.crouch = smooth(this.crouch, duck ? 1 : 0, 13, dt)
    this.sprint = !!(shift && l && !duck && !this.aiming && !this.firing && !this.wind && !this.heal)
    this.steady = shift && this.aiming && !this.wind
    if (this.sprint || this.steady)
      this.stamina = Math.max(0, this.stamina - dt * (this.sprint ? 14 : 19) * (1 + b.lung))
    else this.stamina = Math.min(100, this.stamina + dt * 14)
    if (!this.stamina) this.wind = true
    if (this.stamina > 28) this.wind = false
    const speed =
      (this.sprint ? 5.9 : duck ? 1.62 : this.aiming ? 2.02 : 3.53) *
      (1 - 0.68 * b.leg) *
      (this.heal ? 0.39 : 1)
    const sin = Math.sin(this.yaw),
      cos = Math.cos(this.yaw)
    if (l) {
      move(p, ((cos * dx - sin * dz) * speed * dt) / l, ((-sin * dx - cos * dz) * speed * dt) / l)
      this.bob += speed * dt * 2.76
      if (this.stepTime <= 0) {
        sound.step()
        this.stepTime = 1.31 / speed
      }
    }
    this.stepTime -= dt
    this.vel = smooth(this.vel, l ? speed : 0, 14, dt)
    p.height = 1 - this.crouch * 0.306
    p.angle = this.yaw + Math.PI
  }
  view(dt) {
    const { camera: c, player: p, model: m, g, w } = this,
      b = p.b
    const ads = (this.ads = smooth(
      this.ads,
      this.aiming && !w.reload && !this.heal && !w.delay ? 1 : 0,
      5 / g.ads,
      dt,
    ))
    const hip = 1 - ads,
      bob = this.vel * 0.0045,
      breath = Math.sin(this.clock * 1.8)
    const sway =
      (this.steady ? 0.00038 : 0.0024) *
      (1 + b.lung * 1.6 + b.pain * 1.4 + this.wind) *
      (1 - this.crouch * 0.33)
    this.rx = smooth(this.rx, 0, 5.2, dt)
    this.ry = smooth(this.ry, 0, 4.8, dt)
    this.kick = smooth(this.kick, 0, 12, dt)
    this.roll = smooth(this.roll, 0, 9, dt)
    this.mx = smooth(this.mx, 0, 11, dt)
    this.my = smooth(this.my, 0, 11, dt)
    c.rotation.order = 'YXZ'
    c.position.set(p.x, 1.62 * p.height + Math.cos(this.bob * 2) * bob, p.z)
    c.rotation.set(
      clamp(this.pitch + this.ry + breath * sway, 1.49, -1.48),
      this.yaw + this.rx + Math.sin(this.clock * 1.31) * sway * 0.72,
      this.roll,
      'YXZ',
    )
    const fov = this.settings.fov / (1 + (g.zoom - 1) * ads)
    if (Math.abs(fov - c.fov) > 0.0001) {
      c.fov = fov
      c.updateProjectionMatrix()
    }
    c.updateMatrixWorld()
    const progress = w.reload ? 1 - w.reload / w.duration : 0
    const reloadPose = Math.sin(Math.PI * progress)
    const lower = w.delay * 1.65 + (this.heal ? 1 : 0) + (this.sprint ? 0.62 : 0)
    const changeMag = w.reload && !g.shells ? Math.sin(Math.PI * clamp((progress - 0.12) / 0.65)) : 0
    const cycle = (w.cycle * g.rpm) / 60
    const mechanical = g.mode === 'Pump' || g.mode === 'Bolt'
    const slide = mechanical ? Math.sin(cycle * Math.PI) : Math.max(0, cycle * 2 - 1)
    const pose = m.root
    const inspect = (this.inspect = smooth(
      this.inspect,
      this.keys.KeyI && !this.firing && !this.aiming && !w.reload && !this.heal && !this.sprint ? 1 : 0,
      8,
      dt,
    ))
    const widthFactor = Math.min(1, this.eye.aspect)
    const x = (0.162 * widthFactor + Math.sin(this.bob) * bob + this.mx) * hip
    const y = T.MathUtils.lerp(-0.161, -m.sightY, ads)
    pose.position.set(
      x - 0.049 * reloadPose - 0.012 * inspect,
      y +
        0.082 * inspect +
        (breath * 0.003 + this.my + Math.cos(this.bob * 2) * bob) * hip -
        0.123 * lower +
        0.043 * reloadPose,
      (g.pistol ? -0.393 : -0.364) + this.kick + ads * 0.066 - (g.pistol ? 0.083 : 0),
    )
    pose.rotation.set(
      this.kick * 0.85 + hip * (0.039 + this.my) - lower * 0.53 + reloadPose * 0.29,
      hip * (0.132 + this.mx) + inspect * 1.16 - lower * 0.37 + reloadPose * 0.31,
      hip * (-0.044 + Math.sin(this.bob) * bob) - inspect * 0.37 - reloadPose * 0.95 + lower * 0.27,
    )
    m.slide.position.z = slide * (g.pistol ? 0.034 : 0.051) + (!w.mag && g.design === 'pistol' ? 0.027 : 0)
    m.fore.position.z = g.mode === 'Pump' ? slide * 0.071 : 0
    m.mag.position.y = -changeMag * 0.31
    m.mag.rotation.x = changeMag * 0.21
    m.support.position.y = (g.pistol ? -0.094 : g.grip ? -0.093 : -0.051) - reloadPose * 0.136
    m.support.position.z = m.hold + m.fore.position.z + reloadPose * 0.128
    pose.visible = g.optic < 2 || ads < 0.93
    this.flash.visible = w.flash > 0 && pose.visible
    this.flash.position.set(0, 0.006, m.tip).applyQuaternion(pose.quaternion).add(pose.position)
    this.flash.scale.setScalar((g.muzzle === 2 ? 0.069 : 0.285) * (0.86 + Math.random() * 0.32))
    this.flashLight.position.copy(this.flash.position)
    this.flashLight.position.y += 0.127
    this.flashLight.intensity = this.flash.visible ? (g.muzzle === 2 ? 0.018 : 0.23) : 0
  }
  hud() {
    const { stats: s, player: p, g, w } = this,
      b = p.b
    text('mission', this.sandbox ? 'Sandbox' : 'Wave 0' + Math.max(1, s.wave) + ' / 05')
    $('fps').hidden = !this.settings.metrics
    if (this.settings.metrics)
      text('fps', this.fps + ' FPS · ' + Math.round(100 * this.renderer.getPixelRatio()) + '%')
    const count = this.npcs.filter((n) => !down(n)).length
    text(
      'status',
      this.sandbox
        ? (this.frozen ? 'AI paused' : count + (count === 1 ? ' NPC' : ' NPCs')) +
            (this.safe ? ' · Safe' : ' · Live')
        : count + ' hostile · ' + s.kills + ' down',
    )
    text('hp', Math.ceil(b.hp))
    text('armor', Math.ceil(b.armor) + ' ARM')
    $('hpbar').style.width = b.hp + '%'
    $('stamina').style.width = this.stamina + '%'
    text(
      'blood',
      b.bleed > 0.01
        ? 'Bleed ' + b.bleed.toFixed(1) + '/s  [K]'
        : 'Blood ' + Math.ceil(b.blood) + '%  ·  ' + (this.sandbox ? '∞' : this.medkits) + ' kits',
    )
    $('blood').style.color = b.bleed ? '#ff765d' : '#d2dbdc'
    text('gunname', g.name)
    text('mag', w.mag > g.cap ? g.cap + '+1' : String(w.mag).padStart(2, '0'))
    text('spare', '/ ' + (this.supply ? '∞' : w.reserve))
    text('selector', w.mode)
    text(
      'caliber',
      g.ammo +
        (g.cat === 2 ? (w.slug ? '  ·  Slug' : '  ·  Buckshot') : g.muzzle === 2 ? '  ·  Suppressed' : ''),
    )
    text(
      'action',
      this.heal
        ? 'Treating  ' + this.heal.toFixed(1) + 's'
        : w.reload
          ? 'Reloading  ' + w.reload.toFixed(1) + 's'
          : !w.mag
            ? w.reserve
              ? '[R] Reload'
              : 'Empty  ·  Switch weapon'
            : this.wind
              ? 'Out of breath'
              : this.steady
                ? 'Steady'
                : '',
    )
    const ctx = $('radar').getContext('2d')
    ctx.resetTransform()
    ctx.clearRect(0, 0, 184, 184)
    ctx.save()
    ctx.translate(92, 92)
    ctx.scale(3.65, 3.65)
    ctx.translate(-p.x, -p.z)
    ctx.strokeStyle = '#68777a'
    ctx.lineWidth = 0.45
    ctx.strokeRect(-21, -21, 42, 42)
    ctx.fillStyle = '#ffffff21'
    ctx.fillRect(-10, -7, 20, 14)
    ctx.fillStyle = '#9aa6aa'
    for (const { min, max, glass } of blocks)
      if (!glass && max.y > 2 && min.y < 1.5 && Math.abs(max.x) < 12 && Math.abs(max.z) < 9)
        ctx.fillRect(min.x, min.z, Math.max(0.45, max.x - min.x), Math.max(0.45, max.z - min.z))
    for (const n of this.npcs) {
      if (down(n)) continue
      ctx.fillStyle = teams[n.team]
      ctx.beginPath()
      ctx.arc(p.x + clamp(n.x - p.x, 23, -23), p.z + clamp(n.z - p.z, 23, -23), 1.08, 0, 6.29)
      ctx.fill()
    }
    ctx.translate(p.x, p.z)
    ctx.rotate(-this.yaw)
    ctx.fillStyle = '#f8f7ed'
    ctx.beginPath()
    ctx.moveTo(0, -2.46)
    ctx.lineTo(1.78, 1.53)
    ctx.lineTo(0, 0.84)
    ctx.lineTo(-1.78, 1.53)
    ctx.fill()
    ctx.restore()
  }
  render() {
    const { renderer: r, settings, w } = this
    r.autoClear = false
    r.clear()
    r.render(this.world, this.camera)
    r.clearDepth()
    r.render(this.hands, this.eye)
    for (const n of this.npcs) {
      const a = new V(n.x, 1.99, n.z).project(this.camera)
      n.tag.hidden =
        !settings.tags ||
        !n.visible ||
        down(n) ||
        Math.abs(a.x) > 1 ||
        Math.abs(a.y) > 1 ||
        a.z > 1 ||
        a.z < 0
      if (!n.tag.hidden) {
        n.tag.style.left = (a.x + 1) * 50 + '%'
        n.tag.style.top = (1 - a.y) * 50 + '%'
      }
    }
    $('hit').style.opacity = Math.min(1, this.hitTime * 12)
    $('direction').style.opacity = Math.min(1, this.hurtTime * 3)
    $('direction').style.transform =
      'translate(-50%,-50%) rotate(' + (-this.hurtDir + this.yaw + Math.PI) + 'rad)'
    $('injured').style.opacity = Math.max(this.hurtTime * 2, this.player.b.hp < 30 ? 0.29 : 0)
    $('aim').hidden = this.inspect > 0.3 || this.ads > 0.7 || this.sprint || !!w.reload || !!this.heal
    $('aim').style.setProperty('--size', 5 + w.heat * 12 + this.vel * 1.6 + this.kick * 120 + 'px')
    $('scope').style.display = this.model.root.visible ? 'none' : 'block'
    $('dot').hidden = this.ads < 0.92 || this.g.optic === 0
    if (this.uiClock <= 0) {
      this.uiClock = 0.066
      this.hud()
    }
  }
  tick(dt) {
    this.clock += dt
    this.uiClock -= dt
    this.noticeTime -= dt
    this.feedTime -= dt
    if (this.noticeTime <= 0) text('notice', '')
    if (this.feedTime <= 0) text('feed', '')
    this.hurtTime = Math.max(0, this.hurtTime - dt)
    this.hitTime = Math.max(0, this.hitTime - dt)
    if (this.heal) {
      this.heal = Math.max(0, this.heal - dt)
      if (!this.heal) {
        treat(this.player.b)
        if (!this.sandbox) this.medkits--
        this.notify('Stabilized')
      }
    }
    if (!this.safe) vitals(this.player.b, dt)
    if (down(this.player)) return this.finish(false)
    this.wave(dt)
    if (!this.active) return
    this.locomotion(dt)
    for (const w of this.slots) if (advance(w, dt, this.supply)) sound.clack()
    this.view(dt)
    if (this.w.actionTime > 0) {
      this.w.actionTime = Math.max(0, this.w.actionTime - dt)
      if (!this.w.actionTime) {
        sound.clack()
        this.casingFx()
      }
    }
    if (this.tap > 0 || this.w.burst || (this.firing && this.w.mode === 'Auto')) this.fire()
    this.tap = Math.max(0, this.tap - dt)
    for (const n of this.npcs) this.ai(n, dt)
    this.npcs = this.npcs.filter((n) => {
      if (n.dead < 8) return true
      disposeActor(n)
      return false
    })
    this.bullets(dt)
    for (const e of this.effects) {
      if (e.vel) {
        e.vel.y -= dt * 9.8
        e.mesh.position.addScaledVector(e.vel, dt)
        e.mesh.rotation.x += dt * 16
        e.mesh.rotation.z += dt * 7
      }
      e.time -= dt
      if (e.time <= 0) e.mesh.removeFromParent()
    }
    this.effects = this.effects.filter((e) => e.time > 0)
    if (down(this.player)) this.finish(false)
  }
  frame(elapsed) {
    this.frameTime += elapsed
    this.frames++
    if (this.frameTime > 1.4) {
      const fps = this.frames / this.frameTime,
        scale = this.adaptive
      this.fps = Math.round(fps)
      this.frames = this.frameTime = 0
      if (this.settings.quality === 'Auto') {
        this.adaptive = clamp(scale + (fps < 40 ? -0.09 : fps > 57 ? 0.035 : 0), 1, 0.52)
        if (this.adaptive !== scale) this.resize()
      }
    }
    let dt = Math.min(elapsed, 0.1)
    while (dt > 0 && this.active) {
      const part = Math.min(dt, 1 / 75)
      this.tick(part)
      dt -= part
    }
    if (this.active) this.render()
  }
}
