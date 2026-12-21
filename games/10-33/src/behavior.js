import * as THREE from 'three'

const a = new THREE.Vector3(), b = new THREE.Vector3(), line = new THREE.Vector3()
const aid = new THREE.Vector3()
const before = new THREE.Vector3(), nearest = new THREE.Vector3()
const ray = new THREE.Ray()
function clearShot(world, from, to, actors, shooter, target) {
  line.subVectors(to,from)
  const d = line.length()
  ray.set(from,line.normalize())
  if (world.cast(from,line,d)) return false
  for (const npc of actors) {
    if (npc === shooter || npc === target || npc.state === 'down') continue
    const p = npc.actor.position
    ray.closestPointToPoint(aid.copy(p).setY(p.y+1.25),nearest)
    if (nearest.distanceToSquared(from) > .02 && nearest.distanceToSquared(from) < d*d && Math.hypot(nearest.x-p.x,nearest.z-p.z) < .32) return false
  }
  return true
}

export function resetBehavior(npc) {
  const roles = npc.roles ?? ['wary']
  Object.assign(npc, {
    role: roles[Math.floor(Math.random()*roles.length)], orders: 0, defiant: 0,
    goal: 'patrol', alert: 0, last: npc.start.clone(), path: [], plan: 0,
    raised: 0, reach: 0, gait: 0, moving: false, cover: 0, fear: 0, target: null, threatened: false, drawTime: 0,
    bluff: 0, rushed: false, called: false, attempted: false, look: null, stagger: 0, shooting: false, seen: false,
  })
  npc.lower = npc.role === 'volatile' || !npc.armed ? 1 : 0
  npc.actor.rotation.y = 0
}

export function order(npc, effect) {
  if (!npc?.armed || npc.state !== 'watch' || npc.defiant > 0) return
  npc.orders++
  if ((npc.role==='deceptive' && npc.orders===1) || npc.role==='training' || npc.role === 'wary' || (npc.role === 'nervous' && (npc.health < 2 || (npc.orders > 1 && npc.distance < 5)))) {
    npc.state = 'yielding'
    npc.timer = .74
    if (npc.role==='deceptive') npc.bluff=2.9
    npc.target = null
    npc.path = []
    npc.moving = false
    npc.shooting = false
    return
  }
  npc.defiant = 1.25
  npc.plan = 0
  npc.cover = 0
  npc.timer = Math.max(npc.timer,.75)
  effect('refuse',npc)
}

function planRoute(npc, actors, world, goal) {
  const from = npc.actor.position
  npc.goal = goal
  const escape = goal === 'escape', seek = goal === 'search', hide = goal === 'cover'
  const origin = npc.last
  const dx = from.x-origin.x, dz = from.z-origin.z
  const length = Math.hypot(dx,dz) || 1
  const lateral = npc.side
  npc.path = npc.route(from,(p,cost,best) => {
    if (cost < .8 || actors.some(n=>n!==npc && n.state!=='down' && p.distanceToSquared(n.actor.position)<.85)) return -Infinity
    const travel = from.distanceTo(p)
    if (goal === 'patrol') {
      const dist = p.distanceTo(npc.start)
      return dist>2.65 ? -Infinity : travel - .55*dist + lateral*(p.x-from.x)*.7 - .15*cost
    }
    a.copy(p).y += 1.33
    const dist = a.distanceTo(origin)
    if (goal==='rush') return -Math.hypot(p.x-origin.x,p.z-origin.z)-cost*.1
    if (dist < 1.6) return -Infinity
    const flank = ((p.x-from.x)*dz-(p.z-from.z)*dx)/length
    const angle = Math.abs(flank) + .35*lateral*flank
    const score = escape ? Math.min(8,dist) - cost*.38
      : seek ? -Math.abs(dist-3.2) - .34*cost
      : hide ? angle*.45 - cost*.68 - Math.abs(dist-4)*.28
      : angle*.78 - Math.abs(dist-4.9)*.56 - cost*.28
    // Even with ideal cover this point cannot improve the route. Keep the
    // same scoring rule, but avoid a triangle raycast for a losing candidate.
    const cover = escape || hide
    const bonus = cover ? 6 : seek ? 4 : 2
    if (score+bonus<=best) return -Infinity
    const blocked = !!world.cast(a,line.subVectors(origin,a).normalize(),dist)
    return score + (blocked===cover ? bonus : cover || seek ? 0 : -3)
  }, goal === 'patrol' ? 3 : escape || seek ? 8 : 4.6)
  npc.side *= -1
  npc.plan = goal === 'rush' ? .44 : goal === 'patrol' ? 3.4 : escape ? 2.65 : 1.75
}

// Decisions are based on sound, recent sightings and lines of fire. An actor
// who loses sight goes to the last contact instead of tracking through walls.
export function think(dt, npc, actors, world, camera, noise) {
  const p = npc.actor.position
  npc.shooting = false
  npc.look = null
  if (npc.state !== 'watch') {
    npc.moving = false
    npc.goal = npc.state
    if (npc.state !== 'down') npc.look = camera.position
    return
  }
  for (const key of ['alert','defiant','fear','cover','plan','stagger']) npc[key] = Math.max(0,npc[key]-dt)
  const sees = npc.visible && npc.distance <= 10
  const heard = noise > npc.distance
  if (sees || heard) {
    npc.alert = sees ? 6 : Math.max(3,npc.alert)
    npc.last.copy(camera.position)
  }
  if (npc.armed && sees && !npc.called && ['aggressive','felon'].includes(npc.role)) {
    npc.called=true
    for (const ally of actors) {
      if (ally===npc || !ally.armed || ally.alert || ally.actor.position.distanceToSquared(p)>42) continue
      ally.last.copy(p)
      ally.alert=3
      ally.plan=0
    }
  }
  if (npc.role==='vest' && npc.alert && npc.armed) {
    npc.look=npc.last
    if (sees) npc.rushed=true
    if (npc.route && (!npc.plan || npc.goal!=='rush')) planRoute(npc,actors,world,'rush')
    return
  }
  if (!npc.armed) {
    if (npc.drill || npc.assisting) {
      npc.goal='hostage'
      npc.path=[]
      npc.look=camera.position
      return
    }
    if (npc.threatened) {
      npc.path = []
      npc.fear = 5
      npc.goal = 'hostage'
      npc.look = actors.find(n=>n.target===npc)?.actor.position
    } else if (npc.route && (heard || npc.fear>0)) {
      if (heard) npc.fear = 5
      if (npc.goal !== 'escape' || npc.plan<=0) planRoute(npc,actors,world,'escape')
    } else if (npc.goal !== 'escape') npc.goal = 'hostage'
    return
  }
  if (npc.role==='training') { npc.look=camera.position; return }
  if (npc.role === 'volatile' && !npc.attempted && !npc.target && !npc.orders && !(heard && sees)) {
    npc.goal = 'crouch'
    if (sees) npc.look = npc.last
    return
  }
  if (sees && !npc.seen) {
    npc.seen = true
    npc.plan = 0
    npc.path = []
  }
  if (npc.health < 2 || npc.stagger) {
    npc.target = null
    npc.attempted = true
  }
  // An escalating suspect must actually see a nearby hostage and be spotted
  // by the officer first. The threat can be interrupted or physically blocked.
  if (npc.role === 'volatile' && !npc.attempted && !npc.target && sees) {
    let best = 5.5
    for (const other of actors) {
      if (other.armed || other.state !== 'watch' || other.threatened) continue
      const distance = other.actor.position.distanceTo(p)
      if (distance < best && clearShot(world, a.copy(p).setY(p.y+1.34),
        b.copy(other.actor.position).setY(other.actor.position.y+1.29-other.lower*.44), actors, npc, other)) {
        npc.target = other
        best = distance
      }
    }
    if (npc.target) {
      npc.attempted = true
      npc.drawTime = 1.05
      npc.path = []
    } else npc.attempted = true
  }
  if (npc.target) {
    const victim = npc.target.actor.position
    a.copy(p).y += 1.34
    b.copy(victim).y += 1.29-npc.target.lower*.44
    ray.set(a,line.subVectors(b,a).normalize())
    const center = aid.copy(camera.position)
    center.y -= .36
    ray.closestPointToPoint(center,nearest)
    const intervene = nearest.distanceTo(center)<.42 && nearest.distanceToSquared(a)<a.distanceToSquared(b)
    if (intervene || !clearShot(world,a,b,actors,npc,npc.target)) {
      npc.target = null
      npc.plan = 0
    } else {
      npc.look = victim
      npc.goal = 'threaten'
      npc.target.threatened = true
      npc.drawTime -= dt
      npc.shooting = true
      return
    }
  }
  if (npc.alert) npc.look = npc.last
  if (npc.route && !npc.plan) {
    const goal = !npc.alert ? 'patrol' : npc.cover ? 'cover' : sees ? 'flank' : 'search'
    planRoute(npc,actors,world,goal)
  }
  if (sees && !npc.stagger) {
    a.copy(p).y += 1.33
    npc.shooting = clearShot(world,a,camera.position,actors,npc)
  }
}

export function advance(npc, actors, world, camera, dt) {
  const pos = npc.actor.position
  npc.moving = false
  if (npc.state !== 'watch' || npc.stagger || npc.target || !npc.path?.length) return
  const dest = npc.path[0]
  const speed = npc.goal==='rush' ? 3.45 : npc.goal === 'patrol' ? .82 : npc.armed ? (npc.shooting ? 1.32 : 2.06) : 2.25
  const d = Math.hypot(dest.x-pos.x,dest.z-pos.z)
  const scale = Math.min(1,dt*speed/Math.max(d,.001))
  before.copy(pos)
  world.move(pos,(dest.x-pos.x)*scale,(dest.z-pos.z)*scale,1.77,actors)
  if (Math.hypot(pos.x-camera.position.x,pos.z-camera.position.z)<.6) pos.copy(before)
  npc.moving = pos.distanceToSquared(before)>1e-7
  if (npc.moving) npc.heading = Math.atan2(pos.x-before.x,pos.z-before.z)
  if (pos.distanceToSquared(dest) < .013) npc.path.shift()
  else if (!npc.moving) {
    const leaf = npc.alert && npc.armed && world.doors?.blocked(dest)
    if (leaf && !leaf.goal) world.doors.toggle(leaf,pos)
    npc.path = []
    npc.plan = Math.min(npc.plan,.24)
  }
}
