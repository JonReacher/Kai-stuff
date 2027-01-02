import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {catalog} from './release/armory/catalog.mjs'
import {playerVolley} from './release/incident/ballistics.mjs'
import {bloodEffects} from './release/incident/blood.mjs'
import {firstAid,wound,woundTick} from './release/incident/wounds.mjs'
import {incidentTrack} from './release/incident/replay.mjs'

function incident(){
  return {
    p:{hp:100,bleed:0,bloodLoss:0,aid:firstAid()},enemy:{hp:100,state:'stand'},camera:new T.PerspectiveCamera(),
    ends:0,stops:0,
    end(result){this.result=result;this.finished=true;this.ends++},
    resolve(surrender){assert.equal(surrender,false);this.stops++;this.ending=2.65;this.enemy.state='down';this.post={downed:this.enemy.downed}}
  }
}

function advance(s,seconds,input={},fps=60){
  for(let i=0;i<Math.round(seconds*fps);i++)woundTick(s,1/fps,input,s.career)
}

test('Damage accumulates in whole HP at the same rate across frame rates',()=>{
  for(const fps of [15,30,60,144]){
    const s=incident(),p=s.p
    wound(s,p,15)
    advance(s,4,{},fps)
    assert.equal(p.hp,82)
    wound(s,p,23)
    advance(s,10,{},fps)
    assert.equal(p.hp,40)
    advance(s,40,{},fps)
    assert.deepEqual([p.hp,s.result,s.ends],[0,'Officer down',1])
  }
})

test('Only a completed hold spends a bandage, with no free reload or health',()=>{
  const s=incident(),p=s.p,hold={bandage:true}
  const kit=p.aid
  advance(s,3,hold)
  assert.deepEqual([kit.bandage,kit.tourniquet],[2,1])
  wound(s,p,20)
  advance(s,3,hold)
  assert.equal(kit.bandage,2,'a key already held is not a new treatment')
  advance(s,.1)
  Object.assign(p,{loading:.3,mag:3,reserve:8})
  advance(s,2,hold)
  assert.deepEqual([p.loading,p.mag,p.reserve,kit.active],[0,3,8,'bandage'])
  advance(s,.1)
  assert.deepEqual([kit.bandage,kit.progress,kit.active],[2,0,''])
  advance(s,2.2,hold)
  assert.equal(kit.bandage,1)
  assert.deepEqual([p.bleed,p.bloodLoss,p.hp],[0,0,73])
  advance(s,20,hold)
  assert.equal(p.hp,73)
  wound(s,p,20)
  advance(s,3,hold)
  assert.equal(kit.bandage,1)
  advance(s,.1)
  advance(s,2.2,hold)
  assert.equal(kit.bandage,0)
  advance(s,.1)
  wound(s,p,15)
  advance(s,3,hold)
  assert.ok(p.bleed>0)
  assert.equal(kit.tourniquet,1)
  assert.deepEqual(incident().p.aid,firstAid())
})

test('The tourniquet can save a last HP but does not prevent new bleeding',()=>{
  const s=incident(),p=s.p
  p.hp=21
  wound(s,p,20)
  advance(s,.3,{tourniquet:true})
  assert.equal(p.aid.tourniquet,1)
  advance(s,.1,{tourniquet:true})
  advance(s,10)
  assert.deepEqual([p.hp,p.bleed,p.aid.tourniquet,p.aid.bandage],[1,0,0,2])
  assert.equal(s.ends,0)

  const fresh=incident()
  wound(fresh,fresh.p,56)
  advance(fresh,.4,{tourniquet:true})
  advance(fresh,.2)
  wound(fresh,fresh.p,15)
  advance(fresh,4,{tourniquet:true})
  assert.equal(fresh.p.bleed,.75)
  assert.equal(fresh.p.hp,25)
  advance(fresh,2.2,{bandage:true})
  assert.deepEqual([fresh.p.bleed,fresh.p.aid.tourniquet,fresh.p.aid.bandage],[0,0,1])
})

test('A medkit treats bleeding or lost HP, once per completed hold, up to 100 HP',()=>{
  for(const fps of [15,30,60,144]){
    const s=incident(),p=s.p,hold={medkit:true}
    let spent=0
    s.career={useMedkit(){spent++;return true}}
    p.aid=firstAid(2)
    advance(s,4,hold,fps)
    wound(s,p,74)
    advance(s,1,hold,fps)
    assert.deepEqual([spent,p.downed,p.aid.active],[0,true,''])
    advance(s,1)
    advance(s,2,hold,fps)
    advance(s,1)
    assert.deepEqual([p.aid.active,p.aid.progress,p.aid.medkit,spent],['',0,2,0])
    advance(s,3,hold,fps)
    assert.deepEqual([p.hp,p.downed,p.bleed,p.bloodLoss,p.aid.medkit,spent],[52,false,0,0,1,1])
    advance(s,4,hold,fps)
    assert.equal(spent,1)
    advance(s,.1)
    advance(s,3,hold,fps)
    assert.deepEqual([p.hp,p.aid.medkit,p.aid.bandage,p.aid.tourniquet,spent],[100,0,2,1,2])
    wound(s,p,20)
    advance(s,.1)
    advance(s,4,hold,fps)
    assert.ok(p.bleed>0&&spent===2)
  }
})

test('A fatal bleed cannot spend a kit and a kit spent in another tab cannot heal',()=>{
  const s=incident()
  s.career={useMedkit(){return false}}
  s.p.aid=firstAid(1)
  wound(s,s.p,20)
  advance(s,3,{medkit:true})
  assert.deepEqual([s.p.hp,s.p.bleed,s.p.aid.medkit],[77,1,0])
  const fatal=incident()
  fatal.p.aid=firstAid(1)
  wound(fatal,fatal.p,98)
  advance(fatal,4,{medkit:true})
  assert.deepEqual([fatal.p.hp,fatal.p.aid.medkit,fatal.ends],[0,1,1])
})

test('A lethal wound cannot be undone by finishing a hold late',()=>{
  const s=incident()
  s.p.hp=23
  wound(s,s.p,22)
  advance(s,3,{bandage:true})
  assert.deepEqual([s.p.hp,s.p.aid.bandage,s.ends],[0,2,1])
})

test('A full shotgun hit gives time to get to cover and treat the wound',()=>{
  for(const fps of [15,30,60,144]){
    const s=incident(),p=s.p
    wound(s,p,56)
    advance(s,10,{},fps)
    assert.equal(p.hp,16)
    advance(s,2.2,{bandage:true},fps)
    assert.deepEqual([p.hp,p.bleed,p.aid.bandage],[10,0,1])
    wound(s,p,7)
    assert.ok(p.bleed>0)
    advance(s,6,{},fps)
    assert.equal(s.result,'Officer down')
  }
})

test('Blood follows the active floor, stops after treatment and reuses a bounded pool',()=>{
  for(const restaurant of [false,true]){
    const s=incident(),scene=new T.Scene()
    const y=restaurant?0:5.6
    Object.assign(s,{scene,timer:0,space:{surface:()=>y},effects:[]})
    if(restaurant)s.lot={dynamics:new T.Group()}
    Object.assign(s.p,{x:0,y,z:0})
    const blood=s.blood=bloodEffects(s,T,()=>new T.Texture())
    assert.equal(s.effects.length,0)
    wound(s,s.p,12)
    const [group]=s.effects
    assert.equal(group.parent,restaurant?s.lot.dynamics:scene)
    assert.equal(group.children.length,1)
    for(const m of group.children)assert.equal(m.position.y,y+.006)
    s.p.z+=1
    s.timer=1.2
    blood.update()
    assert.equal(group.children.length,2)
    advance(s,2.2,{bandage:true})
    s.timer=10
    blood.update()
    assert.equal(group.children.length,2)
    Object.assign(s.enemy,{x:1,z:1,y})
    const point=new T.Vector3(1,y+1,1),aim=new T.Vector3(0,0,1)
    blood.hit(s.enemy,point,aim)
    s.timer+=.5
    blood.update()
    assert.equal(group.children.filter(m=>m.visible).length,3)
    for(let i=0;i<100;i++)blood.hit(s.enemy,point,aim)
    assert.equal(group.children.length,9)
    assert.equal(group.children.filter(m=>m.name==='trail').length,3)
    assert.equal(new Set(group.children.map(m=>m.geometry)).size,1)
    s.timer+=25
    blood.update()
    assert.ok(group.children.every(m=>!m.visible))
    blood.dispose()
    assert.equal(group.parent,null)
  }
})

test('A shooter hit leaves a brief burst and subsequent drips follow the wounded joint',()=>{
  const s=incident(),root=new T.Group(),joint=new T.Bone()
  root.add(joint)
  joint.position.y=1.3
  Object.assign(s.enemy,{root,x:0,y:0,z:0,height:1.83,cool:0,model:{skeleton:{bones:[root,joint]}}})
  Object.assign(s.p,{x:0,z:6,hits:0})
  const point=new T.Vector3(0,1.3,.14)
  Object.assign(s,{scene:new T.Scene(),timer:0,space:{ray:()=>160},effects:[],actors:[s.enemy],
    raycaster:{set(){},ray:{distanceSqToPoint:()=>0},intersectObject:()=>[{distance:5.86,point}]}})
  s.blood=bloodEffects(s,T,()=>new T.Texture())
  playerVolley(s,{gun:catalog.guns[0]},new T.Vector3(0,1.3,6),new T.Vector3(0,0,-1),()=>false,()=>false,()=>.5)
  assert.ok(s.enemy.bleed>0)
  const [group]=s.effects
  const airborne=()=>group.children.filter(m=>m.visible&&m.position.y>.01)
  assert.equal(airborne().length,2)
  assert.ok(airborne().every(m=>m.name==='mist'&&m.geometry instanceof T.PlaneGeometry&&m.material.transparent&&
    !m.material.depthWrite&&m.position.distanceTo(point)<.03))
  const initial=airborne()[0].scale.x,opacity=airborne()[0].material.opacity
  s.timer=.2
  s.camera.rotation.y=.12
  s.blood.update()
  assert.ok(airborne().every(m=>m.scale.x>initial&&m.material.opacity<opacity))
  assert.ok(airborne().some(m=>m.position.x>.1)&&airborne().some(m=>m.position.x<-.1))
  assert.ok(airborne().every(m=>m.getWorldDirection(new T.Vector3()).dot(s.camera.getWorldDirection(new T.Vector3()))<-.999))
  s.timer=.5
  s.blood.update()
  assert.equal(airborne().length,0)
  assert.ok(group.children.some(m=>m.visible&&m.position.z>0))
  root.position.x=s.enemy.x=1
  joint.position.y=.8
  s.timer=1
  s.blood.update()
  assert.deepEqual(airborne().map(m=>m.position.toArray()),[[1,.8,.14]])
  wound(s,s.enemy,40,point,new T.Vector3(0,0,-1))
  s.timer=6
  s.blood.update()
  assert.equal(s.enemy.state,'down')
  assert.deepEqual(airborne().map(m=>m.name),['drip'])
  advance(s,9)
  s.timer=15
  s.blood.update()
  assert.equal(s.enemy.hp,0)
  assert.equal(airborne().length,0)
  s.blood.dispose()
})

test('At 27 HP an officer drops low until treated, including when crossing the threshold by bleeding',()=>{
  for(const damage of [72,73,85]){
    const s=incident()
    wound(s,s.p,damage)
    assert.equal(s.p.downed,damage>=73)
    advance(s,.5)
    assert.equal(s.p.downed,true)
    advance(s,2.2,{bandage:true})
    assert.equal(s.p.downed,false)
    assert.ok(s.p.hp>0&&s.p.hp<=27&&!s.p.bleed)
  }
})

test('Downing is inclusive, preserves remaining HP and resolves once, separately from lethal hits',()=>{
  for(const damage of [72,73,99,100,108]){
    const s=incident()
    wound(s,s.enemy,damage)
    assert.deepEqual([s.stops,!!s.enemy.downed,s.enemy.hp],
      [+(damage>=73),damage>=73&&damage<100,Math.max(0,100-damage)])
    advance(s,1)
    assert.equal(s.stops,1)
    assert.equal(s.enemy.bleed>0,s.enemy.hp>0)
    advance(s,15)
    assert.deepEqual([s.stops,s.enemy.hp,s.enemy.bleed,s.enemy.downed],[1,0,0,false])
  }
})

test('Bleeding carries through the down threshold without losing fractional damage',()=>{
  for(const fps of [15,30,60,144]){
    const s=incident()
    wound(s,s.enemy,30)
    advance(s,42.9,{},fps)
    assert.ok(s.enemy.hp>27&&s.stops===0)
    advance(s,.2,{},fps)
    assert.ok(s.enemy.hp<27&&s.enemy.downed&&s.post.downed)
    advance(s,30,{},fps)
    assert.deepEqual([s.stops,s.enemy.hp,s.enemy.bleed,s.enemy.downed,s.post.downed],[1,0,0,false,false])
  }
})

test('Surrender and sandbox endings keep wounds running without repeating the weapon drop',()=>{
  for(const sandbox of [false,true]){
    const s=incident()
    wound(s,s.enemy,40)
    let falls=0
    Object.assign(s.enemy,{state:'safe',root:new T.Group(),fall(){falls++;this.state='down'}})
    s.ending=2.65
    s.result='Suspect surrendered'
    const post={time:10,weapon:{},secured:true,reported:true,medical:true,wasSurrendered:true,surrendered:true}
    if(sandbox)s.sandbox={}
    else s.post=post
    advance(s,26)
    assert.deepEqual([falls,s.stops,s.enemy.downed,s.result],[1,0,true,'Suspect downed'])
    advance(s,20)
    assert.deepEqual([falls,s.stops,s.enemy.hp,s.result],[1,0,0,'Threat stopped'])
    if(!sandbox){
      assert.equal(s.post,post)
      assert.deepEqual([post.time,post.secured,post.medical,post.surrendered,post.downed],[10,true,true,false,false])
    }
  }
})

test('A follow-up on a downed suspect can kill without a second resolution',()=>{
  const s=incident()
  wound(s,s.enemy,75)
  const post=s.post
  wound(s,s.enemy,40)
  assert.equal(s.post,post)
  assert.deepEqual([s.stops,s.enemy.hp,s.enemy.bleed,s.post.downed,s.result],[1,0,0,false,'Threat stopped'])
})

test('A failed handoff after bleeding out is never replayed as a successful transfer',()=>{
  const s=incident(),track=incidentTrack()
  Object.assign(s,{timer:0,actors:[s.enemy],post:{},ending:2.65,result:'Threat stopped'})
  track.reset(s)
  wound(s,s.p,56)
  advance(s,16)
  s.timer=16
  track.record(s)
  assert.equal(s.ends,1)
  assert.equal(track.events.at(-1).text,'Officer down')
  assert.ok(!track.events.some(e=>e.text==='Handed over'))
})

test('Sandbox health recovery never starts a second source of incoming hits',()=>{
  const s=incident()
  s.sandbox={id:'free'}
  wound(s,s.p,56)
  assert.equal(s.p.hp,44)
  s.p.hp=100
  advance(s,20)
  assert.equal(s.p.hp,100)
  assert.equal(s.p.bleed,0)
  assert.deepEqual(s.p.aid,firstAid())
})
