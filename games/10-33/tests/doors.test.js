import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { Hinges } from '../src/doors.js'
import { CollisionWorld } from '../src/collision.js'
import { box } from '../src/scenery/paint.js'
import { framePacer } from '../src/performance.js'

test('hinged doors open away from either side, turn their collision volume and reset',()=>{
  for(const side of [-1,1]) for(const angle of [0,.235]) {
    const root=new THREE.Group()
    root.rotation.y=angle
    const solids=new THREE.Group()
    box(solids,0,0,-.1,0,20,.2,20)
    const w=new CollisionWorld(solids)
    w.doors=new Hinges()
    const leaf=new THREE.Group()
    box(leaf,0,0,1.25,0,1.2,2.5,.08)
    const door=w.doors.add(root,leaf,'test')
    const p=root.localToWorld(new THREE.Vector3(0,0,side))
    const eye=p.clone().setY(1.6),direction=p.clone().negate()
    assert.equal(w.cast(eye,direction,2)?.door,door)
    assert.equal(w.clear(new THREE.Vector3(),1.78),false)
    w.doors.toggle(door,p)
    for(let i=0;i<20;i++) w.doors.update(.035,p,[])
    assert.equal(door.opening,side*Math.PI/2)
    assert.equal(w.clear(new THREE.Vector3(),1.78),true)
    assert.equal(w.clear(root.localToWorld(new THREE.Vector3(-.6,0,-side*.6)),1.78),false)
    w.doors.toggle(door,p)
    for(let i=0;i<20;i++) w.doors.update(.035,new THREE.Vector3(),[])
    assert.notEqual(door.opening,0)
    w.doors.reset()
    assert.equal(door.opening,0)
    assert.equal(door.goal,0)
  }
})

test('30 FPS pacing is stable on common display refresh rates and recovers after a stall',()=>{
  for (const hz of [30,60,75,120,144]) {
    const frame=framePacer()
    let frames=0
    for(let i=0;i<3*hz;i++) if(frame(i*1000/hz,30)) frames++
    assert.equal(frames,90)
    assert.equal(frame(3420,30),true)
    assert.equal(frame(3430,30),false)
    assert.equal(frame(3431,30,true),true)
    assert.equal(frame(3432,0),true)
  }
})
