import assert from 'node:assert/strict'
import test from 'node:test'
import * as THREE from 'three'
import { CollisionWorld } from '../src/collision.js'
import { createPatrol } from '../src/patrol.js'
import { createPickups } from '../src/pickups.js'

function fixture(points = [[0, -2, true]]) {
  const floor = new THREE.Mesh(new THREE.BoxGeometry(40, .2, 40))
  floor.position.y = -.1
  const world = new CollisionWorld(floor)
  const actors = points.map(([x, z, armed]) => ({
    actor: new THREE.Group(), armed, start: new THREE.Vector3(x, 0, z),
  }))
  const camera = new THREE.PerspectiveCamera()
  camera.position.y = 1.64
  camera.rotation.order = 'YXZ'
  camera.lookAt(0, 1.32, -2)
  const effects = []
  const template = new THREE.Mesh(new THREE.BoxGeometry(.3,.2,.2))
  const pickups = createPickups(new THREE.Scene(), {world, pickups: [new THREE.Vector3(1, 1, -1)]}, {root: template})
  const patrol = createPatrol(world, actors, pickups, name => effects.push(name))
  function step(input = {}, frames = 1, dt = .05) {
    for (let i = 0; i < frames; i++) patrol.update(dt, camera, input)
  }
  return { ...patrol, step, actors, world, effects, camera, pickups }
}

test('nonlethal completion requires two orders and uninterrupted holds at close range', () => {
  const { step, actors, state, camera, effects } = fixture([[0,-2,true],[4,-2,true]])
  step({ command: true })
  step({ hold: true }, 8)
  assert.equal(state.progress, 0)
  step({}, 11)
  step({ hold: true }, 8)
  assert.ok(state.progress > .5)
  step()
  assert.equal(state.progress, 0)
  step({ hold: true }, 14)
  assert.equal(state.solved, 1)
  assert.equal(actors[0].state, 'secured')
  camera.lookAt(4,1.33,-2)
  step({ command: true })
  step({ hold: true }, 40)
  assert.equal(state.progress, 0)
  assert.equal(state.prompt, 'Move closer to restrain')
  camera.position.x = 4
  camera.lookAt(4,1.33,-2)
  step({ hold: true }, 14)
  assert.equal(state.shots, 0)
  assert.equal(state.result, 'Scene secure')
  assert.equal(state.arrests, 2)
  assert.deepEqual(effects, ['order','cuffs','order','cuffs','clear'])
})

test('a temporary barrier blocks player, commands and fire in both directions until it opens', () => {
  const { step, actors, state, world, camera } = fixture()
  const door = new THREE.Box3(new THREE.Vector3(-1,0,-1.04),new THREE.Vector3(1,2.6,-.96))
  world.blockers.push(door)
  const feet = new THREE.Vector3()
  world.move(feet, 0, -1.5, 1.8)
  assert.ok(feet.z > -.71)
  step({ command: true, fire: true })
  step({},100)
  assert.equal(state.hp, 100)
  assert.equal(actors[0].health, 2)
  assert.equal(actors[0].state, 'watch')
  assert.equal(state.focus, null)
  door.translate(new THREE.Vector3(2,0,0))
  step({fire: true})
  assert.equal(actors[0].health, 1)
  world.move(feet, 0, -3, 1.8, actors)
  assert.ok(feet.z < -1.35 && feet.z >= -1.55)
  camera.position.z = feet.z
  camera.lookAt(0,1.32,-2)
  step({fire: true},4)
  assert.equal(state.result, 'Scene secure')
  assert.equal(state.shots, 3)
})

test('the first body in the line of fire intercepts a shot even if the suspect is aligned', () => {
  const { step, actors, state, camera } = fixture([[0,-3,true],[0,-1.5,false]])
  camera.lookAt(0,.96,-1.5)
  step({command:true})
  assert.equal(actors[1].state,'watch')
  assert.equal(actors[0].state,'watch')
  step({fire:true})
  assert.equal(state.result, 'Civilian hit')
  assert.equal(actors[0].health, 2)
  step({fire:true},30)
  assert.equal(state.shots, 1)
  assert.equal(state.flash, 0)
})

test('a surrender stops incoming fire and prohibits shooting the suspect', () => {
  const { step, state } = fixture()
  step({command:true})
  step({}, 90)
  assert.equal(state.hp, 100)
  assert.equal(state.prompt,'Hold F to restrain')
  step({fire:true})
  assert.equal(state.result,'Unlawful force')
})

test('time to react, offscreen fire, damage, loss and a clean restart', () => {
  const { step, state, reset, actors, effects } = fixture([[0,3,true]])
  step({},60)
  assert.equal(state.hp,100)
  assert.equal(state.prompt,'')
  step({command:true},10)
  assert.equal(state.hp,80)
  assert.ok(state.hurtTime > 0)
  step({},120)
  assert.equal(state.result,'Officer down')
  assert.equal(effects.filter(e => e==='incoming').length,5)
  reset()
  assert.equal(state.hp,100)
  assert.equal(state.result,'')
  assert.equal(actors[0].timer,0)
})

test('sustained fire is frame-rate independent and reloads transfer only spent ammo', () => {
  for (const fps of [15,30,60,144]) {
    const { step, state, pickups } = fixture([])
    step({fire:true},fps,1/fps)
    assert.equal(state.rounds,22)
    step({reload:true,aim:true})
    step({fire:true},25)
    assert.equal(state.rounds,22)
    assert.equal(pickups.reserve,60)
    assert.equal(state.aiming,false)
    step({},12)
    assert.equal(state.rounds,30)
    assert.equal(pickups.reserve,52)
    step({fire:true},100)
    assert.equal(state.rounds,0)
    step({reload:true})
    step({},37)
    step({fire:true},100)
    step({reload:true})
    step({},37)
    assert.equal(state.rounds,22)
    assert.equal(pickups.reserve,0)
    step({reload:true})
    assert.equal(state.reload,0)
  }
})

test('ammo pickups are consumed once and restored for a new patrol', () => {
  const { step, camera, pickups, reset } = fixture([])
  camera.lookAt(1,1.1,-1)
  step({interact:true},2)
  assert.equal(pickups.reserve,90)
  reset()
  assert.equal(pickups.reserve,60)
  step({interact:true})
  assert.equal(pickups.reserve,90)
})

function encounter() {
  const call = fixture([[0,-3,true],[2,-3,false]])
  call.actors[0].roles = ['volatile']
  call.reset()
  call.camera.lookAt(0,1,-3)
  return call
}

test('a crouching suspect reacts to a shout or sprint without a warning prompt', () => {
  for (const cue of [{command:true},{speed:5.4}]) {
    const {actors,step,state} = encounter()
    step({speed:3},100)
    assert.equal(actors[0].goal,'crouch')
    assert.equal(actors[0].lower,1)
    step(cue)
    assert.equal(actors[0].target,actors[1])
    assert.ok(actors[0].lower<1)
    step({},12)
    assert.equal(state.prompt,'')
    assert.equal(state.result,'')
    assert.equal('warning' in state,false)
    step({},10)
    assert.equal(state.result,'Hostage lost')
    assert.equal(actors[1].state,'down')
  }
})

test('an interrupted draw or broken line of fire saves the hostage', () => {
  for (const action of ['interrupt','block','interpose']) {
    const {actors,step,state,world,camera} = encounter()
    step({command:true})
    step({},9)
    if (action==='interrupt') {
      camera.lookAt(0,1.24,-3)
      step({fire:true})
      assert.equal(actors[0].health,1)
    } else if (action==='block') {
      world.blockers.push(new THREE.Box3(new THREE.Vector3(.8,0,-4),new THREE.Vector3(1,2,-2)))
    } else camera.position.set(.7,1.51,-3)
    step({},24)
    assert.equal(actors[0].target,null)
    assert.equal(actors[1].state,'watch')
    assert.equal(state.result,'')
  }
})

test('a nervous suspect may reconsider, a defiant one keeps resisting', () => {
  for (const role of ['nervous','defiant']) {
    const {actors,step,reset} = fixture()
    actors[0].roles = [role]
    reset()
    step({command:true})
    assert.equal(actors[0].state,'watch')
    step({},26)
    step({command:true})
    step({},16)
    assert.equal(actors[0].state,role==='nervous'?'surrender':'watch')
  }
})

test('the same action key shouts, takes ammunition or issues an order, according to aim',()=>{
  const {step,effects,camera,pickups,actors}=fixture()
  camera.lookAt(1,1.1,-1)
  step({action:true})
  assert.equal(pickups.reserve,90)
  assert.deepEqual(effects,['ammo'])
  camera.lookAt(-4,1,0)
  step({action:true})
  assert.equal(actors[0].state,'watch')
  camera.lookAt(0,1.32,-2)
  step({action:true})
  step({},22)
  assert.deepEqual(effects,['ammo','order','order'])
  assert.equal(actors[0].state,'surrender')
  assert.ok(actors[0].lower>.9)
})

test('civilians must also be secured before the call is complete',()=>{
  const {step,actors,camera,state}=fixture([[0,-2,true],[1.8,-.1,false]])
  step({action:true})
  step({hold:true},32)
  assert.equal(state.arrests,1)
  assert.equal(state.result,'')
  camera.lookAt(1.8,1,-.1)
  step({hold:true},15)
  assert.equal(actors[1].state,'secured')
  assert.equal(state.safe,1)
  assert.equal(state.result,'Scene secure')
})

test('experienced and aggressive suspects fire promptly on sight and resist',()=>{
  for (const role of ['aggressive','felon']) {
    const {step,actors,state,reset}=fixture()
    actors[0].roles=[role]
    reset()
    step({},14)
    assert.equal(state.hp,80)
    step({action:true})
    assert.equal(actors[0].state,'watch')
  }
})

test('a deceptive surrender can be secured or lapse, while a trainee never fires',()=>{
  for (const hold of [false,true]) {
    const {step,actors,state,reset}=fixture()
    actors[0].roles=['deceptive']
    reset()
    step({action:true})
    step({},18)
    assert.equal(actors[0].state,'surrender')
    step({hold},65)
    assert.equal(actors[0].state,hold?'secured':'watch')
    actors[0].roles=['training']
    reset()
    step({},200)
    assert.equal(state.hp,100)
  }
})

test('an intact wall blocks the close-range vest event',()=>{
  const {step,actors,state,reset,world}=fixture([[0,-1.1,true]])
  actors[0].roles=['vest']
  reset()
  world.blockers.push(new THREE.Box3(new THREE.Vector3(-1,0,-.6),new THREE.Vector3(1,2,-.5)))
  step({},4)
  assert.equal(state.result,'')
  world.blockers.length=0
  step()
  assert.equal(state.result,'Vest detonated')
})
