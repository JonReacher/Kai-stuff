import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {handoffTick,scoreMission,witnessReport} from './release/incident/mission.mjs'
import {incidentPan,incidentFootfall,incidentStride,footSurface,peakCurve} from './release/incident/audio.mjs'
import {incidentSetup} from './release/incident/replay.mjs'

test('Only a revealed feint earns restraint credit for stopping an armed suspect',()=>{
  for(const result of ['Suspect downed','Threat stopped']){
    const s={result,losses:0,timer:25,post:{time:20,secured:true,reported:true},enemy:{feint:true}}
    assert.equal(scoreMission(s).total,90)
    Object.assign(s.enemy,{feint:false,feintedAt:0,reversing:false})
    assert.equal(scoreMission(s).total,100)
    assert.equal(scoreMission(s).grade,'S')
    s.result='Friendly fire'
    assert.equal(scoreMission(s).restraint,0)
    delete s.enemy.feintedAt
    s.result=result
    s.post.wasSurrendered=true
    assert.equal(scoreMission(s).restraint,10)
    s.post.shotAfterSurrender=true
    assert.equal(scoreMission(s).restraint,0)
  }
})

test('Footsteps change sides with the camera, including quarter turns',()=>{
  const p={x:3,z:5,yaw:0}, east={x:6,z:5}, north={x:3,z:1}
  assert.equal(incidentPan(p,east),1)
  assert.equal(incidentPan(p,north),0)
  p.yaw=Math.PI/2
  assert.equal(incidentPan(p,north),1)
  p.yaw=Math.PI
  assert.equal(incidentPan(p,east),-1)
  assert.ok(Math.abs(incidentPan(p,p))<1e-8)
})

test('Indoor surfaces follow the map, including upstairs and both sides of the restaurant entrance',()=>{
  const lot={restaurant:true},space={indoors:p=>p.z<0}
  assert.equal(footSurface({lot:{}},{x:19,y:0}),'pavement')
  assert.equal(footSurface({lot,space},{x:18,y:0,z:-1}),'tile')
  assert.equal(footSurface({lot,space},{x:1,y:0,z:1}),'pavement')
  assert.equal(footSurface({lot,barricade:{house:true}},{x:1,y:3.02}),'wood')
  assert.equal(footSurface({},{x:12,y:5.6}),'tile')
  assert.equal(footSurface({},{x:6,y:2.2}),'metal')
  assert.equal(footSurface({},{x:19,y:0}),'wood')
})

test('Each walker varies their own footfalls. Cover dulls the sound and running adds a second layer',()=>{
  const heard=[],p={},npc={}
  const sound={inside:true,weapon:(...args)=>heard.push(args)}
  const clips=JSON.parse(readFileSync(new URL('./release/incident/weapons.json',import.meta.url)))
  for(const surface of ['wood','metal','tile','pavement']){
    let prev
    for(let i=0;i<20;i++){
      incidentFootfall(sound,p,surface,.3,0,false)
      const [key,,,,top]=heard.at(-1)
      assert.ok(key!==prev&&key.startsWith(surface)&&clips[key])
      prev=key
      incidentFootfall(sound,npc,surface,.18,-.7,true,false)
      const [step,run]=heard.slice(-2)
      assert.ok(clips[step[0]]&&clips[run[0]]&&run[0].startsWith('run'))
      assert.ok(step[4]<top&&step[3]===-.7&&run[3]===-.7)
    }
  }
})

test('Blocked movement is silent and strides track distance across frame rates and gaits',()=>{
  for(const fps of [15,30,60,120]){
    for(const [speed,expected] of [[3.44,28],[5.65,34],[1.72,21]]){
      const p={x:0,z:0}
      let steps=0
      for(let i=0;i<fps;i++)assert.equal(incidentStride(p,0,0,false),false)
      for(let i=0;i<fps*10;i++){
        const start=p.x
        p.x+=speed/fps
        if(incidentStride(p,start,0,speed>5,speed<2))steps++
      }
      assert.equal(steps,expected)
    }
  }
})

test('Sound variation leaves random draws for encounters and shot dispersion alone',()=>{
  const mix=readFileSync(new URL('./release/incident/audio.mjs',import.meta.url),'utf8')
  assert.doesNotMatch(mix,/Math\.random/)
})

test('Peak protection preserves quiet sounds and bounds loud overlaps',()=>{
  const curve=peakCurve()
  assert.equal(curve[2048],0)
  assert.equal(curve[2304],.5)
  for(let i=1;i<curve.length;i++){
    assert.ok(Math.abs(curve[i])<.94)
    assert.ok(curve[i]>=curve[i-1])
  }
})

function witnessTest(){
  const calls=[]
  const actor={x:1,y:0,z:2,root:{visible:true},low:0,height:1.7,state:'flee',speed:3.8,gender:'f'}
  const s={enemy:{x:3,y:0,z:-16,low:0},p:{x:0,y:0,z:0,yaw:0},space:{clear:()=>true},hints:new Set,
    witnessCount:0,nextWitness:0,timer:5,sound:{say:line=>calls.push(line)},visible:()=>true,panTo:()=>0}
  return {s,actor,calls}
}
test('A passing witness gives one quick, recent sighting without changing movement',()=>{
  const {s,actor,calls}=witnessTest()
  actor.speed=0
  witnessReport(s,actor)
  assert.equal(calls.length,0)
  actor.speed=3.8
  s.enemy.z=24
  s.space.clear=()=>false
  s.timer=10
  witnessReport(s,actor)
  assert.equal(s.witness.text,'North end!')
  assert.equal(s.witness.seen.z,-16)
  assert.equal(actor.speed,3.8)
  assert.equal(actor.state,'flee')
  assert.ok(s.witness.until-s.timer<2)
  s.timer=18
  s.space.clear=()=>true
  witnessReport(s,actor)
  assert.deepEqual(calls,['northF'])
})
test('No hints through walls, in fixed exercises, after closure or from stale reports',()=>{
  const {s,actor,calls}=witnessTest()
  s.space.clear=()=>false
  witnessReport(s,actor)
  actor.sighting={x:3,y:5.6,z:14,time:-100}
  witnessReport(s,actor)
  s.sandbox={id:'rescue'}
  s.space.clear=()=>true
  witnessReport(s,actor)
  s.sandbox=null;s.post={}
  witnessReport(s,actor)
  assert.equal(calls.length,0)
})

test('Scores reward safe outcomes and both optional tasks regardless of evacuees remaining',()=>{
  const s={result:'Suspect surrendered',losses:0,evacuated:3,timer:27,post:{time:20,secured:true,reported:true}}
  assert.equal(scoreMission(s).grade,'S')
  assert.equal(scoreMission(s).total,100)
  s.evacuated=37
  assert.equal(scoreMission(s).total,100)
  s.result='Suspect downed'
  const downed=scoreMission(s)
  assert.deepEqual([downed.success,downed.grade,downed.restraint,downed.care],[true,'A',0,10])
  s.result='Threat stopped'
  assert.equal(scoreMission(s).total,90)
  s.losses=1
  assert.equal(scoreMission(s).total,75)
  s.post=null
  assert.equal(scoreMission(s).total,65)
})
test('Only the response from mall entry to containment counts toward time points',()=>{
  const s={result:'Suspect surrendered',losses:0,enteredAt:95,timer:400,post:{secured:true,reported:true}}
  for(const [elapsed,points] of [[0,20],[30.99,20],[31,19],[33,19],[34,18],[87,1],[88,0],[272,0]]){
    s.post.time=s.enteredAt+elapsed
    const score=scoreMission(s)
    assert.equal(score.seconds,Math.floor(elapsed))
    assert.equal(score.speed,points)
    assert.equal(score.total,80+points)
  }
  s.post.time=125
  s.timer=3600
  assert.equal(scoreMission(s).grade,'S')
})
test('Mall pay falls by a factor of 1.3 per grade at the timing and score cutoffs',()=>{
  const s={result:'Suspect surrendered',losses:0,enteredAt:5,timer:200,post:{secured:true,reported:true}}
  for(const [losses,seconds,total,grade,payout] of [
    [0,30,100,'S',300],[0,31,99,'A',231],[0,60,90,'A',231],[0,61,89,'B',178],
    [1,60,75,'B',178],[1,61,74,'C',137],[2,60,60,'C',137],[2,61,59,'D',105]
  ]){
    s.losses=losses
    s.post.time=s.enteredAt+seconds
    const score=scoreMission(s)
    assert.deepEqual([score.total,score.grade,score.payout],[total,grade,payout])
  }
})
test('Failure never earns response points or pay, and practice cannot earn money',()=>{
  const s={losses:0,enteredAt:10,timer:14}
  for(s.result of ['Friendly fire','Civilians lost','Officer down']){
    const score=scoreMission(s)
    assert.deepEqual([score.grade,score.speed,score.payout],['F',0,0])
  }
  s.sandbox={id:'free'}
  s.result='Suspect surrendered'
  assert.equal(scoreMission(s).payout,0)
})
test('The surrender hold must be released before securing, reporting or handing over', t=>{
  globalThis.matchMedia=()=>({matches:false})
  t.after(()=>{delete globalThis.matchMedia})
  const s={p:{x:0,y:0,z:0,yaw:0,head:1.6},enemy:{x:0,y:0,z:1},space:{ray:()=>1},
    post:{waiting:true,held:0,weapon:{visible:true},surrendered:true,needsAid:false},
    sound:{say(){},click(){},radio(){}},radio(){},end(){this.finished=true}}
  const press=(key,duration=.03)=>handoffTick(s,duration,{KeyF:key})
  press(true,3)
  assert.ok(!s.post.secured && !s.finished)
  press(false)
  s.space.ray=()=>.5
  press(true);press(false)
  assert.ok(!s.post.secured)
  s.space.ray=()=>1
  press(true);press(false)
  assert.equal(s.post.weapon.visible,false)
  assert.equal(s.post.secured,true)
  press(true);press(false)
  assert.equal(s.post.reported,true)
  assert.equal(s.post.medical,false)
  press(true,1.25)
  assert.equal(s.finished,true)
})

test('Replay reuses the starting decisions but does not fix future gameplay',()=>{
  const setup=incidentSetup(),s={plan:{draws:[],feint:true},enemy:{}}
  const scene=()=>Array.from({length:80},setup.sample)
  const start=setup.build(s,scene)
  assert.deepEqual(setup.build(s,scene),start)
  assert.equal(s.enemy.feint,true)
  setup.sample()
  assert.equal(s.plan.draws.length,80)
})
test('The shipped game has finite reserves, the tutorial, a 5× replay and embedded dialogue',()=>{
  const html=readFileSync(new URL('../Lockdown.html',import.meta.url),'utf8')
  assert.doesNotMatch(html,/refill reserve|reserve replenished|reload and resupply|supply desk and press/i)
  for(const hook of ['beginHandoff(this','startTutorial','incidentReplay.record(this)','Replay · 5×','incidentStep(this','source.buffer=this.dialogue'])assert.ok(html.includes(hook),hook)
  assert.ok(html.includes(readFileSync(new URL('release/incident/dialogue.mp3',import.meta.url)).toString('base64')))
})
