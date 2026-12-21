import * as THREE from 'three'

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
  let hit = null, focus = null, best = Infinity
  for (const npc of actors) {
    if (npc.state === 'down') continue
    const feet = npc.actor.position
    for (const [y, width, height] of zones) {
      bounds.min.set(-width, y-height/2, -width).add(feet)
      bounds.max.set(width, y+height/2, width).add(feet)
      if (probe.intersectBox(bounds, contact)) {
        const d = probe.origin.distanceTo(contact)
        if (d < nearest) { nearest = d; hit = npc }
      }
    }
    if (!npc.visible || npc.state === 'secured') continue
    chest.copy(feet).y += 1.22
    const d = chest.distanceTo(probe.origin)
    const r = probe.distanceToPoint(chest)
    if (d > orderRange || r > Math.min(.65 + d * .076, d * .72)) continue
    const score = r / d + d * .009
    if (score < best) { best = score; focus = npc }
  }
  if (hit) focus = hit.visible && hit.state !== 'secured' && hit.distance <= orderRange ? hit : null
  return { hit, focus, impact: !hit && surface ? surface.point : null }
}

export function createPatrol(world, actors, pickups, effect) {
  const state = {}
  const suspects = actors.filter(npc => npc.armed)
  let holding
  function reset() {
    Object.assign(state, {
      hp: 100, rounds: capacity, cooldown: 0, reload: 0, progress: 0, shots: 0,
      prompt: '', time: 0, result: '', solved: 0, total: suspects.length, hitTime: 0,
      hurtTime: 0, aiming: false, focus: null, flash: 0, arrests: 0, warning: '',
    })
    holding = null
    pickups.reset()
    for (const npc of actors) {
      npc.actor.position.copy(npc.start)
      Object.assign(npc, { state: 'watch', timer: 0, flash: 0, sign: 1, health: 2, visible: false, distance: Infinity })
    }
  }
  reset()

  function command(npc) {
    if (!npc?.armed || npc.state !== 'watch') return
    npc.state = 'yielding'
    npc.timer = .85
    effect('order', npc)
  }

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
    } else if (--npc.health === 0) {
      npc.state = 'down'
      npc.timer = 0
      effect('down')
    } else {
      npc.timer = Math.max(npc.timer, 1.3)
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
    state.warning = ''
    for (const npc of actors) {
      chest.copy(npc.actor.position).y += 1.33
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
    if (input.command) command(npc)
    let closest = Infinity
    for (const npc of suspects) {
      if (npc.state !== 'watch') continue
      if (!npc.visible || npc.distance > orderRange) {
        npc.timer = Math.max(0, npc.timer - dt * 2)
        continue
      }
      if (npc.distance < closest) {
        closest = npc.distance
        delta.subVectors(npc.actor.position, camera.position).applyAxisAngle(camera.up, -camera.rotation.y)
        const angle = Math.atan2(delta.x, -delta.z)
        state.warning = Math.abs(angle) > 2.48 ? 'SUSPECT BEHIND'
          : angle < -.46 ? 'SUSPECT LEFT' : angle > .46 ? 'SUSPECT RIGHT' : 'ARMED SUSPECT'
      }
      npc.timer += dt
      if (npc.timer >= 3.25) {
        npc.timer -= 1.4
        npc.flash = .075
        state.hp = Math.max(0, state.hp - 20)
        state.hurtTime = .46
        effect('incoming', npc)
        if (!state.hp) { state.result = 'Officer down'; return }
      }
    }
    const arrest = npc?.armed && npc.state === 'surrender' && npc.distance <= contactRange
    const ammo = !arrest && pickups.target(camera)
    if (input.interact && ammo && pickups.collect(camera)) effect('ammo')
    secure(arrest ? npc : null, dt, input.hold)
    if (input.fire && !(arrest && input.hold)) shoot(target)
    if (state.result) return
    state.solved = suspects.filter(n => n.state === 'secured' || n.state === 'down').length
    if (state.solved === suspects.length && suspects.length) {
      state.result = 'Scene secure'
      state.warning = ''
      effect('clear')
    }
    state.prompt = ''
    if (arrest && npc.state !== 'secured') state.prompt = 'Hold E to restrain'
    else if (ammo && !input.interact) state.prompt = 'Press E to pick up ammo'
    else if (npc?.state === 'watch') state.prompt = npc.armed ? 'F  •  Order surrender' : 'Civilian  •  Do not fire'
    else if (npc?.state === 'yielding') state.prompt = 'Complying…'
    else if (npc?.armed && npc.state === 'surrender') state.prompt = 'Move closer to restrain'
    else if (!state.rounds && !state.reload) state.prompt = pickups.reserve ? 'R  •  Reload' : 'Find ammunition'
  }
  return { state, update, reset }
}
