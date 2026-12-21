import * as THREE from 'three'
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js'
import { findClip, fitModel, prepareModel } from './assets.js'
import { mount } from './config.js'
import { group, texture, panel } from './scenery/paint.js'
import { worker, poseWorker } from './models/worker.js'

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
  const shadow = typeof document !== 'undefined' && texture(32,32,ctx => {
    const grad = ctx.createRadialGradient(16,16,0,16,16,16)
    grad.addColorStop(0,'#140c21c8')
    grad.addColorStop(1,'#140c2100')
    ctx.fillStyle = grad
    ctx.fillRect(0,0,32,32)
  })
  const actors = level.people.map((position, i) => {
    const armed = i === 0 || i === level.people.length - 1
    const imported = prepareModel(model, cloneWorker)
    const { visual, clone, clips } = imported ?? cloneWorker(worker(armed,i))
    const actor = group(scene, position.x, position.y, position.z)
    actor.add(visual)
    if (shadow) {
      const blob = panel(actor, shadow,0,.035,0,1.21,.97)
      blob.rotation.x = -Math.PI/2
      blob.material.depthWrite = false
    }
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
    return { actor, mixer, patrol, start: position.clone(), direction, sign: 1, visual,
      armed, clone, imported: !!imported, idle, walk, walking: patrol, state: 'watch' }
  })
  const before = new THREE.Vector3()
  return {
    actors,
    update(dt, camera) {
      for (const npc of actors) {
        const { actor, direction, sign, start, mixer, walk, idle } = npc
        const watching = npc.armed && npc.visible && npc.distance < 10
        const moving = npc.patrol && !watching && npc.state === 'watch'
        if (moving !== npc.walking && walk && idle) {
          mixer.clipAction(moving ? idle : walk).fadeOut(.18)
          mixer.clipAction(moving ? walk : idle).reset().fadeIn(.18).play()
        }
        npc.walking = moving
        mixer.update(dt)
        if (!npc.imported) poseWorker(npc, dt, mixer.time)
        if (moving) {
          const step = sign * dt * .63
          before.copy(actor.position)
          level.world.move(actor.position, direction.x * step, direction.z * step, 1.77)
          if (camera && Math.hypot(actor.position.x-camera.position.x, actor.position.z-camera.position.z) < .46) {
            actor.position.copy(before)
          }
          if (actor.position.distanceTo(start) > 1.02 || actor.position.distanceTo(before) < Math.abs(step) * .25) npc.sign *= -1
        }
        const goal = moving ? Math.atan2(direction.x * npc.sign, direction.z * npc.sign)
          : camera && npc.visible ? Math.atan2(camera.position.x-actor.position.x, camera.position.z-actor.position.z) : 0
        const delta = goal - actor.rotation.y
        actor.rotation.y += Math.atan2(Math.sin(delta), Math.cos(delta)) * (1-Math.exp(-11*dt))
        const down = npc.state === 'down'
        npc.visual.rotation.x = THREE.MathUtils.damp(npc.visual.rotation.x, down ? -1.53 : 0, 9, dt)
        npc.visual.position.y = THREE.MathUtils.damp(npc.visual.position.y, down ? .23 : 0, 10, dt)
      }
    },
  }
}
