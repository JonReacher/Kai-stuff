import * as THREE from 'three'
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js'
import { findClip, fitModel, prepareModel } from './assets.js'
import { mount } from './config.js'
import { group, texture, panel, box, batch } from './scenery/paint.js'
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
  const route = level.world && (level.routes ??= makeRoutes(level))
  const cast = pack.map((_,i)=>i).filter(i=>!pack[i].name.includes('Police'))
  // Do not let a particular outfit reveal whether someone is carrying a gun.
  for (let i=cast.length-1;i>0;i--) {
    const swap = Math.floor(Math.random()*(i+1))
    const file = cast[swap]
    cast[swap] = cast[i]
    cast[i] = file
  }
  const actors = level.people.map((position, i) => {
    const armed = level.roles ? !!level.roles[i] : i===0 || i===level.people.length-1
    const file = i===level.officer ? pack.find(f=>f.name.includes('Police')) : pack[cast[i%cast.length]]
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
    let evidence, vest
    if (armed) {
      evidence=group(scene)
      box(evidence,0x262531,0,.032,0,.254,.06,.059)
      box(evidence,0x716872,0,.063,0,.246,.009,.027)
      box(evidence,0x251c28,.081,.026,.061,.063,.05,.135,-.15)
      batch(evidence)
      evidence.visible=false
      vest=group(actor,0,1.26,0)
      box(vest,0x282731,0,0,0,.418,.476,.307)
      box(vest,0xc6712c,0,.08,0,.431,.084,.321)
      box(vest,0xae3422,0,-.12,.168,.065,.044,.012)
      batch(vest)
      vest.visible=false
    }
    const roles = level.roles?.[i] ?? (i === 0 ? ['wary','wary','nervous','volatile','defiant'] : ['volatile','volatile','nervous','defiant','wary'])
    return { actor, mixer, rig, evidence, vest, drill:level.drill, height: rig?.mesh.userData.height ?? 1.76, route, start: position.clone(), roles, side: i%2 ? 1 : -1, visual,
      armed, clone, imported: !!imported, idle, walk, walking: false, state: 'watch' }
  })

  const frustum=new THREE.Frustum(),clip=new THREE.Matrix4()
  const sphere=new THREE.Sphere(new THREE.Vector3(),1.64)
  return {
    actors,
    update(dt, camera) {
      frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
      for (const npc of actors) {
        const { actor, mixer, walk, idle } = npc
        advance(npc,actors,level.world,camera,dt)
        if (npc.vest) {
          npc.vest.visible = npc.role==='vest' && npc.state!=='down'
          npc.vest.position.y=1.26-npc.lower*.44
        }
        sphere.center.copy(actor.position).y+=.8
        // Full simulation remains live. Off-camera skeletons can share ticks,
        // with a synchronous refresh on the first potentially visible frame.
        npc.poseAge=(npc.poseAge ?? 0)+dt
        if (!frustum.intersectsSphere(sphere) && npc.poseAge<.13) continue
        const poseTime=npc.poseAge
        npc.poseAge=0
        const moving = npc.moving
        mixer.timeScale = moving && npc.alert ? 1.6 : 1
        if (moving !== npc.walking && walk && idle) {
          mixer.clipAction(moving ? idle : walk).fadeOut(.18)
          mixer.clipAction(moving ? walk : idle).reset().fadeIn(.18).play()
        }
        npc.walking = moving
        mixer.update(poseTime)
        if (npc.rig) npc.rig.pose(npc,poseTime,mixer.time)
        else if (!npc.imported) poseWorker(npc, poseTime, mixer.time)
        const goal = npc.look ? Math.atan2(npc.look.x-actor.position.x,npc.look.z-actor.position.z)
          : moving ? npc.heading : actor.rotation.y
        const delta = goal - actor.rotation.y
        actor.rotation.y += Math.atan2(Math.sin(delta), Math.cos(delta)) * (1-Math.exp(-11*poseTime))
        const down = npc.state === 'down'
        npc.visual.rotation.x = THREE.MathUtils.damp(npc.visual.rotation.x, down ? -1.53 : 0, 9, poseTime)
        npc.visual.position.y = THREE.MathUtils.damp(npc.visual.position.y, down ? .23 : !npc.rig ? -.44*npc.lower : 0, 10, poseTime)
      }
    },
  }
}
