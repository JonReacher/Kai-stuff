import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {Matrix4,Scene} from 'three'
import {loadPack,V,Q} from '../src/assets.js'
import {prepareMotion,Person} from '../src/actors.js'
import {Space,clamp} from '../src/space.js'

// Use the actual release solver with real skeletons, a flat floor and a
// repeatable lateral impulse. The Vite-only source predates this release.
test('Suspects settle without folding at the waist after impacts from different directions',async()=>{
  globalThis.createImageBitmap=async()=>({width:512,height:512})
  globalThis.document={querySelector:()=>null,createElement:()=>({getContext:()=>({})})}
  globalThis.fetch=async()=>new Response(readFileSync('public/mall.bin'))
  await loadPack()
  prepareMotion()
  const html=readFileSync('Lockdown.html','utf8')
  const start=html.indexOf('const Ui=1/90'),end=html.indexOf('const Ao=Te(0,1,0)',start)
  assert.ok(start>0&&end>start)
  const Solver=runInNewContext(html.slice(start,end)+'; W0',{
    Te:V,sn:Q,He:Matrix4,dt:clamp,Math:Object.assign(Object.create(Math),{random:()=>.65})
  })
  const scene=new Scene(),ground=new Space()
  ground.add(0,-.1,0,30,.2,30,'floor')
  ground.finalize()
  const positions=[]
  for(const state of ['stand','cover'])for(let i=0;i<8;i++){
    const actor=new Person(i%2?'M7':'M39',0,0,'subject',scene,'usp')
    Object.assign(actor,{phase:i/8,yaw:0,state})
    actor.animate(.01,true)
    const body=new Solver(actor,ground,V(Math.sin(i*Math.PI/4),0,Math.cos(i*Math.PI/4)))
    for(let t=0;t<300;t++)body.step()
    const pts=body.points
    assert.ok(pts.Hips.p.y<.3&&pts.Head.p.y<.5)
    for(const side of ['Left','Right']){
      const hip=pts[side+'UpLeg'].p,knee=pts[side+'Leg'].p
      const bend=V().subVectors(pts.Neck.p,hip).angleTo(V().subVectors(hip,knee))
      assert.ok(bend<80*Math.PI/180,'hip flexion '+bend*180/Math.PI)
    }
    positions.push(pts.Head.p.clone())
    actor.remove(scene)
  }
  assert.ok(positions[0].distanceTo(positions[4])>.6)
})
