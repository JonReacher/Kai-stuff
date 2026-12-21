import * as THREE from 'three'
import { prepareModel } from './assets.js'
import { CollisionWorld } from './collision.js'
import { mapSettings } from './config.js'
import { buildStation } from './scenery/station.js'
import { sixTwelve } from './scenery/six-twelve.js'
import { addSky, wetRoad } from './scenery/night.js'

const down = new THREE.Vector3(0, -1, 0)
const up = new THREE.Vector3(0, 1, 0)
const standing = 1.8

function spaced(points, count, spacing) {
  const result = []
  for (const p of points) {
    if (result.every(q => q.distanceTo(p) > spacing)) result.push(p)
    if (result.length === count) break
  }
  return result
}

function nearest(points, target) {
  return points.slice().sort((a, b) => a.distanceToSquared(target) - b.distanceToSquared(target))
}

// Sample vertically to infer the dominant walkable floor even under a roof.
// Layout settings can override every heuristic without editing the model.
export function planMap(root, world, settings) {
  const { max, min } = world.bounds
  const center = world.bounds.getCenter(new THREE.Vector3())
  const surfaces = [], levels = new Map()
  const step = Math.max(.75, (max.x - min.x) / 46, (max.z - min.z) / 46)
  for (let x = min.x + step / 2; x < max.x; x += step) {
    for (let z = min.z + step / 2; z < max.z; z += step) {
      const origin = new THREE.Vector3(x, max.y + 1, z)
      for (let i = 0; i < 18 && origin.y > min.y; i++) {
        const hit = world.cast(origin, down, origin.y - min.y + .01)
        if (!hit) break
        origin.y = hit.point.y - .035
        if (Math.abs(hit.face.normal.y) < .82) continue
        const y = Math.round(hit.point.y * 4) / 4
        surfaces.push(hit.point)
        if (world.clear(hit.point, standing)) levels.set(y, (levels.get(y) ?? 0) + 1)
      }
    }
  }
  const floorY = [...levels].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0]
  const floor = surfaces.filter(p => Math.abs(p.y - floorY) < .4 && world.ground(p, standing))
  if (!floor.length) throw new Error('No walkable floor. Check map scale.')
  // Distinguish an enclosed shop from an open canopy over the pumps.
  const covered = floor.filter(p => world.cast(p, up, 5))
  const directions = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(-1, 0, 0),
    new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, -1)]
  const indoors = covered.filter(p => {
    const eye = p.clone().addScaledVector(up, 1.52)
    return directions.filter(dir => world.cast(eye, dir, 14)).length >= 3
  })
  const interior = indoors.length >= 4 ? indoors : covered
  const fixtures = []
  root.traverseVisible(child => {
    if (!/counter|shel(f|v)|register|checkout|rack/i.test(child.name)) return
    const b = new THREE.Box3().setFromObject(child)
    if (b.isEmpty()) return
    const p = b.getCenter(new THREE.Vector3())
    p.y = b.max.y
    if (p.y < floorY + .42 || p.y > floorY + 1.85) return
    const top = world.cast(p.addScaledVector(up, .18), down, .35)
    if (top && Math.abs(top.face.normal.y) > .85) fixtures.push(top.point)
  })
  const store = settings.storeCenter ? new THREE.Vector3(...settings.storeCenter)
    : fixtures[0] ?? nearest(interior, center)[0] ?? nearest(floor, center)[0]
  const candidates = nearest(interior.length >= 4 ? interior : floor, store)
  const roomy = spaced(candidates, 4, 1.5)
  const people = settings.people?.map(p => new THREE.Vector3(...p)) ??
    (roomy.length >= 3 ? roomy : spaced([...candidates, ...nearest(floor, store)], 4, .84))
  const tops = surfaces.filter(p => p.y > floorY + .58 && p.y < floorY + 1.66
    && p.distanceTo(store) < 10 && world.cast(p, up, 4.8)
    && !world.cast(p, up, .3))
  const pickups = settings.pickups?.map(p => new THREE.Vector3(...p)) ??
    spaced([...fixtures, ...nearest(tops, store), ...candidates.slice(4)], 4, 1.25)
  const desired = settings.spawn ? new THREE.Vector3(...settings.spawn) : store.clone().add(new THREE.Vector3(0, 0, 9))
  const spawn = settings.spawn && world.ground(desired, standing) ? desired : nearest(floor, desired)[0]
  const focus = store.clone()
  focus.y = spawn.y
  return { spawn, focus, pickups, people, patrolAxis: new THREE.Vector3(1, 0, 0) }
}

export function lightStation(scene, { spawn, focus }) {
  scene.add(new THREE.HemisphereLight(0xd6ede9, 0x544a47, 1.14))
  const moon = new THREE.DirectionalLight(0x93bdd4, .95)
  moon.position.set(-6, 10, 4)
  scene.add(moon)
  const lot = spawn.clone().lerp(focus, .47)
  const store = focus
  for (const [position, x, y, color, power] of [
    [lot, -4, 4, 0xffa565, 42], [lot, 4, 4, 0x82adff, 48],
    [store, -3, 2.85, 0xffe5ab, 28], [store, 3, 2.85, 0xffeed5, 28],
  ]) {
    const light = new THREE.PointLight(color, power, 12)
    light.position.copy(position).add(new THREE.Vector3(x, y, 0))
    scene.add(light)
  }
}

export function createLevel(scene, map) {
  scene.fog = new THREE.FogExp2(0x15252a, .025)
  addSky(scene)
  let layout = prepareModel(map, ({ root }) => {
    if (root.name === 'six-twelve') {
      const plan = sixTwelve(root)
      scene.add(root)
      return { root, ...plan, imported: true, station: true, reflect: wetRoad(scene,root) }
    }
    root.scale.multiplyScalar(mapSettings.scale)
    root.rotation.y += mapSettings.yaw
    const world = new CollisionWorld(root, mapSettings.ignoreCollision)
    const plan = planMap(root, world, mapSettings)
    scene.add(root)
    return { root, world, ...plan, imported: true }
  })
  if (!layout) {
    layout = buildStation(scene)
    layout.world = new CollisionWorld(layout.colliders)
    layout.world.doors=layout.doors
  }
  lightStation(scene, layout)
  return layout
}
