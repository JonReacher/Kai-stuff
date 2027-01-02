import {test} from 'node:test'
import assert from 'node:assert/strict'
import {reloadSounds} from './release/incident/audio.mjs'
import {catalog,loadout} from './release/armory/catalog.mjs'
import {startPlayerReload,feedPlayerAmmo,readyToFire,advanceFire} from './release/armory/ammo.mjs'

const kit=(equipped,mods=[])=>loadout(catalog,{equipped,builds:{[equipped]:mods}})
function scene(mag,reserve){
  return {p:{mag,reserve,loading:0},sound:{weapon(){}}}
}
function finishOne(session,gun){
  assert.ok(session.p.loading>0)
  session.p.loading=0
  feedPlayerAmmo(session,gun)
}

test('Armory figures come from the firing, reload, aim and recoil settings on the selected build',()=>{
  const calibers={g17:'9×19 mm',g19:'9×19 mm',fn509:'9×19 mm',custom9:'9×19 mm',
    revolver:'.38 SPL',m1911:'.45 ACP',deagle:'.50 AE',mp7:'4.6×30 mm',ar15:'5.56×45 mm',ak74:'5.45×39 mm',benelli:'12 ga'}
  assert.equal(kit('custom9').gun.name,'Custom Glock')
  for(const gun of catalog.guns){
    const base=kit(gun.id),full=kit(gun.id,['mag','bridge','laser','flood','longcan'])
    assert.equal(gun.caliber,calibers[gun.id])
    assert.equal(base.delay,gun.delay??.16)
    assert.equal(full.delay,base.delay)
    const revolver=gun.id==='revolver'
    assert.equal(full.mag,base.mag+(revolver?0:5))
    if(revolver)assert.deepEqual(full.mods,['bridge','longcan'])
    assert.equal(full.reserve,base.reserve)
    assert.equal(base.recoil,.034*(gun.kick*1.35))
    assert.equal(full.recoil,.034*full.kick)
    assert.equal(full.recoil,base.recoil)
    assert.ok(Math.abs(full.aimRate/base.aimRate-.96*(revolver?1:.98))<1e-12)
    const session=scene(0,full.reserve)
    startPlayerReload(session,full)
    assert.equal(session.p.loading,full.reload)
    assert.equal(full.reload,gun.id==='benelli'?.68:1.85)
  }
})

test('During handoff a loaded gun can interrupt a reload without gaining rounds',()=>{
  const session=scene(10,25),gun=kit('g17',['mag'])
  session.post={}
  startPlayerReload(session,gun)
  assert.equal(session.p.loading,gun.reload)
  assert.equal(readyToFire(session.p,gun),true)
  assert.deepEqual(session.p,{mag:10,reserve:25,loading:0})
  startPlayerReload(session,gun)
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

test('Heavy handgun recoil is more than doubled and settles slower than the duty pistol',()=>{
  for(const [id,oldKick] of [['deagle',1.65],['revolver',1.24]]){
    const gun=kit(id)
    assert.ok(gun.recoil>2*.034*1.35*oldKick)
    assert.ok(gun.gun.recovery<13)
    assert.ok(gun.recoil*Math.exp(-gun.delay*gun.gun.recovery)>.01)
  }
})

test('Reload cues follow the magazine, cylinder and shell animations at different frame rates',()=>{
  for(const dt of [.1,.05,1/60,1/144]){
    function cues(id,empty=true,range=0){
      const total=kit(id).reload,events=[]
      const sound={weapon:key=>events.push(key)}
      for(let remaining=total;remaining>0;remaining-=dt)
        reloadSounds(sound,id,total,remaining,dt,empty,range)
      return events
    }
    assert.deepEqual(cues('g17'),['magOut','magIn','slide'])
    assert.deepEqual(cues('g19',false),['magOut','magIn'])
    assert.deepEqual(cues('ar15'),['rifleOut','rifleIn','bolt'])
    assert.deepEqual(cues('ak74',false),['rifleOut','rifleIn'])
    assert.deepEqual(cues('revolver'),['open','brass','close'])
    assert.deepEqual(cues('benelli'),['shell2'])
    assert.deepEqual(cues('benelli',false),['shell'])
    assert.deepEqual(cues('g17',true,20),[])
  }
})

test('All suppressors preserve handling, rate of fire and damage',()=>{
  for(const gun of catalog.guns)for(const barrel of ['shortcan','longcan','shroud']){
    const stock=kit(gun.id),can=kit(gun.id,[barrel])
    assert.ok(can.suppressed)
    assert.equal(can.gun.damage,stock.gun.damage)
    for(const key of ['kick','recoil','aimRate','ads','delay','reload'])assert.equal(can[key],stock[key])
  }
})

test('Holding fire gives the MP7 A1 15 rounds per second across frame rates',()=>{
  for(const fps of [10,24,30,60,144]){
    const mp7=kit('mp7'),p={mag:40,delay:0,aid:{}}
    const session={p,shoot(){
      if(!p.mag||!readyToFire(p))return
      p.mag--
      p.delay=mp7.delay
    }}
    session.shoot()
    for(let frame=1;frame<=2*fps;frame++)advanceFire(session,mp7,true,1/fps)
    assert.equal(p.mag,9) // Initial shot plus 30 intervals.
    advanceFire(session,mp7,false,.1)
    advanceFire(session,kit('g17'),true,.1)
    p.loading=1
    advanceFire(session,mp7,true,.1)
    p.loading=0
    p.aid.active='medkit'
    advanceFire(session,mp7,true,.1)
    assert.equal(p.mag,9)
    p.aid.active=''
    for(let frame=0;frame<fps;frame++)advanceFire(session,mp7,true,1/fps)
    assert.equal(p.mag,0)
  }
})
