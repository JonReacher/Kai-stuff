import * as THREE from 'three'
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js'
import { findClip, fitModel, prepareModel } from './assets.js'
import { mount } from './config.js'
import { box, group } from './scenery/paint.js'

function boxWorker(index) {
  const suit = [0xd79637, 0xb6bfaa, 0xbc693c, 0xe7ba40][index % 4]
  const root = new THREE.Group()
  const torso = group(root, 0, .82, 0)
  torso.name = 'Torso'
  box(torso, suit, 0, .284, 0, .502, .646, .342)
  box(torso, 0x333348, 0, .052, 0, .516, .09, .36)
  box(torso, suit, 0, .739, 0, .405, .433, .404)
  box(torso, 0x232437, 0, .732, .15, .357, .252, .158)
  box(torso, 0x65758e, 0, .788, .238, .281, .071, .021)
  box(torso, 0x0e1532, 0, .581, .19, .169, .136, .19)
  box(torso, 0x464556, 0, .357, -.194, .346, .502, .201)
  for (const side of [-1, 1]) {
    box(torso, suit, side * .316, .277, 0, .152, .557, .235)
    box(torso, 0x232342, side * .316, -.023, .024, .158, .165, .222)
    const leg = group(root, side * .129, .831, 0)
    leg.name = side > 0 ? 'Left' : 'Right'
    box(leg, suit, 0, -.312, 0, .205, .635, .277)
    box(leg, 0x221e36, 0, -.708, .02, .223, .24, .319)
  }
  const clips = [
    new THREE.AnimationClip('Idle', 3, [new THREE.NumberKeyframeTrack('Torso.position[y]', [0, 1.5, 3], [.82, .837, .82])]),
    new THREE.AnimationClip('Patrol', 1, ['Left', 'Right'].map((leg, i) =>
      new THREE.NumberKeyframeTrack(leg + '.rotation[x]', [0, .5, 1], i ? [.24, -.24, .24] : [-.24, .24, -.24]))),
  ]
  return { root, clips }
}

function cloneWorker({ root, clips }) {
  const clone = SkeletonUtils.clone(root)
  const variant = mount.npcVariant && clone.getObjectByName(mount.npcVariant)
  if (variant) {
    clone.traverse(mesh => {
      if (mesh.isMesh) mesh.visible = !!variant.getObjectById(mesh.id)
    })
  }
  const visual = fitModel(clone, { size: 1.76, byHeight: true })
  return { visual, clone, clips }
}

export function createNPCs(scene, level, model) {
  const actors = level.people.map((position, i) => {
    const { visual, clone, clips } = prepareModel(model, cloneWorker) ?? cloneWorker(boxWorker(i))
    const actor = group(scene, position.x, position.y, position.z)
    actor.add(visual)
    const mixer = new THREE.AnimationMixer(clone)
    const patrol = i % 2 === 1
    const idle = findClip(clips, /idle|stand|breath/i) ?? clips[0]
    const walk = findClip(clips, /patrol|walk/i)
    const clip = patrol ? walk ?? idle : idle
    if (clip) {
      const action = mixer.clipAction(clip)
      action.time = clip.duration * (i * .23)
      action.play()
    }
    const direction = level.patrolAxis.clone()
    return { actor, mixer, patrol, start: position.clone(), direction, sign: 1 }
  })
  const before = new THREE.Vector3()
  return {
    actors,
    update(dt) {
      for (const npc of actors) {
        npc.mixer.update(dt)
        if (!npc.patrol) continue
        const { actor, direction, sign, start } = npc
        const step = sign * dt * .63
        before.copy(actor.position)
        level.world.move(actor.position, direction.x * step, direction.z * step, 1.77)
        if (actor.position.distanceTo(start) > 1.02 || actor.position.distanceTo(before) < Math.abs(step) * .25) {
          npc.sign *= -1
        }
        actor.rotation.y = Math.atan2(direction.x * npc.sign, direction.z * npc.sign)
      }
    },
  }
}
