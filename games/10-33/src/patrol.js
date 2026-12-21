import * as THREE from 'three'
import { order, resetBehavior, think } from './behavior.js'

export const reloadTime = 1.8
const capacity = 30
const orderRange = 10
const contactRange = 2.35
const chest = new THREE.Vector3(), delta = new THREE.Vector3()
const probe = new THREE.Ray(), bounds = new THREE.Box3(), contact = new THREE.Vector3()
const zones = [[.52,.19,.89], [1.18,.278,.52], [1.59,.174,.33]]

// Keep aim assist for prompts separate from hit detection. A shot uses the
// center ray and stops at the first body or the level, even through glass.
export function trace(world, actors, camera) {
  probe.origin.copy(camera.position)
  camera.getWorldDirection(probe.direction)
  const surface = world.cast(probe.origin, probe.direction, 85)
  let nearest = surface?.distance ?? 85
  let hit = null, head = false, focus = null, best = Infinity
  for (const npc of actors) {
    if (npc.state === 'down') continue
    const feet = npc.actor.position
    const scale = (npc.height ?? 1.76)/1.76
    for (const [y, width, height] of zones) {
      const offset = npc.lower * (y < 1 ? .20 : .44) + (1-scale)*y
      bounds.min.set(-width, y-height/2-offset, -width).add(feet)
      bounds.max.set(width, y+height/2-offset, width).add(feet)
      if (probe.intersectBox(bounds, contact)) {
        const d = probe.origin.distanceTo(contact)
        if (d < nearest) { nearest = d; hit = npc; head = y>1.5 }
      }
    }
    if (!npc.visible || npc.state === 'secured') continue
    chest.copy(feet).y += 1.22 - .44*npc.lower
    const d = chest.distanceTo(probe.origin)
    const r = probe.distanceToPoint(chest)
    if (d > orderRange || r > Math.min(.65 + d * .076, d * .72)) continue
    const score = r / d + d * .009
    if (score < best) { best = score; focus = npc }
  }
  if (hit) focus = hit.visible && hit.state !== 'secured' && hit.distance <= orderRange ? hit : null
  return { hit, head, focus, surfaceDistance: surface?.distance ?? 85, impact: !hit && surface ? surface.point : null }
}

export function createPatrol(world, actors, pickups, effect) {
  const state = {}
  const suspects = actors.filter(npc => npc.armed)
  let holding
  function reset() {
    Object.assign(state, {
      hp: 100, rounds: capacity, cooldown: 0, reload: 0, progress: 0, shots: 0,
      prompt: '', time: 0, result: '', solved: 0, total: suspects.length, hitTime: 0,
      hurtTime: 0, aiming: false, focus: null, flash: 0, arrests: 0,
    })
    holding = null
    pickups.reset()
    for (const npc of actors) {
      npc.actor.position.copy(npc.start)
      resetBehavior(npc)
      if (npc.visual) {
        npc.visual.rotation.x = 0
        npc.visual.position.y = 0
      }
      Object.assign(npc, { state: 'watch', timer: 0, flash: 0, health: 2, visible: false, distance: Infinity })
      if (npc.lower) npc.goal = npc.armed ? 'crouch' : 'hostage'
      npc.rig?.pose(npc,1,0)
    }
  }
  reset()

  function shoot(target) {
    if (state.cooldown > 0 || state.reload > 0 || !state.rounds) return
    state.rounds--
    state.shots++
    state.cooldown += .13
    state.flash = .066
    effect('fire', target.impact)
    const npc = target.hit
    if (!npc) return
    state.hitTime = .17
    if (!npc.armed || npc.state !== 'watch') {
      state.result = npc.armed ? 'Unlawful force' : 'Civilian hit'
    } else if (--npc.health === 0 || target.head) {
      npc.state = 'down'
      npc.timer = 0
      npc.target = null
      effect('down')
    } else {
      npc.stagger = .56
      npc.cover = 1.5
      npc.plan = 0
      npc.timer = 1.5
    }
  }

  function secure(npc, dt, pressed) {
    if (!pressed || !npc || holding !== npc) state.progress = 0
    holding = npc
    if (pressed && npc) {
      state.progress += dt / .68
      if (state.progress >= 1) {
        npc.state = 'secured'
        state.progress = 0
        state.arrests++
        effect('cuffs')
      }
    }
  }

  function update(dt, camera, input) {
    for (const key of ['hitTime', 'hurtTime', 'flash']) state[key] = Math.max(0, state[key] - dt)
    for (const npc of suspects) npc.flash = Math.max(0, npc.flash - dt)
    if (state.result) return
    state.time += dt
    state.cooldown = state.cooldown > 0 ? state.cooldown - dt : 0
    if (state.reload > 0) {
      state.reload = Math.max(0, state.reload-dt)
      if (state.reload === 0) {
        state.rounds += pickups.take(capacity - state.rounds)
        effect('ready')
      }
    } else if (input.reload && state.rounds < capacity && pickups.reserve > 0) {
      state.reload = reloadTime
      effect('reload')
    }
    state.aiming = !!input.aim && !state.reload
    for (const npc of actors) {
      npc.threatened = false
      chest.copy(npc.actor.position).y += 1.33 - .44*npc.lower
      delta.subVectors(camera.position, chest)
      npc.distance = delta.length()
      npc.visible = npc.distance < 13 && !world.cast(chest, delta.normalize(), npc.distance)
      if (npc.state === 'yielding') {
        npc.timer -= dt
        if (npc.timer <= 0) npc.state = 'surrender'
      }
    }
    const target = trace(world, actors, camera)
    const npc = target.focus
    state.focus = npc
    if (input.command) {
      effect('order',npc)
      order(npc, effect)
    }
    const arrest = npc?.armed && npc.state === 'surrender' && npc.distance <= contactRange
    const ammo = !arrest && pickups.target(camera,target.surfaceDistance)
    if (input.interact && ammo && pickups.collect(camera,ammo)) effect('ammo')
    secure(arrest ? npc : null, dt, input.hold)
    const shots = state.shots
    if (input.fire && !(arrest && input.hold)) shoot(target)
    if (state.result) return
    const noise = state.shots>shots ? 16 : input.command ? 9 : input.speed>4.2 ? 6.8 : 0
    for (const suspect of suspects) think(dt,suspect,actors,world,camera,noise)
    for (const other of actors) {
      if (!other.armed) think(dt,other,actors,world,camera,noise)
      const kneeling = other.goal==='crouch' || other.goal==='hostage' || other.state==='secured' ||
        (other.goal==='escape' && !other.path.length)
      other.lower = THREE.MathUtils.damp(other.lower,kneeling ? 1 : 0,10,dt)
    }
    for (const npc of suspects) {
      if (npc.state !== 'watch') continue
      if (npc.target) {
        if (npc.drawTime <= 0) {
          npc.target.state = 'down'
          npc.target = null
          npc.flash = .075
          effect('incoming',npc)
          state.result = 'Hostage lost'
          return
        }
        continue
      }
      if (!npc.shooting) {
        npc.timer = Math.max(0, npc.timer - dt * 2)
        continue
      }
      npc.timer += dt
      if (npc.timer >= 3.25) {
        npc.timer -= 1.4
        npc.flash = .075
        npc.plan = 0
        npc.cover = 1.2
        state.hp = Math.max(0, state.hp - 20)
        state.hurtTime = .46
        effect('incoming', npc)
        if (!state.hp) { state.result = 'Officer down'; return }
      }
    }
    state.solved = 0
    for (const n of suspects) if (n.state === 'secured' || n.state === 'down') state.solved++
    if (state.solved === suspects.length && suspects.length) {
      state.result = 'Scene secure'
      effect('clear')
    }
    state.prompt = ''
    if (arrest && npc.state !== 'secured') state.prompt = 'Hold E to restrain'
    else if (ammo && !input.interact) state.prompt = 'Press E to pick up ammo'
    else if (npc?.armed && npc.state === 'surrender') state.prompt = 'Move closer to restrain'
    else if (!state.rounds && !state.reload) state.prompt = pickups.reserve ? 'R  •  Reload' : 'Find ammunition'
  }
  return { state, update, reset }
}
