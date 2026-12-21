import * as THREE from 'three'
import { model, joint, Part } from './shape.js'

const rubber = 0x242334, harness = 0x35333d, trim = 0xc1bac1

export function worker(armed, index) {
  const root = model('Hazmat')
  const suit = armed ? 0xef6529 : index === 1 ? 0xf6c447 : 0xcddccf
  const torso = joint(root, 'Torso', 0, 875, 0)
  const vest = new Part()
  vest.profile(suit, 'y', [
    [-100,330,234],[5,380,261],[115,344,225],[328,425,294,0,12],
    [426,441,290],[535,370,232],[588,197,193],
  ])
  vest.profile(harness,'y',[[25,377,255],[95,374,257]],22)
  vest.box(trim,0,59,134,68,44,13)
  vest.box(rubber,0,298,147,14,400,17)
  vest.box(rubber,0,319,-165,289,393,103)
  for (const s of [-1,1]) {
    vest.rod(0x68665e,[s*69,151,-246],[s*69,493,-246],61)
    for (const y of [211,392]) vest.rod(rubber,[s*69,y,-246],[s*69,y+36,-246],65)
    vest.box(harness,118*s,341,132,52,336,42)
    vest.box(trim,118*s,398,157,53,27,10)
    vest.box(harness,126*s,98,120,102,129,63)
    vest.box(0x555361,126*s,119,152,99,30,11)
    vest.box(trim,126*s,117,158,13,14,6)
  }
  vest.box(armed ? 0xff3834 : 0xebecac,0,311,162,269,63,12)
  vest.box(rubber,0,311,172,35,57,11)
  vest.build(torso,'Coverall')
  const head = joint(torso,'Hood',0,543,0)
  const mask = new Part()
  mask.profile(suit,'y',[
    [-62,265,259],[6,315,310],[145,335,324],[245,304,314],[309,212,213],[339,103,111],
  ])
  mask.profile(rubber,'z',[[55,308,255,0,132],[142,302,246,0,138],[187,251,210,0,141]],60)
  mask.profile(0x182435,'z',[[163,269,138,0,179],[209,218,113,0,179]],35)
  mask.rod(0x40404d,[0,74,167],[0,59,248],62,46)
  mask.rod(rubber,[0,59,248],[0,58,255],37)
  for (const s of [-1,1]) {
    mask.rod(0x22222d,[78*s,64,136],[126*s,42,220],57,56)
    mask.rod(0xb4b1a0,[116*s,46,196],[121*s,44,208],57)
    mask.rod(0x111524,[126*s,42,220],[130*s,40,228],40)
  }
  mask.build(head,'Respirator','rubber')
  const glass = new Part()
  glass.box(0x416079,0,202,210,189,40,3)
  glass.box(0x90b7c6,-44,216,213,81,9,3)
  glass.box(0xc9e8db,-23,214,216,18,9,3)
  glass.build(head,'Visor','lit')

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
    sleeve.rod(armed ? 0xb11122 : 0xf6fcb7,[0,-164,0],[0,-97,0],93)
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
    trouser.profile(suit,'y',[[-400,155,183],[-322,185,188],[-149,186,221],[42,186,211]])
    trouser.box(harness,s*79,-193,0,64,159,143)
    trouser.build(leg,name+'Pants')
    const knee = joint(leg,name+'Knee',0,-393,0)
    const boot = new Part()
    boot.profile(suit,'y',[[-284,161,153],[-172,194,189],[-55,171,178],[48,153,173]])
    boot.profile(rubber,'y',[[-463,166,285,0,56],[-398,157,276,0,54],[-349,156,197],[-213,181,192]],33)
    boot.box(harness,0,-40,84,134,120,46)
    boot.rod(trim,[0,-264,0],[0,-240,0],99)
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
  const aiming = armed && npc.visible && state === 'watch'
  const damp = (v, goal) => THREE.MathUtils.damp(v,goal,12,dt)
  const sidearm = clone.getObjectByName('Sidearm')
  if (sidearm) {
    sidearm.visible = state === 'watch'
    clone.getObjectByName('Flash').visible = aiming && npc.flash > 0
  }
  for (const s of [-1,1]) {
    const name = s < 0 ? 'Right' : 'Left'
    const arm = clone.getObjectByName(name+'Arm')
    const elbow = clone.getObjectByName(name+'Elbow')
    arm.rotation.z = damp(arm.rotation.z, handsUp ? s*1.52 : s*.093)
    arm.rotation.x = damp(arm.rotation.x, aiming && s<0 ? -1.46 - npc.flash*3 :
      state === 'secured' ? .6 : npc.walking ? .28*s*Math.cos(time*Math.PI*2) : -.09)
    elbow.rotation.x = damp(elbow.rotation.x, aiming && s<0 ? -.085 : -.31)
    elbow.rotation.z = damp(elbow.rotation.z, handsUp ? s*1.48 : 0)
  }
}
