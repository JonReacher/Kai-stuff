import * as THREE from 'three'
import { fitModel, prepareModel } from './assets.js'
import { mount } from './config.js'
import { box, batch, label, panel } from './scenery/paint.js'

function ammoTemplate(model) {
  if (model) {
    const meshes = []
    model.root.traverse(obj => { if (obj.isMesh) meshes.push(obj) })
    const part = meshes.find(m => m.name === mount.ammoMesh) ??
      meshes.find(m => /box|crate|case|carton/i.test(m.name))
    const root = (part ?? model.root).clone()
    root.position.set(0, 0, 0)
    const item = fitModel(root, { size: .38 })
    item.position.y = -new THREE.Box3().setFromObject(item).min.y
    return item
  }
  const item = new THREE.Group()
  box(item, 0x526344, 0, .105, 0, .38, .21, .245)
  box(item, 0x303a31, 0, .178, 0, .391, .021, .251)
  box(item, 0x91a662, 0, .207, 0, .398, .044, .257)
  box(item, 0x252734, 0, .274, 0, .156, .02, .027)
  const stencil = label('AMMO', '#ffe495')
  for (const side of [-1, 1]) {
    box(item, 0x333636, side*.069, .25, 0, .017, .053, .025)
    box(item, 0xffc739, side*.146, .213, 0, .035, .044, .261)
    box(item, 0x242b2f, side*.196, .174, 0, .027, .086, .079)
    box(item, 0xb5b8ac, side*.21, .162, 0, .009, .018, .06)
    panel(item, stencil, 0, .093, side * .125, .324, .11, side < 0 ? Math.PI : 0)
  }
  batch(item)
  return item
}

export function createPickups(scene, level, model) {
  const template = prepareModel(model, ammoTemplate) ?? ammoTemplate(null)
  const boxes = level.pickups.map(position => {
    const anchor = new THREE.Group()
    anchor.position.copy(position)
    anchor.add(template.clone())
    scene.add(anchor)
    const bounds = new THREE.Box3().setFromObject(anchor).expandByScalar(.064)
    return { anchor, bounds }
  })
  const items = [...boxes]
  const ray = new THREE.Ray()
  const hit = new THREE.Vector3()
  let reserve = 60

  function target(camera, surfaceDistance) {
    ray.origin.copy(camera.position)
    camera.getWorldDirection(ray.direction)
    let nearest = surfaceDistance === undefined
      ? level.world.cast(ray.origin,ray.direction,2.55)?.distance ?? 2.55
      : Math.min(2.55,surfaceDistance)
    let selected
    for (const item of items) {
      if (!ray.intersectBox(item.bounds, hit)) continue
      const distance = hit.distanceTo(ray.origin)
      if (distance >= nearest) continue
      nearest = distance
      selected = item
    }
    return selected
  }

  return {
    target,
    reset() {
      reserve = 60
      items.splice(0, items.length, ...boxes)
      for (const item of items) if (!item.anchor.parent) scene.add(item.anchor)
    },
    take(count) {
      const amount = Math.min(count, reserve)
      reserve -= amount
      return amount
    },
    get reserve() { return reserve },
    collect(camera, item = target(camera)) {
      if (!item) return false
      item.anchor.removeFromParent()
      items.splice(items.indexOf(item), 1)
      reserve += 30
      return true
    },
  }
}
