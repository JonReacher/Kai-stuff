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
  box(item, 0x536a43, 0, .105, 0, .38, .21, .245)
  box(item, 0xa7ae5d, 0, .198, 0, .393, .049, .257)
  box(item, 0xffd964, 0, .213, 0, .087, .024, .261)
  for (const side of [-1, 1]) {
    panel(item, label('AMMO', '#ffe495'), 0, .097, side * .125, .324, .112, side < 0 ? Math.PI : 0)
  }
  batch(item)
  return item
}

export function createPickups(scene, level, model) {
  const template = prepareModel(model, ammoTemplate) ?? ammoTemplate(null)
  const items = level.pickups.map(position => {
    const anchor = new THREE.Group()
    anchor.position.copy(position)
    anchor.add(template.clone())
    scene.add(anchor)
    const bounds = new THREE.Box3().setFromObject(anchor).expandByScalar(.064)
    return { anchor, bounds }
  })
  const ray = new THREE.Ray()
  const hit = new THREE.Vector3()
  let reserve = 60

  function target(camera) {
    ray.origin.copy(camera.position)
    camera.getWorldDirection(ray.direction)
    let nearest = level.world.cast(ray.origin, ray.direction, 2.55)?.distance ?? 2.55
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
    get reserve() { return reserve },
    collect(camera) {
      const item = target(camera)
      if (!item) return false
      item.anchor.removeFromParent()
      items.splice(items.indexOf(item), 1)
      reserve += 30
      return true
    },
  }
}
