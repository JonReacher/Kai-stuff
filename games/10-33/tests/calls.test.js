import assert from 'node:assert/strict'
import test from 'node:test'
import * as THREE from 'three'
import { buildCall } from '../src/scenery/calls.js'

// Generate actual room and collision meshes. Label and texture drawing do
// not need a WebGL context for these traversal tests.
function canvasStub(t) {
  const context=new Proxy({
    createRadialGradient:()=>({addColorStop(){}}),
    getImageData:()=>({data:new Uint8Array(4)}),
  },{ get:(target,key)=>target[key] ?? (()=>{}) })
  globalThis.document={createElement:()=>({getContext:()=>context})}
  t.after(()=>{delete globalThis.document})
}
test('every case spawn is supported and each new doorway is usable from both sides',t=>{
  canvasStub(t)
  let count=0
  for(let id=1;id<=7;id++){
    const {world,people,spawn}=buildCall(new THREE.Scene(),id)
    for(const p of [spawn,...people]) assert.ok(world.ground(p.clone(),1.8),'spawn '+id)
    const doors=world.doors
    for(const d of doors.leaves) {
      count++
      for(const direction of [1,-1]) {
        const pos=d.center.clone()
        pos.y=pos.y>3?3.24:0
        pos.z+=direction*.73
        const eye=pos.clone()
        eye.y+=1.64
        const ray=new THREE.Vector3(0,0,-direction)
        assert.equal(world.cast(eye,ray,2)?.door?.name,d.name)
        doors.toggle(d,pos)
        for(let i=0;i<20;i++) doors.update(1/30,pos,[])
        world.move(pos,0,-direction*1.48,1.8)
        assert.ok((pos.z-d.center.z)*direction<-.58,d.name)
        doors.reset()
      }
    }
  }
  assert.equal(count,26)
})

test('walk from the motel courtyard up to every upper room and back down',t=>{
  canvasStub(t)
  const {world}=buildCall(new THREE.Scene(),1)
  for(const x of [-6.8,0,6.8]){
    const p=new THREE.Vector3(-8.72,0,1)
    const walk=(a,b)=>world.move(p,a,b,1.8)
    walk(8.72,0)
    walk(0,-2.68)
    walk(x,0)
    const door=world.doors.leaves.find(d=>Math.abs(d.center.x-x)<.01 && d.center.y>3)
    world.doors.toggle(door,p)
    for(let i=0;i<20;i++) world.doors.update(1/30,p,[])
    walk(0,-3)
    assert.ok(Math.abs(p.x-x)<.04 && p.z<-4.63 && Math.abs(p.y-3.24)<.06)
    walk(0,3)
    walk(-x,0)
    walk(0,2.68)
    walk(-8.72,0)
    assert.ok(p.x<-8.6 && Math.abs(p.y)<.03)
  }
})
