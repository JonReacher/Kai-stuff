import * as T from 'three'
import {geo,maps,V,library} from './assets.js'
// Transform the uploaded meshes into a common frame. Each origin is the hand anchor.
export const loadouts={
 akm:    ['AKM',.91,.67,.12,'762'],
 m1897:  ['M1897',1.01,1.10,.12,'12gauge'],
 m4a1:   ['M4A1',.83,.73,.05,'556'],
 mac10:  ['MAC-10',.31,.22,.55,'9mm'],
 aug:    ['AUG',.80,.53,.09,'556'],
 scar:   ['SCAR',.86,.88,.045,'556'],
 usp:    ['USP',.215,1.07,.36,'9mm'],
 usp_v2: ['USP V2',.218,1.47,.44,'9mm'],
 xm8:    ['XM8',.86,.55,.02,'556']
}
export function model(id){
 const group=new T.Group(),key='eq_'+id
 const paint=new T.MeshPhongMaterial({map:maps[key],shininess:14,specular:0x1d1d1e,side:T.DoubleSide})
 for(let name in library.meshes){
  if(library.meshes[name].tex?.split('.')[0]!==key)continue
  const child=new T.Mesh(geo[name],paint)
  child.name=name.slice(key.length+1)
  group.add(child)
 }
 return group
}
export function heldGun(id){
 const [label,length,x,y,ammo]=loadouts[id]
 const holder=new T.Group(),mesh=model(id)
 const bounds=new T.Box3().setFromObject(mesh),scale=length/bounds.getSize(V()).z
 mesh.rotation.y=id==='aug'?0:Math.PI
 mesh.scale.setScalar(scale)
 mesh.position.set(0,-y*scale,(id==='aug'?-1:1)*x*scale)
 holder.add(mesh)
 holder.name=label
 holder.userData={ammo,short:length<.4,tip:new T.Box3().setFromObject(mesh).max.z}
 return holder
}
export function casing(ammo){
 let name='eq_ammo_'+ammo,body=new T.Mesh(geo[name],new T.MeshLambertMaterial({map:maps[name]}))
 body.scale.setScalar(({556:.045,'12gauge':.067,'9mm':.021,762:.04})[ammo]/geo[name].boundingBox.max.y)
 return body
}
