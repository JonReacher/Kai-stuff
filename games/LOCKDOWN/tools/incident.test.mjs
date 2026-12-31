import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {handoffTick,scoreMission,witnessReport} from './release/incident/mission.mjs'
import {incidentPan,incidentFootfall,incidentStride} from './release/incident/audio.mjs'
import {incidentSetup} from './release/incident/replay.mjs'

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

test('Footfalls use decoded clips only and avoid a repeat when possible',()=>{
  const steps={Stone:['Stone1','Stone3','Stone4']}
  const heard=[]
  const s={steps,sound:name=>heard.push(name)}
  for(let i=0;i<30;i++)incidentFootfall(s,'Stone',.4,0)
  assert.equal(heard.length,30)
  assert.ok(heard.every((name,i)=>steps.Stone.includes(name)&&name!==heard[i-1]))
})
test('Standing against a wall is silent and player cadence is independent of frame rate',()=>{
  for(const fps of [15,30,60,120]){
    const p={x:0,z:0,vx:3.44}
    let steps=0
    for(let i=0;i<fps;i++)assert.equal(incidentStride(p,0,0,false),false)
    for(let i=0;i<fps;i++){
      const start=p.x
      p.x+=p.vx/fps
      if(incidentStride(p,start,0,false))steps++
    }
    assert.equal(steps,4)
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

test('Scores reward safe outcomes and both optional tasks, independent of elapsed time',()=>{
  const s={result:'Suspect surrendered',losses:0,evacuated:3,post:{secured:true,reported:true}}
  assert.equal(scoreMission(s).grade,'S')
  assert.equal(scoreMission(s).total,100)
  s.evacuated=37
  assert.equal(scoreMission(s).total,100)
  s.result='Threat stopped'
  assert.equal(scoreMission(s).total,90)
  s.losses=1
  assert.equal(scoreMission(s).total,75)
  s.post=null
  assert.equal(scoreMission(s).total,65)
  for(s.result of ['Friendly fire','Civilians lost','Officer down'])assert.equal(scoreMission(s).grade,'F')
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
  for(const hook of ['beginHandoff(this','startTutorial','incidentReplay.record(this)','Replay · 5×','incidentStep(this','incidentVoice.call(this'])assert.ok(html.includes(hook),hook)
  assert.ok(html.includes(readFileSync(new URL('release/incident/dialogue.mp3',import.meta.url)).toString('base64')))
})
