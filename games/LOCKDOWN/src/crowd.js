import * as T from 'three'
import {outfits,outfitIndex} from './assets.js'

// Share a single GPU skeleton palette. The original meshes and bones remain
// authoritative for animation, aiming, ragdolls, and precise triangle hits.
export function crowd(actors,scene,camera){
 let vertices=0,indices=0
 const bones=[],inverse=[],parts=[]
 for(const a of actors){
  const {geometry:g,skeleton:s}=a.model
  parts.push({a,g,vertex:vertices,bone:bones.length,start:indices,shown:false})
  vertices+=g.attributes.position.count;indices+=g.index.count
  bones.push(...s.bones);inverse.push(...s.boneInverses)
 }
 const geometry=new T.BufferGeometry(),identity=new T.Matrix4()
 for(const [name,n] of [['position',3],['normal',3],['uv',2],['skinWeight',4],['skinIndex',4],['outfit',1]]){
  const Type=name==='skinIndex'?Uint16Array:name==='outfit'?Uint8Array:Float32Array
  const attr=new Type(vertices*n)
  for(const {a,g,vertex,bone} of parts){
   if(name==='outfit'){attr.fill(outfitIndex.get(a.id),vertex,vertex+g.attributes.position.count);continue}
   const src=g.attributes[name].array
   if(name==='skinIndex')for(let i=0;i<src.length;i++)attr[vertex*n+i]=src[i]+bone
   else attr.set(src,vertex*n)
  }
  geometry.setAttribute(name,new T.BufferAttribute(attr,n))
 }
 const Index=vertices>65534?Uint32Array:Uint16Array
 const full=new Index(indices)
 for(const {g,start,vertex,a} of parts){
  for(let i=0;i<g.index.count;i++)full[start+i]=g.index.array[i]+vertex
  a.model.visible=false
 }
 const index=new T.BufferAttribute(new Index(indices),1).setUsage(T.DynamicDrawUsage)
 geometry.setIndex(index)
 const material=new T.MeshLambertMaterial({side:T.DoubleSide,alphaTest:.35})
 material.onBeforeCompile=shader=>{
  shader.uniforms.textiles={value:outfits}
  shader.vertexShader='attribute float outfit; varying vec3 clothUV;\n'+shader.vertexShader.replace('#include <uv_vertex>','clothUV=vec3(uv,outfit);')
  shader.fragmentShader='uniform highp sampler2DArray textiles; varying vec3 clothUV;\n'+shader.fragmentShader.replace('#include <map_fragment>','diffuseColor*=texture(textiles,clothUV);')
 }
 const batch=new T.SkinnedMesh(geometry,material)
 batch.bind(new T.Skeleton(bones,inverse),identity)
 batch.frustumCulled=false;scene.add(batch)
 const frustum=new T.Frustum(),matrix=new T.Matrix4(),sphere=new T.Sphere()
 function update(reflect){
  frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  let changed=false,count=0
  for(const item of parts){
   const a=item.a
   sphere.copy(a.model.boundingSphere).applyMatrix4(a.model.matrixWorld)
   let shown=a.root.visible&&frustum.intersectsSphere(sphere)
   if(!shown&&reflect&&a.root.visible){
    sphere.center.y*=-1;shown=frustum.intersectsSphere(sphere)
   }
   if(shown!==item.shown){item.shown=shown;changed=true}
   if(!shown)continue
   const n=item.g.index.count
   if(changed)index.array.set(full.subarray(item.start,item.start+n),count)
   count+=n
  }
  if(changed){index.needsUpdate=true;geometry.setDrawRange(0,count)}
  batch.visible=count>0
 }
 function dispose(){
  batch.removeFromParent();batch.skeleton.dispose();material.dispose();geometry.dispose()
 }
 return {update,dispose}
}
