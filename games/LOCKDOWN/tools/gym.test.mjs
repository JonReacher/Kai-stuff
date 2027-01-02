import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {unzipSync} from 'fflate'
import {Group} from 'three'
import {Space} from '../src/space.js'
import {gymLayout} from './release/gym/layout.mjs'
import {gymRoster,gymSpace} from './release/gym/space.mjs'
import {gymBlastDamage,gymReportTarget} from './release/gym/mission.mjs'

function load(){
  const files=unzipSync(readFileSync(new URL('./release/gym/gym.bin',import.meta.url)))
  assert.deepEqual(Object.keys(files),['scene.json','0.webp'])
  const plan=gymLayout(JSON.parse(new TextDecoder().decode(files['scene.json'])))
  const s=gymSpace(plan,Array.from({length:plan.doors.length*2},()=>new Group()),Space)
  s.onDoor=()=>{}
  return s
}

test('All gym rooms have a roof, walkable approaches, a single level and connected spawn points',()=>{
  const s=load(),reached=new Set()
  const key=(x,z)=>Math.round(x*5)+Math.round(z*5)*512
  const stack=[[Math.round(5*s.spawn.x),Math.round(5*s.spawn.z)]]
  for(const d of s.doors)d.open=true
  s.update(s.spawn,1,false,[])
  while(stack.length){
    const [i,j]=stack.pop(),x=i/5,z=j/5,k=key(x,z)
    if(reached.has(k)||s.blocked(x,z,0,.31))continue
    reached.add(k)
    stack.push([i-1,j],[i+1,j],[i,j+1],[i,j-1])
  }
  assert.ok(s.rooms.length>=30)
  for(const room of s.rooms){
    let n=0
    for(let x=room.l+.79;x<room.r-.7;x+=.56)for(let z=room.t+.79;z<room.b-.7;z+=.56){
      if(s.blocked(x,z,0,.47)||s.doors.some(d=>Math.hypot(x-d.x,z-d.z)<1.48))continue
      assert.ok(reached.has(key(x,z)),room.name+' '+x+' '+z)
      assert.equal(s.surface(x,z),0)
      assert.ok(s.ray(x,1.8,z,0,1,0,9)<9,room.name)
      n++
    }
    assert.ok(n>=room.limit,room.name)
  }
  assert.ok(!s.blocked(1,-8))
})

test('Redeploy varies the count and positions, with one carrier inside the four-person ceiling',()=>{
  const s=load(),populations=new Set()
  let seed=731
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(let n=0;n<50;n++){
    const {threats,casualties}=gymRoster(s,n?random:()=>.999999)
    populations.add(threats.length)
    assert.equal(casualties.length,5)
    assert.equal(threats.filter(a=>a.vest).length,1)
    assert.equal(threats.find(a=>a.vest).room.type,'court')
    assert.ok(threats.some(a=>a.armored))
    for(const room of s.rooms){
      const count=threats.filter(a=>a.room===room).length
      assert.ok(count<=4&&(room.limit?count>=1:!count))
    }
    for(const a of [...threats,...casualties]){
      assert.ok(!s.blocked(a.x,a.z))
      assert.ok(!threats.some(b=>a!==b&&Math.hypot(a.x-b.x,a.z-b.z)<1.3))
    }
  }
  assert.ok(populations.size>8)
})

test('Doors protect against shots and blasts and prevent reports through walls',()=>{
  const s=load()
  const {x,z}=s.doors.find(d=>d.label==='Concourse')
  const p={x,y:0,z:z+1,head:1.6},body={x,y:0,z:z-1}
  s.casualties=[body]
  assert.equal(s.blocked(x,z),true)
  assert.equal(s.clear(p,body),false)
  assert.equal(gymBlastDamage(s,p,body),0)
  assert.equal(gymReportTarget(s,p),undefined)
  s.update(p,.55,true,[])
  assert.equal(s.blocked(x,z),false)
  assert.ok(gymBlastDamage(s,p,body)>=100)
  assert.equal(gymBlastDamage(s,p,{x,y:0,z:z-10}),0)
  assert.equal(gymReportTarget(s,p),body)
  body.reported=true
  assert.equal(gymReportTarget(s,p),undefined)
  s.update(p,.55,true,[])
  assert.equal(s.clear(p,body),false)
})

test('Both gym door leaves slide at full size and block only the covered edges',()=>{
  for(const across of [true,false]){
    const groups=[new Group(),new Group()]
    const door={x:0,z:0,width:2,across}
    const s=gymSpace({solids:[],doors:[door],bounds:{minX:-5,maxX:5,minZ:-5,maxZ:5}},groups,Space)
    s.onDoor=()=>{}
    const point=u=>({x:across?u:1,z:across?1:u,y:0})
    const clear=u=>s.clear(point(u),{x:across?u:-1,z:across?-1:u,y:0})
    s.update(point(0),.2,true,[])
    assert.ok(clear(0)&&!clear(-.7)&&!clear(.7))
    for(const [i,g] of groups.entries()){
      assert.ok(g.position[across?'x':'z']*(i?1:-1)>.9)
      assert.deepEqual(g.scale.toArray(),[1,1,1])
    }
    s.update(point(0),1,false,[])
    assert.ok(clear(-.7)&&clear(.7))
    s.update(point(0),1,true,[])
    assert.ok(!clear(0))
  }
})
