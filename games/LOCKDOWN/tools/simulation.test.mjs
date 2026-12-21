import {test} from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import * as T from 'three'
import {loadPack} from '../src/assets.js'
import {mall} from '../src/mall.js'
import {prepareMotion} from '../src/actors.js'
import {Session} from '../src/session.js'
import {H,Space} from '../src/space.js'
import {Sound} from '../src/audio.js'
// Exercise the actual level, meshes and NPC animation system without needing a display.
const canvas=new Proxy({addColorStop(){}},{get:(o,k)=>o[k]||(()=>canvas)})
globalThis.createImageBitmap=async()=>({width:512,height:512})
globalThis.matchMedia=()=>({matches:false})
globalThis.document={createElement:()=>({getContext:()=>canvas}),querySelector:()=>null}
globalThis.fetch=async()=>new Response(fs.readFileSync('public/mall.bin'))
await loadPack();prepareMotion()
const scene=new T.Scene(),camera=new T.PerspectiveCamera(72,1.777,.03,200)
const world=mall(scene,{setRenderTarget(){},render(){},clear(){}})
const session=new Session(world,scene,camera,new Sound(),{fov:72,sensitivity:90,difficulty:'Tactical'},()=>{})
const s=session
const advance=(count,input={})=>{for(let i=0;i<count;i++)session.tick(1/30,input)}
import {loadouts,heldGun,model} from '../src/equipment.js'
import {library} from '../src/assets.js'
import {Person} from '../src/actors.js'
function inside(){
 s.begin();s.enter()
 s.incoming=false
}
function faceSuspect(y=0){
 inside()
 const x=y?12.5:0,z=y?5:10
 Object.assign(s.enemy,{x,y,z,yaw:0,reloadTime:5,timer:8,route:'',coverCooldown:20,alert:5,speed:0,state:'stand'})
 Object.assign(s.p,{x,y,z:z+5,yaw:0,pitch:-.075,ads:1})
 for(let a of s.actors.slice(1))a.root.visible=false
 advance(10,{aim:true})
}
function target(a,head=true){
 a.root.updateMatrixWorld(true)
 const v=head?a.j.Head.getWorldPosition(new T.Vector3()).lerp(a.j.HeadTop_End.getWorldPosition(new T.Vector3()),.45):a.j.Spine2.getWorldPosition(new T.Vector3())
 camera.lookAt(v);camera.updateMatrixWorld(true)
 s.p.ads=1
}
test('Parking lot and car colliders are released after using the south doors',()=>{
 s.begin()
 const lot=s.lot
 assert.equal(s.activeScene,lot.scene);assert.equal(s.actors.length,0)
 assert.ok(lot.scene.children.length>10)
 advance(170,{KeyW:true,ShiftLeft:true})
 assert.match(s.prompt,/Open doors/)
 advance(5,{KeyF:true});assert.ok(s.transition)
 advance(30)
 assert.equal(s.lot,null);assert.equal(lot.space.grid.size,0);assert.equal(lot.scene.children.length,0)
 assert.equal(s.activeScene,scene);assert.equal(s.actors.length,38);assert.equal(s.p.z,57.06)
 assert.equal(s.actors.filter(a=>a.role==='civilian'&&a.y===H).length,16)
 assert.equal(s.actors.filter(a=>a.role==='civilian'&&a.y===0).length,21)
})
test('A new reachable location, a different civilian identity and a different gun on replay',()=>{
 for(let i=0;i<6;i++){
  let prev=s.previous
  inside()
  const e=s.enemy
  assert.ok([0,H].includes(e.y));assert.equal(s.space.blocked(e.x,e.z,e.y),false)
  assert.notEqual(e.id,prev.id);assert.notEqual(e.gunId,prev.gun)
  assert.ok(Math.hypot(e.x-prev.x,e.z-prev.z)>9)
  assert.ok(e.path.length)
  assert.ok(s.actors.every(a=>!['F18','M17'].includes(a.id)))
  assert.ok(s.actors.slice(1).every(a=>!a.gun&&a.id!==e.id))
 }
})
test('The uploaded Glock and all nine Radint loadouts are baked in with textures',()=>{
 const pistol=model('glock-17')
 for(let name of ['Magazine','Slide','Trigger'])assert.ok(pistol.getObjectByName(name).material.map)
 assert.equal(Object.keys(loadouts).length,9)
 for(let id of Object.keys(loadouts)){
  const gun=heldGun(id)
  assert.ok(gun.children[0].children[0].material.map)
  assert.ok(gun.userData.tip>.08)
 }
})
test('Both lanes of each escalator connect the lower floor with the bridge in both directions',()=>{
 for(let t of [-1,1])for(let x of [4.66,-4.66,6.97,-6.97]){
  let a={x,z:t*17,y:0}
  for(let i=0;i<160;i++)world.space.move(a,0,-t*.1)
  assert.equal(a.y,H)
  for(let i=0;i<160;i++)world.space.move(a,0,t*.1)
  assert.equal(a.y,0);assert.ok(Math.abs(a.z)>16)
 }
})
test('Crossing both galleries on the bridge is possible',()=>{
 const a={x:-13,z:1,y:H}
 for(let i=0;i<260;i++)world.space.move(a,.1,0)
 assert.ok(a.x>12);assert.equal(a.y,H)
})
test('Cover stops shots, movement and the sightline check',()=>{
 faceSuspect()
 let a={x:-2.55,z:35,y:0}
 assert.equal(s.space.clear(a,{x:-2.55,z:29,y:0},.8,.8),false)
 for(let i=0;i<40;i++)s.space.move(a,0,-.1)
 assert.ok(a.z>34)
})
test('Surrender is possible without firing',()=>{
 faceSuspect()
 assert.equal(s.focus(),s.enemy)
 advance(140,{KeyF:true,aim:true})
 assert.equal(s.finished,true)
 assert.equal(s.result,'Suspect surrendered')
 assert.equal(s.p.shot,0)
})
test('Every eligible character has an animated head that can be hit with one shot',()=>{
 faceSuspect()
 const ids=Object.keys(library.meshes).filter(k=>/^[MF]\d+$/.test(k))
 assert.equal(ids.length,31)
 for(let id of ids){
  s.release()
  const a=s.enemy=new Person(id,0,10,'subject',scene,'akm')
  a.hp=2;a.yaw=0;a.animate(.01,true);s.actors=[a]
  s.p.mag=17;s.p.delay=0;s.ending=0;s.result='';s.firedAtHead=false
  target(a);s.shoot()
  assert.equal(s.firedAtHead,true,id)
  assert.equal(s.result,'Threat stopped',id);assert.equal(s.p.mag,16)
 }
})
for(const y of [0,H])test('Ragdoll falls onto the correct floor at '+y+' m',()=>{
 faceSuspect(y)
 const a=s.enemy
 target(a)
 s.shoot()
 assert.equal(s.firedAtHead,true);assert.equal(a.state,'down')
 assert.ok(a.ragdoll.points.Hips.p.y>y+.6)
 advance(73)
 for(const {p} of a.ragdoll.parts)assert.ok(p.y>=y-.01&&p.y<y+.65,'joint at '+p.y)
 assert.ok(a.ragdoll.points.Hips.p.y<y+.25)
 assert.equal(s.drop,null);assert.ok(Math.abs(s.effects.at(-1).position.y-y)<.09)
 advance(15);assert.ok(s.finished)
})
test('A torso hit leaves the suspect active until a second hit',()=>{
 faceSuspect()
 target(s.enemy,false);s.shoot()
 assert.equal(s.enemy.hp,1);assert.equal(s.firedAtHead,false);assert.equal(s.ending,0)
 advance(10,{aim:true});target(s.enemy,false);s.shoot();advance(90)
 assert.ok(s.finished);assert.equal(s.result,'Threat stopped');assert.equal(s.p.mag,15)
})
test('Reloading the Glock consumes reserve and blocks firing',()=>{
 faceSuspect()
 s.p.mag=9;s.reload();s.shoot()
 assert.equal(s.p.mag,9);advance(60)
 assert.equal(s.p.mag,17);assert.equal(s.p.reserve,60)
})
test('Hitting an unarmed person starts a fall and fails the mission',()=>{
 faceSuspect()
 const a=s.actors[1];a.root.visible=true;Object.assign(a,{x:0,z:11,y:0,speed:0,yaw:0,state:'flee'});a.animate(.01,true)
 target(a,false);s.shoot();assert.equal(s.result,'Friendly fire')
 assert.ok(a.ragdoll);advance(68);assert.ok(s.finished)
})
test('Close range command gives a hiding civilian an escape route',()=>{
 inside()
 Object.assign(s.p,{x:4,z:35,yaw:0,pitch:-.19})
 Object.assign(s.enemy,{x:1,y:0,z:-27})
 s.move(.016,{});s.lastRadio=0
 const a=s.actors[4];Object.assign(a,{x:4,y:0,z:32,scan:1,hold:4,state:'hide'})
 s.tick(.02,{KeyF:true})
 assert.equal(a.state,'flee');assert.ok(a.path.length)
})
test('Cover route ends at a place concealed from the player',()=>{
 faceSuspect()
 const a=s.enemy
 assert.ok(s.seekCover(a))
 assert.equal(s.space.clear(s.p,a.goal,1.32,.79),false)
 for(let i=0;i<175&&a.state!=='cover';i++)s.tick(1/30,{})
 assert.equal(a.state,'cover')
})
test('NPCs can ascend and descend on paths through the escalators',()=>{
 const r=s.routes
 for(let i=0;i<2;i++){
  let a=r.exits[2*i],b=r.exits[3-2*i],actor={x:a.x,y:a.y,z:a.z,speed:0,yaw:0}
  r.assign(actor,r.path(a,b))
  assert.ok(actor.path.some(n=>n.ramp))
  for(let t=0;t<1500;t++)if(r.follow(actor,1/30,4))break
  assert.equal(actor.y,b.y);assert.ok(Math.hypot(actor.x-b.x,actor.z-b.z)<.6)
 }
})
test('People on both floors evacuate without waiting indefinitely for orders',()=>{
 inside();s.p.hp=5000;s.enemy.danger=500;s.enemy.cool=500
 advance(1600)
 assert.ok(s.evacuated>=30,'evacuated '+s.evacuated)
 assert.equal(s.actors.filter(a=>a.state==='hide').length,0)
})
test('An exposed officer can be hit and the mission ends when health runs out',()=>{
 faceSuspect()
 s.enemy.cool=0;s.enemy.reloadTime=0;s.enemy.coverCooldown=40
 advance(30*30)
 assert.equal(s.result,'Officer down')
})
test('Replaying resets the officer and the mission outside',()=>{
 s.begin()
 assert.equal(s.p.hp,100);assert.equal(s.p.mag,17)
 assert.equal(s.actors.length,0);assert.equal(s.evacuated,0)
 assert.equal(s.result,'');assert.equal(s.finished,false);assert.ok(s.lot)
})
test('A long series of shots uses one bounded pool of impact marks and eight shell casings',()=>{
 faceSuspect()
 camera.lookAt(0,.01,14.1);camera.updateMatrixWorld(true)
 for(let i=0;i<320;i++){
  s.p.mag=17;s.p.delay=0;s.p.kick=0;s.shoot()
  s.eject(s.enemy)
 }
 assert.equal(s.impacts.count,128);assert.equal(s.shells.length,8);assert.equal(s.effects.length,8)
 s.begin();assert.equal(s.impacts.count,0);assert.equal(s.shells.length,0)
})
test('Repeated deployments release the old lot, crowd, ragdolls, lights and dropped guns',()=>{
 s.begin()
 const idle=scene.children.length
 for(let n=0;n<12;n++){
  const lot=s.lot;s.enter()
  assert.equal(lot.scene.children.length,0)
  s.enemy.cool=0;s.p.hp=5000;s.enemy.danger=5000
  advance(60)
  const old=s.actors,batched=scene.children.find(o=>o.isSkinnedMesh)
  assert.ok(batched)
  assert.equal(batched.skeleton.bones.length,old.reduce((count,a)=>count+a.model.skeleton.bones.length,0))
  s.resolve(false,new T.Vector3(0,0,-1));advance(30)
  s.begin()
  assert.ok(old.every(a=>!a.root.parent));assert.equal(batched.parent,null)
  assert.equal(scene.children.length,idle);assert.equal(s.effects.length,0)
 }
})
test('One full-resolution texture layer for each character, with the selected weapon only',async()=>{
 const {maps,swapTextures,clearTextures,outfits}=await import('../src/assets.js')
 const images=()=>Object.keys(maps).filter(k=>maps[k].image)
 const uploads=[]
 const fake={initTexture(){},copyTextureToTexture(tex,dest,_,offset){if(dest===outfits)uploads.push(offset.z)}}
 clearTextures()
 const orig=createImageBitmap
 globalThis.createImageBitmap=async()=>({width:512,height:512,close(){}})
 try{
  await swapTextures(fake,'lot')
  assert.ok(images().includes('lotAsphalt'));assert.ok(!images().includes('M1'))
  for(const [id,definition] of Object.entries(loadouts)){
   uploads.length=0
   await swapTextures(fake,'mall',id,definition[4])
   assert.equal(new Set(uploads).size,31)
   assert.ok(!images().some(k=>k.startsWith('lot')))
   assert.deepEqual(images().filter(k=>k.startsWith('eq_')&&!k.startsWith('eq_ammo')&&k!=='eq_glock-17'),['eq_'+id])
   await swapTextures(fake,'lot')
   assert.ok(!images().includes('eq_'+id))
  }
  clearTextures();assert.equal(images().length,0)
 }finally{globalThis.createImageBitmap=orig}
})
function contact(yaw=0){
 inside()
 for(const a of s.actors.slice(1))a.root.visible=false
 Object.assign(s.enemy,{x:0,y:0,z:10,yaw,alert:4,cool:4,timer:8,coverCooldown:20,route:'',state:'stand',gunId:'m4a1',rounds:24})
 Object.assign(s.p,{x:0,y:0,z:15,hp:5000})
 s.move(.01,{})
}
test('Aligned contact takes 230 ms, ignoring ambient delay, then produces a short rifle burst',()=>{
 contact()
 for(let i=0;i<22;i++)s.hostile(.01)
 assert.equal(s.heard,null)
 s.hostile(.01)
 assert.equal(s.shells.length,1)
 for(let i=0;i<48;i++)s.hostile(.01)
 assert.ok(s.shells.length>=2&&s.shells.length<=4)
 assert.equal(s.enemy.burst,0)
 const count=s.shells.length
 for(let i=0;i<105;i++)s.hostile(.01)
 assert.ok(s.shells.length>count)
})
test('Turning toward the officer takes time and firing waits for alignment',()=>{
 contact(Math.PI)
 for(let i=0;i<40;i++){
  const yaw=s.enemy.yaw
  s.hostile(.01)
  assert.ok(Math.abs(s.enemy.yaw-yaw)<=.048001)
 }
 assert.equal(s.heard,null)
 for(let i=0;i<55;i++)s.hostile(.01)
 assert.ok(s.heard)
})
test('Sight and gunfire cross glass, solid cover stops both and a pane still blocks movement',()=>{
 const original=s.world.space
 for(const type of ['wall','glass']){
  faceSuspect()
  try{
   const space=s.world.space=new Space()
   space.add(0,1.5,12,6,3,.1,type)
   assert.ok(space.blocked(0,12,0))
   assert.equal(space.clear(s.p,s.enemy),type==='glass')
   target(s.enemy);s.shoot()
   assert.equal(s.result,type==='glass'?'Threat stopped':'')
  }finally{s.world.space=original}
 }
})
test('An exposed civilian abandons shelter and runs away without a command',()=>{
 contact()
 const a=s.actors[1]
 a.root.visible=true
 Object.assign(a,{x:0,y:0,z:14,evade:-1,exitLevel:0,state:'hide',react:1,hold:999,scan:0})
 s.civilians(.02)
 assert.equal(a.state,'flee')
 assert.ok(a.panic>0)
 for(let i=0;i<25;i++)s.civilians(.02)
 assert.ok(Math.hypot(a.x,a.z-10)>4.5)
 assert.equal(s.called,0)
})
test('First sight of the player interrupts a run to cover, then the suspect continues',()=>{
 contact()
 const a=s.enemy
 assert.ok(s.seekCover(a))
 for(let i=0;i<23;i++)s.hostile(.01)
 assert.equal(s.shells.length,1)
 assert.equal(a.route,'cover')
 for(let i=0;i<55;i++)s.hostile(.01)
 assert.ok(a.speed>0)
})
test('Losing sight stops a burst immediately and reacquiring requires another reaction',()=>{
 contact()
 const original=s.world.space
 try{
  for(let i=0;i<24;i++)s.hostile(.01)
  assert.equal(s.shells.length,1)
  const space=s.world.space=new Space()
  space.add(0,1.5,12,6,3,.1)
  for(let i=0;i<40;i++)s.hostile(.01)
  assert.equal(s.shells.length,1)
  assert.equal(s.enemy.burst,0)
  s.world.space=original
  for(let i=0;i<22;i++)s.hostile(.01)
  assert.equal(s.shells.length,1)
 }finally{s.world.space=original}
})

import {Sandbox} from '../src/sandbox.js'
function practice(id,gun='m4a1'){
 s.begin(new Sandbox(id,gun))
 assert.equal(s.lot,null)
 s.enter()
 assert.equal(s.space.blocked(s.p.x,s.p.z,s.p.y),false)
}
test('Sandbox targets take real shots and do not change the shared mall or the next mission',()=>{
 const total=world.space.blocks.length,previous=s.previous
 for(const id of ['range','glass']){
  practice(id)
  const targets=s.effects[0]
  const ray=s.space.ray(s.p.x,s.p.head,s.p.z,1,0,0)
  if(id==='glass')assert.ok(ray<3.2)
  s.shoot();advance(4)
  assert.equal(s.sandbox.hits,1)
  assert.equal(world.space.blocks.length,total)
  s.begin()
  assert.equal(targets.parent,null)
  assert.equal(s.sandbox,null)
  assert.equal(s.previous,previous)
  assert.equal(s.p.shot,0)
  assert.ok(s.lot)
 }
 s.enter()
 assert.equal(s.space,world.space)
 assert.equal(s.actors.length,38)
})
test('Sandbox can play the entrance, cover, escalator, evacuation and surrender scenes independently',()=>{
 s.begin(new Sandbox('entry'))
 advance(170,{KeyW:true,ShiftLeft:true});advance(35,{KeyF:true})
 assert.equal(s.lot,null)
 assert.equal(s.enemy.root.visible,false)
 practice('cover')
 advance(10,{KeyQ:true,ControlLeft:true})
 assert.ok(s.p.lean<-.1&&s.p.head<1.3)
 practice('floors')
 advance(130,{KeyW:true})
 assert.equal(s.p.y,H)
 practice('rescue')
 advance(1,{KeyF:true});advance(240)
 assert.equal(s.called,3)
 assert.equal(s.evacuated,7)
 practice('surrender')
 advance(175,{KeyF:true})
 assert.equal(s.result,'Suspect surrendered')
 assert.equal(s.finished,false)
 assert.ok(!s.enemy.gun.visible)
})
test('Sandbox supports a live encounter, nonfatal return fire and a persistent ragdoll',()=>{
 practice('free','usp')
 assert.equal(s.enemy.gunId,'usp')
 assert.equal(s.actors.length,38)
 practice('response','mac10')
 advance(210)
 assert.ok(s.heard)
 assert.equal(s.p.hp,100)
 assert.equal(s.finished,false)
 practice('physics')
 target(s.enemy);s.shoot();advance(120)
 assert.ok(s.enemy.ragdoll)
 assert.equal(s.finished,false)
 s.begin()
 assert.equal(s.sandbox,null)
 assert.equal(s.effects.length,0)
})
