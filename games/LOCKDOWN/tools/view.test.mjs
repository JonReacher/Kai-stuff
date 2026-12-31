import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {test} from 'node:test'
import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {unzipSync} from 'fflate'
import {playerModel,prepareGear,disposePlayerModel} from './release/armory/view.mjs'
import {catalog} from './release/armory/catalog.mjs'

// Exercise the actual packed vertices and UVs without decoding GPU textures.
globalThis.fetch=async url=>new Response(readFileSync(url))
globalThis.createImageBitmap=async blob=>({size:blob.size,close(){this.closed=true}})
const files=unzipSync(readFileSync(new URL('./release/armory/gear.bin',import.meta.url)))
const attachments=catalog.attachments.map(m=>m.id)

for(const gun of catalog.guns)test(gun.name+' stock and fitted models, ADS and CPU mesh limits',async()=>{
  const allowed=gun.compatible||attachments
  const extras=allowed.filter(id=>id==='comp'||id==='mag')
  const sets=[[],...allowed.filter(id=>id==='optic'||id==='reflex').map(id=>[...extras,id])]
  for(const mods of sets){
    const kit={gun,mods}
    const gear=await prepareGear(kit,T,false,()=>files)
    const weapon=playerModel(kit,T,null,mergeGeometries,gear)
    const {aim,long,front,optic}=weapon.userData
    for(const name of attachments)assert.equal(!!weapon.getObjectByName(name),mods.includes(name))
    const textures=new Set()
    weapon.traverse(part=>{
      if(!part.isMesh)return
      const g=part.geometry
      assert.ok(g.attributes.position.count<=8192)
      assert.equal(g.attributes.position.count,g.attributes.normal.count)
      assert.ok(g.attributes.position.array.every(Number.isFinite))
      assert.ok(g.index.array instanceof Uint16Array)
      if(part.material.map)textures.add(part.material.map)
      if(part.material.normalMap)textures.add(part.material.normalMap)
    })
    assert.ok(Math.abs(new T.Box3().setFromObject(weapon).min.z-front)<.001)
    if(mods.includes('mag'))assert.equal(weapon.getObjectByName('mag').parent.name,'Magazine')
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
      const item=weapon.getObjectByName(mods.at(-1))
      assert.equal(item.parent.name,long?'PlayerGun':'Slide')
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
