import {test} from 'node:test'
import assert from 'node:assert/strict'
import {profiles,nextShot} from '../src/encounter.js'
import {loadouts} from '../src/equipment.js'

test('Every loadout fires bounded groups with pauses and a separate reload',()=>{
 assert.deepEqual(Object.keys(profiles).sort(),Object.keys(loadouts).sort())
 for(const gunId of Object.keys(loadouts)){
  const spec=profiles[gunId]
  const automatic=!['usp','usp_v2','m1897'].includes(gunId)
  const a={gunId,rounds:spec.capacity,burst:0,reloadTime:0}
  let size=0
  for(let i=0;i<spec.capacity;i++){
   assert.equal(nextShot(a),size++)
   if(a.burst){
    assert.ok(automatic)
    assert.ok(a.cool>=.1&&a.cool<=.14)
   }else if(i+1<spec.capacity){
    assert.ok(automatic?size>=2&&size<=5:size===1)
    assert.ok(a.cool>=.38&&a.cool<=1.22)
    size=0
   }
   assert.equal(a.reloadTime,i+1===spec.capacity?spec.reload:0)
  }
  assert.equal(a.rounds,spec.capacity)
  assert.equal(a.burst,0)
 }
})
