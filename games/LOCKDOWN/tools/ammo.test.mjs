import {test} from 'node:test'
import assert from 'node:assert/strict'
import {catalog,loadout} from './release/armory/catalog.mjs'
import {startPlayerReload,feedPlayerAmmo,readyToFire} from './release/armory/ammo.mjs'

const kit=(equipped,mods=[])=>loadout(catalog,{equipped,builds:{[equipped]:mods}})
function scene(mag,reserve){
  return {p:{mag,reserve,loading:0},sound:{click(){}}}
}
function finishOne(session,gun){
  assert.ok(session.p.loading>0)
  session.p.loading=0
  feedPlayerAmmo(session,gun)
}

test('A magazine reload transfers only missing rounds and cannot be interrupted',()=>{
  const session=scene(10,25),gun=kit('g17',['mag'])
  startPlayerReload(session,gun)
  assert.equal(readyToFire(session.p,gun),false)
  finishOne(session,gun)
  assert.deepEqual(session.p,{mag:22,reserve:13,loading:0})
  assert.equal(readyToFire(session.p,gun),true)
  startPlayerReload(session,gun)
  assert.equal(session.p.loading,0)
})

test('Tube reload transfers one shell at a time and fire cancels it once loaded',()=>{
  const session=scene(0,4),gun=kit('benelli')
  startPlayerReload(session,gun)
  assert.equal(readyToFire(session.p,gun),false)
  finishOne(session,gun)
  assert.deepEqual(session.p,{mag:1,reserve:3,loading:gun.gun.shellTime})
  assert.equal(readyToFire(session.p,gun),true)
  assert.deepEqual(session.p,{mag:1,reserve:3,loading:0})
  startPlayerReload(session,gun)
  for(let i=0;i<3;i++)finishOne(session,gun)
  assert.deepEqual(session.p,{mag:4,reserve:0,loading:0})
  session.p.mag=6
  session.p.reserve=8
  startPlayerReload(session,gun)
  finishOne(session,gun)
  assert.deepEqual(session.p,{mag:7,reserve:7,loading:0})
})
