import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {bloodEffects,bloodSurfaces} from './release/incident/blood.mjs'
import {playerVolley} from './release/incident/ballistics.mjs'

const v=(...xyz)=>new T.Vector3(...xyz)
const near=(a,b)=>assert.ok(a.distanceTo(b)<1e-5,`${a.toArray()} vs ${b.toArray()}`)
function wall(z,width=12){
  const mesh=new T.Mesh(new T.BoxGeometry(width,6,.1),new T.MeshBasicMaterial())
  mesh.position.set(0,2,z-.05)
  mesh.updateMatrixWorld()
  return mesh
}
function floor(y){
  const mesh=new T.Mesh(new T.PlaneGeometry(16,16),new T.MeshBasicMaterial())
  mesh.rotation.x=-Math.PI/2
  mesh.position.y=y
  mesh.updateMatrixWorld()
  return mesh
}
function setup(...objects){
  const enemy={x:0,y:0,z:0,hp:100,cool:0,height:1.8,root:new T.Group()}
  const s={scene:new T.Scene(),timer:0,camera:new T.PerspectiveCamera(),effects:[],
    p:{x:0,z:5,hits:0},enemy,actors:[enemy],space:{bloodRay:bloodSurfaces(objects,T)}}
  s.blood=bloodEffects(s,T,()=>new T.Texture())
  s.marks=name=>s.effects[0].children.filter(m=>m.visible&&m.name===name)
  return s
}

test('A front-facing hit continues from the skinned contact through to the nearest wall, at shot height',()=>{
  const s=setup(wall(-4),wall(-1.7))
  const e=s.enemy
  e.model=new T.Mesh(new T.BoxGeometry(.62,1.8,.3))
  e.model.position.y=.9
  e.root.add(e.model)
  s.space.ray=()=>6.7
  s.raycaster=new T.Raycaster()
  for(const height of [.68,1.57]){
    playerVolley(s,{gun:{damage:5}},v(.19,height,5),v(0,0,-1),()=>false,()=>false)
    const mark=s.marks('spray').at(-1)
    near(mark.position,v(.19,height,-1.696))
    near(mark.getWorldDirection(v()),v(0,0,1))
  }
  assert.equal(s.marks('spray').length,2)
  assert.equal(e.hp,90)
})

test('An oblique shot offsets and stretches the pattern along the shot while fluid runs down',()=>{
  const s=setup(wall(-2))
  const point=v(-.18,1.2,0),dir=v(.65,.22,-1).normalize()
  s.blood.hit(s.enemy,point,dir)
  const [spray]=s.marks('spray'),[run]=s.marks('run')
  near(spray.position,v(1.12,1.64,-1.996))
  near(v(1,0,0).applyQuaternion(spray.quaternion),v(.65,.22,0).normalize())
  near(v(1,0,0).applyQuaternion(run.quaternion),v(0,-1,0))
  assert.ok(spray.scale.x>spray.scale.y)
  const length=run.scale.x
  s.camera.rotation.y=1.3
  s.timer=1.2
  s.blood.update()
  assert.ok(run.scale.x>length)
  near(spray.position,v(1.12,1.64,-1.996))
})

test('Instanced and non-uniformly scaled surfaces retain their original pose after visibility culling',()=>{
  const boxes=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),1)
  const rot=new T.Quaternion().setFromAxisAngle(v(0,1,0),.67)
  const normal=v(0,0,1).applyQuaternion(rot)
  boxes.setMatrixAt(0,new T.Matrix4().compose(v(0,1,0),rot,v(3,2,.2)))
  const s=setup(boxes)
  boxes.count=0
  boxes.setMatrixAt(0,new T.Matrix4().makeTranslation(20,20,20))
  const point=v(0,1,0).addScaledVector(normal,2)
  s.blood.hit(s.enemy,point,normal.clone().negate())
  const [spray]=s.marks('spray')
  near(spray.position,v(0,1,0).addScaledVector(normal,.104))
  near(spray.getWorldDirection(v()),normal)
})

test('A downward shot lands on the upper floor and a miss never paints empty space',()=>{
  const s=setup(floor(5.6),floor(0),wall(-4))
  s.enemy.y=5.6
  s.blood.hit(s.enemy,v(.1,6.6,0),v(.3,-1,-2).normalize())
  near(s.marks('spray')[0].position,v(.4,5.604,-2))
  near(s.marks('spray')[0].getWorldDirection(v()),v(0,1,0))
  assert.equal(s.marks('run').length,0)
  s.blood.hit(s.enemy,v(0,7,0),v(0,1,0))
  assert.equal(s.marks('spray').length,1)
})

test('A mark on a door stays on its leaf and is retired together with its drips',()=>{
  const hinge=new T.Group(),leaf=wall(-1,2)
  hinge.add(leaf)
  hinge.updateMatrixWorld(true)
  const s=setup(leaf,floor(0))
  s.lot={doors:[hinge],dynamics:new T.Group()}
  s.blood.hit(s.enemy,v(0,1,0),v(0,0,-1))
  hinge.rotation.y=Math.PI/2
  hinge.updateMatrixWorld(true)
  s.timer=2
  s.blood.update()
  for(const m of [...s.marks('spray'),...s.marks('run')]){
    near(m.position,v(-.996,1,0))
    near(m.getWorldDirection(v()),v(1,0,0))
  }
  for(let i=0;i<60;i++)s.blood.hit({...s.enemy},v(0,1,0),v(0,-1,0))
  assert.equal(s.marks('spray').length,24)
  assert.equal(s.marks('run').length,0)
})

test('A lethal hit follows the struck joint through the fall, then grows a single stationary pool',()=>{
  const s=setup(floor(0))
  const joint=new T.Bone()
  joint.position.set(.16,1.55,0)
  joint.updateMatrixWorld()
  Object.assign(s.enemy,{hp:0,model:{skeleton:{bones:[joint]}}})
  s.blood.hit(s.enemy,v(.16,1.55,.07),v(0,0,-1))
  s.enemy.ragdoll={time:.12}
  s.blood.update()
  assert.equal(s.marks('pool').length,0)
  joint.position.set(.9,.17,-.6)
  s.enemy.ragdoll.time=s.timer=1.3
  s.blood.update()
  const [pool]=s.marks('pool'),initial=pool.scale.x
  near(pool.position,v(.9,.006,-.53))
  joint.position.x=1.3
  s.timer=8
  s.blood.update()
  assert.ok(pool.scale.x>initial*5)
  near(pool.position,v(.9,.006,-.53))
  assert.equal(s.marks('pool').length,1)
  s.blood.dispose()
  assert.equal(s.scene.children.length,0)
})

test('In open space, level shots carry droplets forward to the floor instead of marking a distant wall',()=>{
  const s=setup(floor(0),wall(-13))
  s.blood.hit(s.enemy,v(.2,1.4,0),v(0,0,-1))
  const [mark]=s.marks('spray')
  near(mark.getWorldDirection(v()),v(0,1,0))
  assert.ok(mark.position.z < -1 && mark.position.z > -4)
  assert.equal(s.marks('run').length,0)
})

test('Half reduces the spray and puddle area, preserving opacity, aim and growth through menu changes',()=>{
  const s=setup(wall(-2),floor(0))
  s.settings={}
  const fire=()=>s.blood.hit(s.enemy,v(0,1,0),v(0,0,-1))
  const area=m=>m.scale.x*m.scale.y
  fire()
  assert.equal(s.marks('mist').length,2)
  const [group]=s.effects,[spray]=s.marks('spray'),[run]=s.marks('run')
  const fullMap=spray.material.map,fullRun=run.material.map,opacity=spray.material.opacity
  const point=spray.position.clone()
  s.enemy.ragdoll={time:1.5,points:{Spine2:{p:v(0,.15,0)}}}
  s.timer=2
  s.blood.update()
  const [pool]=s.marks('pool')
  for(const time of [2,3,8]){
    s.timer=time
    s.blood.update()
    const fullArea=area(pool)
    s.settings.bloodLevel=1
    s.blood.update()
    assert.ok(Math.abs(area(pool)/fullArea-.5)<1e-8)
    assert.notEqual(spray.material.map,fullMap)
    assert.notEqual(run.material.map,fullRun)
    assert.equal(pool.material.opacity,1)
    assert.equal(spray.material.opacity,opacity)
    near(spray.position,point)
    const halfMap=spray.material.map
    s.settings.bloodLevel=.5
    s.blood.update()
    assert.ok(Math.abs(area(pool)/fullArea-.25)<1e-8)
    assert.notEqual(spray.material.map,halfMap)
    assert.equal(pool.material.opacity,1)
    s.settings.bloodLevel=0
    s.blood.update()
    assert.equal(group.visible,false)
    s.settings.bloodLevel=2
    s.blood.update()
    assert.equal(group.visible,true)
    assert.equal(spray.material.map,fullMap)
    assert.equal(area(pool),fullArea)
  }
  fire()
  assert.equal(s.marks('mist').length,0)
  assert.equal(s.marks('pool').length,1)
})

test('None suppresses new impacts and Half halves the ongoing drip rate',()=>{
  const s=setup(wall(-2),floor(0))
  s.settings={bloodLevel:0}
  s.blood.hit(s.enemy,v(0,1,0),v(0,0,-1))
  assert.equal(s.effects.length,0)
  s.settings.bloodLevel=1
  s.enemy.bleed=2
  s.blood.hit(s.enemy,v(0,1,0),v(0,0,-1))
  s.timer=3.5
  s.blood.update()
  assert.equal(s.marks('trail').length,1)
  s.timer=7
  s.blood.update()
  assert.equal(s.marks('trail').length,2)
  assert.equal(s.enemy.bleed,2)
})

test('Each character has a finite supply of spray, trails and a single pool',()=>{
  const s=setup(wall(-2),floor(0)),dir=v(0,0,-1)
  const fire=actor=>s.blood.hit(actor,v(0,1,0),dir)
  s.enemy.bleed=1
  for(let i=0;i<100;i++)fire(s.enemy)
  assert.equal(s.marks('spray').length,4)
  assert.equal(s.marks('trail').length,1)
  for(let i=0;i<12;i++){
    s.timer+=4
    s.blood.update()
  }
  assert.equal(s.effects[0].children.filter(m=>m.name==='trail').length,9)
  s.enemy.ragdoll={time:2,points:{Hips:{p:v(0,.15,0)}}}
  for(let i=0;i<30;i++){
    fire(s.enemy)
    s.timer++
    s.blood.update()
  }
  assert.equal(s.marks('pool').length,1)
  assert.equal(s.marks('spray').length,4)
  fire({x:0,y:0,z:0})
  assert.equal(s.marks('spray').length,5)
})

test('Quarter has half the mist area and drip rate of Half',()=>{
  for(const level of [2,1,.5]){
    const s=setup(wall(-2),floor(0))
    s.settings={bloodLevel:level}
    s.enemy.bleed=1
    s.blood.hit(s.enemy,v(0,1,0),v(0,0,-1))
    for(const m of s.marks('mist'))assert.ok(Math.abs(m.scale.x*m.scale.y/(.23*.23*.81)-level/2)<1e-8)
    s.timer=6.8/level-.01
    s.blood.update()
    assert.equal(s.marks('trail').length,1)
    s.timer+=.02
    s.blood.update()
    assert.equal(s.marks('trail').length,2)
  }
})
