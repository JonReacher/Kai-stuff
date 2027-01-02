import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {unzipSync} from 'fflate'
import * as T from 'three'
import {Space} from '../src/space.js'
import {houseSpace} from './release/house/space.mjs'
import {buildHouse} from './release/house/scene.mjs'

function loadHouse(){
  const files=unzipSync(readFileSync(new URL('./release/house/house.bin',import.meta.url)),
    {filter:f=>!f.name.endsWith('.webp')})
  const metadata=JSON.parse(new TextDecoder().decode(files['scene.json']))
  const scene=new T.Scene()
  const doors=metadata.doors.map(pivot=>{
    const group=new T.Group()
    group.position.fromArray(pivot)
    scene.add(group)
    return group
  })
  buildHouse(scene,doors,metadata,{get:()=>({texture:null})},files['mesh.bin'],T,
    ()=>new T.MeshPhongMaterial({transparent:true,side:T.DoubleSide}))
  scene.updateMatrixWorld(true)
  scene.traverse(m=>{if(m.isMesh)assert.ok(m.geometry.attributes.position.count<=8192)})
  return houseSpace({doors,scene},Space,T.Raycaster)
}
function use(space,p){
  assert.ok(space.near(p))
  space.update(p,.05,true)
  for(let i=0;i<10;i++)space.update(p,.05,false)
}

test('Walking from the front path to the upstairs hostage room requires two doors and the stairs',()=>{
  const space=loadHouse(),p={...space.spawn}
  function walk(x,z){
    for(let i=0;i<240;i++){
      const d=Math.hypot(x-p.x,z-p.z)
      if(d<.001)return
      space.move(p,(x-p.x)*Math.min(1,.055/d),(z-p.z)*Math.min(1,.055/d))
    }
    assert.fail('blocked at '+JSON.stringify(p))
  }
  walk(1.5,4.65)
  assert.ok(space.blocked(1.5,3.85,0))
  assert.ok(space.ray(1.5,1.4,4.65,0,0,-1,1.5,true)<1)
  use(space,p)
  assert.ok(space.ray(1.5,1.4,4.65,0,0,-1,1.5,true)===1.5)
  walk(1.5,1.72);walk(-.22,1.75);walk(-.22,.1);walk(.05,-.22)
  walk(2.58,-.22)
  assert.ok(Math.abs(p.y-1.51)<.02)
  walk(5.05,-.22);walk(5.05,1.68);walk(.9,1.68)
  assert.equal(p.y,3.02)
  const captor={x:-2.46,y:3.02,z:2.69}
  assert.ok(!space.clear(p,captor))
  use(space,p)
  assert.ok(space.clear(p,captor))
  walk(-.3,1.68)
  use(space,p)
  // The closing leaf must yield while the officer is in its swing.
  assert.ok(!space.blocked(p.x,p.z,p.y))
  walk(-1.2,1.68)
  use(space,p)
  assert.ok(space.blocked(.18,1.7,3.02))
})

test('Windows block bodies but pass rounds, and back and bath doors swing and latch',()=>{
  const space=loadHouse()
  for(const [x,y,z,dx,dz] of [[3.6,1.4,5,0,-1],[6,1.6,2,-1,0],[-6,1.5,1.6,1,0],[6,4.53,2,-1,0]]){
    const d=space.ray(x,y,z,dx,0,dz,4,false)
    assert.ok(d<1.2)
    assert.ok(space.blocked(x+d*dx,z+d*dz,y-1.4))
    assert.ok(space.ray(x,y,z,dx,0,dz,4,true)>d+.3)
  }
  for(const [x,y,z,dx,dz] of [[-1.27,-.026,-4.92,0,1],[-1.55,3.02,-1.1,-1,0]]){
    const p={x,y,z}
    assert.ok(space.blocked(x+dx,z+dz,y))
    use(space,p)
    assert.ok(!space.blocked(x+dx,z+dz,y))
    use(space,p)
    assert.ok(space.blocked(x+dx,z+dz,y))
  }
})
