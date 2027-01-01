import {test} from 'node:test'
import assert from 'node:assert/strict'
import {incidentTrack} from './release/incident/replay.mjs'

function mission() {
  return {
    p:{x:0,y:0,z:6.5,shot:0,hp:100,yaw:0}, lot:{space:{blocks:[{l:1,t:2,w:3,d:4}]}},
    timer:0, actors:[], result:'', evacuated:0, losses:0, called:0
  }
}

test('Replay snapshots separate approach, floor changes, evacuation and handoff', () => {
  const track = incidentTrack(), s = mission()
  track.reset(s)
  s.lot.space.blocks[0].l = 42
  assert.deepEqual(track.outside, [[1,2,3,4]])
  s.timer = 6
  s.lot = null
  track.record(s) // door transition while the mall assets load
  assert.equal(track.frames.length,1)

  const enemy = {x:-10,y:5.6,z:32.2,root:{visible:true}}
  const civilian = {x:0,y:0,z:54,root:{visible:true}}
  s.actors = [enemy,civilian]
  s.enemy = enemy
  s.p.z = 57
  track.record(s)
  s.timer = 6.1
  s.p.y = 5.6
  s.called++
  s.witness = {text:'Gallery!', until:7}
  track.record(s)
  s.timer = 6.15
  s.command = .5
  track.record(s)
  s.timer = 6.16
  s.command = 0
  s.enemy.feintedAt = s.timer
  track.record(s)
  s.timer = 9
  s.evacuated++
  civilian.root.visible = false
  enemy.state = 'down'
  s.result = 'Threat stopped'
  s.post = {}
  track.record(s)
  s.timer = 9.04
  s.post.secured = true
  s.finished = true
  track.record(s)
  track.record(s)
  assert.equal(track.frames.at(-1).time, 9.04)
  assert.equal(track.frames[1].dots[2], 0)
  assert.equal(track.frames[1].dots[5], 1)
  assert.equal(track.frames[1].dots[8], 0)
  assert.equal(track.frames.at(-1).dots[2], 1)
  assert.equal(track.frames.at(-1).dots[5], 3)
  assert.equal(track.frames.at(-1).dots[8], 4)
  assert.equal(track.frames.at(-1).evacuated, 1)
  assert.equal(track.indexAt(track.frames,5.9),0)
  assert.equal(track.indexAt(track.frames,6),1)
  assert.deepEqual(track.events.map(e=>e.text), [
    'South parking','Entered Westbridge Mall','Reached upper gallery',
    'Directed to exit · +1','Witness · Gallery!','Surrender ordered',
    'False surrender','Threat stopped','Scene secured','Handed over'
  ])

  track.reset({sandbox:{id:'free'}})
  assert.equal(track.frames.length,0)
  assert.equal(track.events.length,0)
})

test('Restaurant replays track the officer and suspect without parking or crowd data',()=>{
  const track=incidentTrack(),s=mission()
  s.lot={restaurant:true,doors:Array.from({length:7},()=>({rotation:{y:0}}))}
  s.barricade={door:4}
  s.enemy={x:-14.81,y:0,z:15.14,state:'stand',root:{visible:true}}
  s.actors=[s.enemy]
  track.reset(s)
  s.timer=7
  s.lot.doors[4].rotation.y=Math.PI/2
  s.enemy.state='safe'
  s.result='Suspect surrendered'
  s.post={}
  track.record(s)
  assert.deepEqual(track.outside,[])
  assert.equal(track.frames.at(-1).dots.length,6)
  assert.equal(track.frames[0].doors[4],0)
  assert.equal(track.frames.at(-1).doors[4],Math.fround(Math.PI/2))
  assert.deepEqual(track.events.map(e=>e.text),['McDonald’s · Barricaded suspect','Suspect surrendered'])
})

test('Long replays keep bounded samples and retain the beginning, scene change and final state', () => {
  const track = incidentTrack(), s = mission()
  track.reset(s)
  for (let i=1; i<=12000; i++) {
    s.timer = i/10
    if (i===53) {
      s.lot = null
      s.enemy = {x:1,y:0,z:1}
      s.actors = [s.enemy]
    }
    s.command = i%2
    track.record(s)
  }
  s.result = 'Officer down'
  s.finished = true
  track.record(s)
  assert.ok(track.frames.length <= 3600)
  assert.ok(track.events.length <= 512)
  assert.equal(track.events.at(-1).text, 'Officer down')
  assert.equal(track.frames[0].time,0)
  assert.equal(track.frames.find(f=>!f.lot).time,5.3)
  assert.equal(track.frames.at(-1).time,1200)
  assert.ok(track.frames.every((f,i)=> !i || f.time > track.frames[i-1].time))
})
