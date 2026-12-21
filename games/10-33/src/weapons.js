import * as THREE from 'three'
import { fitModel, findClip, prepareModel } from './assets.js'
import { mount } from './config.js'
import { patrolArms } from './models/arms.js'
import { reloadTime } from './patrol.js'
import { patrolRifle } from './models/rifle.js'
import { group } from './scenery/paint.js'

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

// The camera lives in a separate render pass. Clearing depth keeps the rig
// in front of the environment regardless of the distance to a wall.
export function createWeapons(camera, assets) {
  const scene = new THREE.Scene()
  scene.add(camera, new THREE.HemisphereLight(0xb6caff, 0x84607e, 1.92))
  const key = new THREE.DirectionalLight(0xffd2a5, 1.6)
  key.position.set(-1, 1, -1)
  scene.add(key)
  const rig = group(camera)
  let local = !assets.rifle || assets.rifle.root.name === 'patrol-rifle'
  const grip = group(rig)
  const resting = new THREE.Vector3(.138, -.159, -.431)
  const flash = new THREE.Mesh(new THREE.OctahedronGeometry(.048), new THREE.MeshBasicMaterial({color:0xffe4a4}))
  flash.scale.set(.7, .93, 2.2)
  flash.position.set(0,.004,-.558)
  grip.add(flash)
  const light = new THREE.PointLight(0xffb14a,0,1.5)
  light.position.set(-.15,.08,-.29)
  grip.add(light)
  let support, magazine
  let mixer, toggleAttachment = () => false
  for (const id of ['arms', 'rifle']) {
    const item = prepareModel(assets[id], ({ root, clips }) => {
      const toggle = id === 'rifle' && configureAttachments(root)
      if (id === 'rifle' && root.name === 'patrol-rifle') {
        magazine = root.getObjectByName('AK-47 Magazine V1')
        toggleAttachment = toggle
        return root
      }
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
    if (id === 'arms' && !item) {
      const arms = patrolArms()
      support = arms.getObjectByName('Support')
      grip.add(arms)
    } else if (id === 'rifle' && item && local) grip.add(item)
    else if (id === 'rifle' && !item) {
      local = true
      const rifle = patrolRifle()
      grip.add(rifle)
      magazine = rifle.getObjectByName('Magazine')
      toggleAttachment = configureAttachments(rifle)
    } else rig.add(item)
  }
  if (!local && support) support.parent.position.set(.04, -.055, -.12)
  rig.traverse(mesh => { if (mesh.isMesh) mesh.frustumCulled = false })
  let phase = 0, zoom = 0, kick = 0
  return {
    rig, mixer, toggleAttachment,
    prepare(renderer) { return renderer.compileAsync(scene,camera) },
    fire() { kick = Math.min(1, kick + .79) },
    update(dt, speed, time, state) {
      const damp = THREE.MathUtils.damp
      zoom = damp(zoom, state.aiming ? 1 : 0, 26, dt)
      const loading = state.reload / reloadTime
      const tilt = Math.sin(loading * Math.PI)
      const change = Math.pow(tilt, 4)
      grip.position.copy(resting)
      grip.position.x *= 1 - zoom
      grip.position.y += .093*zoom
      grip.position.z += .055*zoom
      grip.rotation.set(.083*(1-zoom)+.006*zoom, .192*(1-zoom), -.047*(1-zoom))
      if (magazine) magazine.position.y = -.32*change / magazine.parent.scale.y
      if (support) {
        support.position.y = -305*change
        support.position.z = 134*tilt
        support.position.x = -29*tilt
      }
      flash.visible = state.flash > 0
      light.intensity = flash.visible ? .45 : 0
      rig.rotation.set(kick*.067 - .18*tilt, .28*tilt, -.63*tilt)
      rig.position.z = kick*.046 + .045*tilt
      kick = damp(kick,0,19,dt)
      mixer?.update(dt)
      phase += speed * dt * 2.7
      rig.position.x = Math.cos(phase) * speed * .0019 * (1-zoom) - (local ? 0 : .164*zoom)
      rig.position.y = (Math.sin(time * 2) * .002 + Math.sin(phase * 2) * speed * .0012) * (1-zoom) + (local ? 0 : .074*zoom)
    },
    render(renderer) {
      renderer.autoClear = false
      renderer.clearDepth()
      renderer.render(scene, camera)
      renderer.autoClear = true
    },
  }
}
