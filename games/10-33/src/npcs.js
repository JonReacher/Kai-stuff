import * as THREE from 'three'
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js'
import { findClip, fitModel, prepareModel } from './assets.js'
import { mount } from './config.js'
import { group, texture, panel } from './scenery/paint.js'
import { person } from './models/people.js'
import { makeRoutes } from './navigation.js'
import { advance } from './behavior.js'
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

export function createNPCs(scene, level, model, pack = []) {
  const shadow = typeof document !== 'undefined' && texture(32,32,ctx => {
    const grad = ctx.createRadialGradient(16,16,0,16,16,16)
    grad.addColorStop(0,'#140c21c8')
    grad.addColorStop(1,'#140c2100')
    ctx.fillStyle = grad
    ctx.fillRect(0,0,32,32)
  })
  const route = level.world && makeRoutes(level)
  const cast = [0, [1,2,5][Math.floor(Math.random()*3)], Math.random()<.5 ? 3 : 6, 7]
  // Do not let a particular outfit reveal whether someone is carrying a gun.
  for (let i=cast.length-1;i>0;i--) {
    const swap = Math.floor(Math.random()*(i+1))
    const file = cast[swap]
    cast[swap] = cast[i]
    cast[i] = file
  }
  const actors = level.people.map((position, i) => {
    const armed = i === 0 || i === level.people.length - 1
    const file = pack[cast[i]]
    const rig = file && person(file,armed)
    const imported = !rig && prepareModel(model, cloneWorker)
    const { visual, clone, clips } = rig ? {visual:rig.mesh,clone:rig.mesh,clips:[]} : imported ?? cloneWorker(worker(armed,i))
    const actor = group(scene, position.x, position.y, position.z)
    actor.add(visual)
    if (shadow) {
      const blob = panel(actor, shadow,0,.035,0,1.21,.97)
      blob.rotation.x = -Math.PI/2
      blob.material.depthWrite = false
    }
    const mixer = new THREE.AnimationMixer(clone)
    const idle = findClip(clips, /idle|stand|breath/i) ?? clips[0]
    const walk = findClip(clips, /patrol|walk/i)
    if (idle) {
      const action = mixer.clipAction(idle)
      action.time = idle.duration * (i * .23)
      action.play()
    }
    const roles = i === 0 ? ['wary','wary','nervous','volatile','defiant'] : ['volatile','volatile','nervous','defiant','wary']
    return { actor, mixer, rig, height: rig?.mesh.userData.height ?? 1.76, route, start: position.clone(), roles, side: i%2 ? 1 : -1, visual,
      armed, clone, imported: !!imported, idle, walk, walking: false, state: 'watch' }
  })

  let backup
  const watch = {armed:false,state:'watch',lower:0}
  if (pack[4] && level.station) {
    backup = person(pack[4],false)
    backup.mesh.position.set(3.72,0,-4.64)
    backup.mesh.rotation.y=2.6
    scene.add(backup.mesh)
    backup.pose(watch,1,0)
    level.world.blockers.push(new THREE.Box3(new THREE.Vector3(3.55,0,-4.81),new THREE.Vector3(3.89,1.76,-4.47)))
  }
  return {
    actors,
    update(dt, camera) {
      if (backup) backup.pose(watch,dt,actors[0].mixer.time)
      for (const npc of actors) {
        const { actor, mixer, walk, idle } = npc
        advance(npc,actors,level.world,camera,dt)
        const moving = npc.moving
        mixer.timeScale = moving && npc.alert ? 1.6 : 1
        if (moving !== npc.walking && walk && idle) {
          mixer.clipAction(moving ? idle : walk).fadeOut(.18)
          mixer.clipAction(moving ? walk : idle).reset().fadeIn(.18).play()
        }
        npc.walking = moving
        mixer.update(dt)
        if (npc.rig) npc.rig.pose(npc,dt,mixer.time)
        else if (!npc.imported) poseWorker(npc, dt, mixer.time)
        const goal = npc.look ? Math.atan2(npc.look.x-actor.position.x,npc.look.z-actor.position.z)
          : moving ? npc.heading : actor.rotation.y
        const delta = goal - actor.rotation.y
        actor.rotation.y += Math.atan2(Math.sin(delta), Math.cos(delta)) * (1-Math.exp(-11*dt))
        const down = npc.state === 'down'
        npc.visual.rotation.x = THREE.MathUtils.damp(npc.visual.rotation.x, down ? -1.53 : 0, 9, dt)
        npc.visual.position.y = THREE.MathUtils.damp(npc.visual.position.y, down ? .23 : !npc.rig ? -.44*npc.lower : 0, 10, dt)
      }
    },
  }
}
