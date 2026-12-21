import * as THREE from 'three'
import { model, joint, Part } from './shape.js'

const rubber = 0x242334, harness = 0x35333d, trim = 0xc1bac1

export function worker(armed, index) {
  const root = model('Pedestrian')
  const suit = [0x373936, 0x3d535e, 0x8f634f, 0x63583e][index%4]
  const torso = joint(root, 'Torso', 0, 875, 0)
  const vest = new Part()
  vest.profile(suit, 'y', [
    [-100,330,234],[5,380,261],[115,344,225],[328,425,294,0,12],
    [426,441,290],[535,370,232],[588,197,193],
  ])
  vest.profile(harness,'y',[[25,377,255],[95,374,257]],22)
  vest.box(trim,0,59,134,68,44,13)
  vest.box(rubber,0,298,147,14,400,17)
  vest.build(torso,'Jacket')
  const head = joint(torso,'Hood',0,543,0)
  const mask = new Part()
  const skin = [0xb57e65, 0x8e5f46, 0xcc9679, 0xaf7755][index%4]
  mask.profile(skin,'y',[
    [-34,128,136],[63,128,145],[79,145,188,0,32],[173,204,224],[264,209,226],[306,164,163],
  ])
  mask.profile(0x2b211d,'y',[[227,214,239],[286,206,212],[321,161,166],[334,84,99]])
  mask.box(0x4a2924,0,124,127,66,8,6)
  mask.box(skin,0,166,123,34,56,24)
  for (const side of [-1,1]) {
    mask.box(0x211e1b,side*45,212,107,54,10,13)
    mask.box(0x402c28,side*43,195,109,35,8,12)
    mask.box(skin,side*99,176,3,22,54,31)
  }
  mask.build(head,'Face')

  const walk = [], idle = []
  const track = (name, values) => new THREE.NumberKeyframeTrack(name, [0,.25,.5,.75,1], values)
  const breathe = (name,a,b) => new THREE.NumberKeyframeTrack(name,[0,1.6,3.2],[a,b,a])
  idle.push(breathe('Torso.position[y]',874,885),breathe('Hood.rotation[y]',-.26,.28))
  walk.push(track('Torso.position[y]',[866,889,866,889,866]))
  for (const s of [-1,1]) {
    const name = s < 0 ? 'Right' : 'Left'
    const arm = joint(torso,name+'Arm',s*237,465,0)
    const sleeve = new Part()
    sleeve.profile(suit,'y',[[-286,151,152],[-208,133,136],[-71,181,195],[25,169,168],[73,90,100]])
    sleeve.build(arm,name+'Sleeve')
    const elbow = joint(arm,name+'Elbow',0,-263,0)
    elbow.rotation.x = -.27
    const glove = new Part()
    glove.profile(suit,'y',[[-193,132,138],[-117,164,158],[-28,136,134],[50,132,136]])
    glove.profile(rubber,'y',[[-359,74,95,0,19],[-311,95,132],[-235,87,100],[-167,151,146]])
    glove.rod(rubber,[-s*24,-259,45],[-s*38,-305,69],27,20)
    glove.build(elbow,name+'Glove','rubber')
    if (armed && s < 0) {
      const pistol = new Part()
      pistol.box(rubber,0,-284,10,47,53,168)
      pistol.box(0x141420,0,-340,78,47,234,53)
      pistol.box(0x515264,0,-340,104,45,229,10)
      pistol.rod(0x787880,[0,-451,79],[0,-466,79],17)
      pistol.rod(0x171523,[0,-466,79],[0,-469,79],10)
      pistol.build(elbow,'Sidearm','steel')
      const spark = new Part()
      spark.rod(0xffc03f,[0,-465,79],[0,-525,79],17,74)
      spark.rod(0xfff7ca,[0,-525,79],[0,-658,79],74,2)
      spark.build(elbow,'Flash','lit').visible = false
    }
    const leg = joint(root,name+'Thigh',s*99,856,0)
    const trouser = new Part()
    trouser.profile(0x354452,'y',[[-400,155,183],[-322,185,188],[-149,186,221],[42,186,211]])
    trouser.box(harness,s*79,-193,0,64,159,143)
    trouser.build(leg,name+'Pants')
    const knee = joint(leg,name+'Knee',0,-393,0)
    const boot = new Part()
    boot.profile(0x354452,'y',[[-284,161,153],[-172,194,189],[-55,171,178],[48,153,173]])
    boot.profile(rubber,'y',[[-463,166,285,0,56],[-398,157,276,0,54],[-349,156,197],[-213,181,192]],33)
    boot.box(harness,0,-40,84,134,120,46)
    boot.build(knee,name+'Boots','rubber')
    const swing = .235 * s
    walk.push(track(name+'Thigh.rotation[x]',[-swing,0,swing,0,-swing]),
      track(name+'Knee.rotation[x]',[0,s<0?.48:.05,0,s>0?.48:.05,0]))
  }
  return {root, clips:[new THREE.AnimationClip('Idle',3.2,idle), new THREE.AnimationClip('Patrol',1,walk)]}
}

export function poseWorker(npc, dt, time) {
  const { clone, state, armed } = npc
  const handsUp = state === 'yielding' || state === 'surrender'
  const aiming = armed && npc.shooting && (!npc.target || npc.drawTime<.81) && state === 'watch'
  const damp = (v, goal) => THREE.MathUtils.damp(v,goal,12,dt)
  const sidearm = clone.getObjectByName('Sidearm')
  if (sidearm) {
    sidearm.visible = state === 'watch' && npc.goal !== 'crouch'
    clone.getObjectByName('Flash').visible = aiming && npc.flash > 0
  }
  for (const s of [-1,1]) {
    const name = s < 0 ? 'Right' : 'Left'
    if (!npc.walking) {
      clone.getObjectByName(name+'Thigh').rotation.x = -npc.lower*(s<0?1.56:.63)
      clone.getObjectByName(name+'Knee').rotation.x = npc.lower*2.12
    }
    const arm = clone.getObjectByName(name+'Arm')
    const elbow = clone.getObjectByName(name+'Elbow')
    arm.rotation.z = damp(arm.rotation.z, handsUp ? s*1.52 : s*.093)
    arm.rotation.x = damp(arm.rotation.x, aiming && s<0 ? -1.46 - npc.flash*3 :
      state === 'secured' ? .6 : npc.walking ? .28*s*Math.cos(time*Math.PI*2) : -.09)
    elbow.rotation.x = damp(elbow.rotation.x, aiming && s<0 ? -.085 : -.31)
    elbow.rotation.z = damp(elbow.rotation.z, handsUp ? s*1.48 : 0)
  }
}
