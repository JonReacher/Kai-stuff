import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {test} from 'node:test'
import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {unzipSync} from 'fflate'
import {playerModel,prepareGear,disposePlayerModel,mergeWeaponBatches,kickback} from './release/armory/view.mjs'
import {catalog,loadout} from './release/armory/catalog.mjs'
import {withFastIndices} from './release/armory/detail.mjs'

// Exercise the actual packed vertices and UVs without decoding GPU textures.
const packed=new Map()
globalThis.fetch=async url=>{
  if(!packed.has(url.href))packed.set(url.href,withFastIndices(readFileSync(url)))
  return new Response(packed.get(url.href))
}
globalThis.createImageBitmap=async blob=>({size:blob.size,close(){this.closed=true}})
const files=unzipSync(readFileSync(new URL('./release/armory/gear.bin',import.meta.url)))
const attachments=catalog.attachments.map(m=>m.id)

test('Rearward stroke follows weapon and barrel recoil, braces in ADS and settles without drift',()=>{
  for(const gun of catalog.guns){
    const stock=loadout(catalog,{},gun.id,[]),comp=loadout(catalog,{},gun.id,['comp'])
    const peak=kickback(stock,0,0)
    assert.ok(peak>.06&&peak<.16)
    assert.ok(kickback(stock,0,1)<peak)
    assert.ok(Math.abs(kickback(comp,0,0)-peak*.8)<1e-8)
    assert.ok(kickback(stock,1/30,0)>peak*.7)
    assert.ok(kickback(stock,stock.delay,0)<peak*.2)
    assert.equal(kickback(stock,.38,0),0)
  }
  const kick=id=>kickback(loadout(catalog,{},id,[]),0,0)
  assert.ok(kick('deagle')>kick('g17')&&kick('benelli')>kick('ar15'))
})

function configurations(gun){
  if(process.env.ALL_LOADOUTS==='1'){
    const slots=new Set(catalog.attachments.map(part=>part.slot))
    let builds=[[]]
    for(const slot of slots){
      const parts=catalog.attachments.filter(part=>part.slot===slot&&(!gun.compatible||gun.compatible.includes(part.id)))
      builds=builds.flatMap(build=>[build,...parts.map(part=>[...build,part.id])])
    }
    return builds
  }
  // Cover each attachment and each sight with four other slots occupied.
  const all=[[],['mag','laser','compact','comp'],['mag','laser','flood','longcan'],
    ['mag','optic','laser','flood','shroud'],['mag','reflex','laser','compact','shortcan'],
    ['mag','micro','laser','flood','comp'],['shroud','compact','bridge','mag','laser']]
  if(gun.id==='custom9'){
    for(const sight of ['','micro','bridge'])for(const can of ['','shortcan','longcan','shroud']){
      for(const lamp of ['','compact','flood'])all.push([sight,can,lamp].filter(Boolean))
    }
  }
  return gun.compatible?all.map(mods=>mods.filter(id=>gun.compatible.includes(id))):all
}

for(const gun of catalog.guns)test(gun.name+' stock and fitted models, ADS and CPU mesh limits',async()=>{
  let original
  for(const fast of [false,true])for(const mods of configurations(gun)){
    const kit=loadout(catalog,{},gun.id,mods)
    const gear=await prepareGear(kit,T,fast,()=>files)
    const weapon=playerModel(kit,T,null,mergeGeometries,gear)
    const {aim,long,front,optic}=weapon.userData
    for(const name of attachments){
      const item=weapon.getObjectByName(name)
      assert.equal(!!item,mods.includes(name),name)
      if(item)assert.ok(!new T.Box3().setFromObject(item).isEmpty(),name)
    }
    const textures=new Set()
    let triangles=0
    weapon.traverse(part=>{
      if(!part.isMesh)return
      const g=part.geometry
      assert.ok(g.attributes.position.count<=8192)
      assert.equal(g.attributes.position.count,g.attributes.normal.count)
      assert.ok(g.attributes.position.array.every(Number.isFinite))
      assert.ok(g.index.array instanceof Uint16Array)
      assert.ok(g.index.array.every(i=>i<g.attributes.position.count))
      triangles+=g.index.count/3
      if(fast)assert.ok(!part.material.normalMap)
      if(part.material.map)textures.add(part.material.map)
      if(part.material.normalMap)textures.add(part.material.normalMap)
    })
    if(!mods.length){
      if(!fast)original=triangles
      else if(gun.id!=='revolver')assert.ok(triangles<original*.6)
    }
    if(!fast){
      mergeWeaponBatches(weapon,mergeGeometries)
      let actual=0
      weapon.traverse(m=>{if(m.isMesh)actual+=m.geometry.index.count/3})
      assert.equal(actual,triangles)
    }
    if(gun.id==='m1911'&&!mods.length){
      // Each moving part must have its own geometry after packing and LOD.
      for(const part of ['Slide','Magazine','Trigger']){
        const bounds=new T.Box3().setFromObject(weapon.getObjectByName(part))
        assert.ok(!bounds.isEmpty(),part)
        if(part==='Slide')assert.ok(Math.abs(bounds.max.y-aim)<.0001)
        if(part==='Magazine')assert.ok(Math.abs(bounds.min.y-weapon.userData.base[0])<.001)
      }
    }
    if(gun.id==='custom9'){
      if(kit.light){
        // The two different clamps must meet the active rail in each build.
        const mounted=weapon.getObjectByName(kit.light)
        const contact=mounted.position.y+(kit.light==='compact'?.0177:.0061)
        const rail=mods.includes('shroud')?-.0155:mods.includes('bridge')?.0065:.0184
        assert.ok(Math.abs(contact-rail)<.001)
      }
      assert.equal(!!kit.suppressed,front<-.24)
      assert.ok(weapon.getObjectByName('Magazine').children.length)
      assert.ok(weapon.getObjectByName('Trigger').children.length)
    }
    // A lamp or tube extension can extend past the muzzle.
    const barrel=mods.find(id=>catalog.attachments.find(m=>m.id===id).slot==='barrel')
    const muzzle=weapon.getObjectByName(barrel||'Frame')
    assert.ok(Math.abs(new T.Box3().setFromObject(muzzle).min.z-front)<.0011,mods.join(','))
    if(mods.includes('mag'))assert.equal(weapon.getObjectByName('mag').parent.name,
      gun.shellTime?'PlayerGun':'Magazine')
    const eye=long?.429:.363
    weapon.position.set(0,-aim,-eye)
    weapon.updateMatrixWorld(true)
    const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,0,-1))
    const cast=(x,y)=>{
      ray.ray.origin.set(x,y,0)
      return ray.intersectObject(weapon).filter(hit=>!hit.object.material.transparent)
    }
    // At full aim, the center ray must clear the notch or aperture. The
    // front blade just grazes the centerline from below on stock models.
    assert.equal(cast(0,.0001).length,0)
    if(optic){
      const item=weapon.getObjectByName(mods.find(id=>catalog.attachments.find(m=>m.id===id)?.slot==='sight'))
      assert.equal(item.parent.name,long||['custom9','revolver'].includes(gun.id)||['micro','bridge'].includes(item.name)?'PlayerGun':'Slide')
      assert.equal(cast(0,0).length,0)
      assert.ok(ray.intersectObject(item).some(hit=>hit.object.name==='Lens'))
    }else{
      assert.ok(cast(0,long?-.001:-.0001)[0].distance>eye+.08)
      for(const side of [-1,1]){
        assert.ok([.004,.006,.008,.010].some(x=>cast(side*x,long?-.001:-.0002)[0]?.distance<eye+.22))
      }
    }
    disposePlayerModel(weapon)
    for(const tex of textures)assert.ok(tex.image.closed)
  }
})
