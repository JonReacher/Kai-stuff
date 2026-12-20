import * as THREE from 'three'
import { fitModel, findClip, prepareModel } from './assets.js'
import { mount } from './config.js'
import { batch, box, group } from './scenery/paint.js'

const categories = {
  optic: /scope|optic|sight.*dot|red.?dot|acog|holo|reflex|eotech|aimpoint|pso/i,
  magazine: /magazine|mag(?![a-z])|drum|clip/i,
  stock: /stock|butt|folding/i,
  muzzle: /suppres|silencer|brake|compensator/i,
  accessory: /laser|flash.?light|foregrip|bipod/i,
}

// Keep the parts of a named attachment group together. Unknown meshes are
// left on because they may form the receiver, barrel or other essential parts.
export function configureAttachments(root, settings = mount) {
  const parts = new Map()
  root.traverse(mesh => {
    if (!mesh.isMesh) return
    let part = mesh, category
    for (let node = mesh; node && node !== root; node = node.parent) {
      const match = Object.keys(categories).find(key => categories[key].test(node.name))
      if (match && !node.isMesh && /magazines|mags|stocks|scopes|optics|attachments/i.test(node.name)) {
        // A variants folder can hold unrelated names, e.g. Stocks/Type01.
        if (!category) {
          category = match
          while (part.parent !== node) part = part.parent
        }
        break
      }
      if (match && (!category || match === category)) {
        category = match
        part = node
      }
      if (settings.alwaysHide.includes(node.name) || settings.alwaysShow.includes(node.name)) {
        part = node
        break
      }
    }
    if (category || settings.alwaysHide.includes(part.name) || settings.alwaysShow.includes(part.name)) {
      parts.set(part, category)
    }
  })
  for (const category of Object.keys(categories)) {
    const options = [...parts.keys()].filter(node => parts.get(node) === category)
    const available = options.filter(node => !settings.alwaysHide.includes(node.name))
    const standard = available.find(node => settings.alwaysShow.includes(node.name)) ??
      available.find(node => /base|default|standard|wood|30rd|original/i.test(node.name)) ?? available[0]
    for (const node of options) {
      node.visible = ['magazine', 'stock'].includes(category) && node === standard
    }
  }
  for (const node of parts.keys()) {
    if (settings.alwaysHide.includes(node.name)) node.visible = false
    if (settings.alwaysShow.includes(node.name)) node.visible = true
  }
  return function toggleAttachment(name, enabled) {
    let part = root.getObjectByName(name)
    if (!part || part === root) return false
    // The overlay lists mesh names, including meshes in hidden groups.
    for (let node = part.parent; node !== root; node = node.parent) {
      if (parts.has(node)) part = node
    }
    const show = enabled ?? !part.visible
    const category = parts.get(part)
    if (show && category && category !== 'accessory') {
      for (const [other, kind] of parts) if (kind === category) other.visible = false
    }
    part.visible = show
    return part.visible
  }
}

function boxRifle() {
  const rifle = new THREE.Group()
  const steel = 0x24273a
  box(rifle, steel, 0, 0, 0, .079, .105, .397)
  box(rifle, 0x444359, 0, .055, 0, .071, .014, .367)
  box(rifle, 0x85503c, 0, -.009, -.242, .08, .085, .197)
  box(rifle, 0xbb7049, 0, .019, -.242, .083, .018, .191)
  for (let i = 0; i < 4; i++) box(rifle, 0x472733, 0, .015, -.233 - .029*i, .085, .016, .018)
  box(rifle, 0x181a29, 0, -.015, -.411, .031, .032, .215)
  box(rifle, steel, 0, .033, -.44, .024, .106, .029)
  box(rifle, steel, 0, .08, -.448, .045, .02, .038)
  box(rifle, 0x242336, 0, .035, -.3, .038, .036, .262)
  box(rifle, 0x121527, 0, -.12, -.089, .054, .195, .079).rotation.x = .23
  box(rifle, 0x222239, 0, .078, -.079, .057, .036, .064)
  box(rifle, 0x726578, 0, .091, -.076, .047, .013, .041)
  box(rifle, 0x151828, -.045, .006, .046, .012, .02, .158)
  box(rifle, 0x251d30, 0, -.093, .102, .055, .141, .058)
  box(rifle, 0x543039, 0, -.028, .286, .076, .095, .219)
  batch(rifle)
  rifle.position.set(.182, -.207, -.535)
  rifle.rotation.set(.055, .164, -.062)
  return rifle
}

function boxArms() {
  const arms = new THREE.Group()
  const left = group(arms, .004, -.317, -.543, -.58)
  const right = group(arms, .253, -.348, -.273, .29)
  for (const arm of [left, right]) {
    arm.rotation.x = .28
    box(arm, 0x202849, 0, 0, 0, .139, .138, .48)
    box(arm, 0x11182e, 0, 0, -.174, .146, .144, .097)
    box(arm, 0x3c4261, 0, .065, -.146, .136, .026, .044)
    box(arm, 0x322c3a, 0, .019, -.276, .124, .128, .145)
    for (let i = 0; i < 4; i++) box(arm, 0x514352, .02, .091, -.341 + i * .035, .115, .065, .029)
  }
  batch(arms)
  return arms
}

// The camera lives in a separate render pass. Clearing depth keeps the rig
// in front of the environment regardless of the distance to a wall.
export function createWeapons(camera, assets) {
  const scene = new THREE.Scene()
  scene.add(camera, new THREE.HemisphereLight(0xb6caff, 0x84607e, 1.92))
  const key = new THREE.DirectionalLight(0xffd2a5, 1.6)
  key.position.set(-1, 1, -1)
  scene.add(key)
  const rig = group(camera)
  let mixer, toggleAttachment = () => false
  for (const id of ['arms', 'rifle']) {
    const item = prepareModel(assets[id], ({ root, clips }) => {
      const toggle = id === 'rifle' && configureAttachments(root)
      const mounted = fitModel(root, mount[id])
      mounted.position.set(...mount[id].offset)
      if (id === 'arms') {
        mixer = new THREE.AnimationMixer(root)
        const idle = findClip(clips, /idle/i) ?? clips[0]
        if (idle) mixer.clipAction(idle).play()
      } else {
        toggleAttachment = toggle
      }
      return mounted
    })
    rig.add(item ?? (id === 'arms' ? boxArms() : boxRifle()))
  }
  rig.traverse(mesh => { if (mesh.isMesh) mesh.frustumCulled = false })
  let phase = 0
  return {
    rig, mixer, toggleAttachment,
    update(dt, speed, time) {
      mixer?.update(dt)
      phase += speed * dt * 2.7
      rig.position.x = Math.cos(phase) * speed * .0019
      rig.position.y = Math.sin(time * 2) * .002 + Math.sin(phase * 2) * speed * .0012
    },
    render(renderer) {
      renderer.autoClear = false
      renderer.clearDepth()
      renderer.render(scene, camera)
      renderer.autoClear = true
    },
  }
}
