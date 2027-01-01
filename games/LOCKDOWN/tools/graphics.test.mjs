import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {beamMaterials,lightBand,updateBeam} from './release/graphics/beam.mjs'
import {weaponBounds} from './release/graphics/bands.mjs'

test('CPU row culling encloses every projected corner during pointing, leaning and reloading',()=>{
  const mesh=new T.Mesh(new T.BoxGeometry(.05,.14,.37).translate(0,.08,-.15))
  const out=new Float32Array(11)
  const half=336,focal=half/Math.tan(20*Math.PI/180)
  for(let i=0;i<150;i++){
    mesh.rotation.set(i*.03,i*.06,-i*.04)
    mesh.position.set(.14,Math.sin(3*i)*.12-.13,-.56+Math.cos(i)*.14)
    mesh.updateMatrixWorld()
    out.fill(0)
    weaponBounds(out,0,mesh.geometry,mesh.matrixWorld,half,focal)
    assert.equal(out[8],-1)
    const p=mesh.geometry.attributes.position
    for(let j=0;j<p.count;j++){
      const {y,z}=new T.Vector3().fromBufferAttribute(p,j).applyMatrix4(mesh.matrixWorld)
      const row=half+focal*y/z
      assert.ok(row>out[9]+1&&row<out[10]-1)
    }
  }
  out.fill(0)
  weaponBounds(out,0,mesh.geometry,new T.Matrix4(),half,focal)
  assert.equal(out[8],0,'near-plane intersections must never be culled')
})

test('Fitted beams track free aim, zoom, sprint and reload with different cone widths',()=>{
  const s={p:{loading:0,run:0},freeAim:{x:.2,y:-.3},camera:new T.PerspectiveCamera(72,2)}
  const beam=new Float32Array(4)
  const canvas={width:1000,height:500}
  updateBeam(beam,{light:'compact'},s,canvas)
  assert.deepEqual([...beam.slice(0,2)],[550,175])
  const width=beam[2],power=beam[3]
  updateBeam(beam,{light:'flood'},s,canvas)
  assert.ok(beam[2]>width&&beam[3]>0&&beam[3]<power)
  s.camera.fov=42
  s.camera.updateProjectionMatrix()
  updateBeam(beam,{light:'compact'},s,canvas)
  assert.ok(beam[2]>width)
  for(const [kit,run,loading] of [[{},0,0],[{light:'flood'},1,0],[{light:'compact'},0,.2]]){
    Object.assign(s.p,{run,loading})
    updateBeam(beam,kit,s,canvas)
    assert.equal(beam[3],0)
  }
  Object.assign(s.p,{loading:0,aid:{active:'bandage'}})
  updateBeam(beam,{light:'compact'},s,canvas)
  assert.equal(beam[3],0)
})

test('Software cone attenuates by depth, skips sky and is identical with multiple bands',()=>{
  const w=60,h=40,ptr=1845300
  const buffer=new ArrayBuffer(ptr+w*h*4)
  const api={memory:{buffer},pixels:()=>0}
  new Uint32Array(buffer,1845288,1)[0]=ptr
  const depth=new Float32Array(buffer,ptr,w*h)
  depth.fill(.5)
  const pixels=new Uint8ClampedArray(buffer,0,w*h*4)
  const beam=[30,25,12,1.2]
  const mid=w*15+30
  depth[mid-1]=.01
  depth[mid+1]=0
  pixels.fill(115)
  lightBand(api,beam,w,h,0,h)
  assert.ok(pixels[mid*4]>pixels[4*(mid-1)])
  assert.equal(pixels[4*(mid+1)],115)
  assert.equal(pixels[mid*4+3],115)
  assert.equal(pixels[4*(mid+15)],115)
  const full=pixels.slice()
  pixels.fill(115)
  for(const [a,b] of [[0,11],[11,16],[16,33],[33,h]])lightBand(api,beam,w,h,a,b)
  assert.deepEqual(full,pixels)
})

test('Light variants chain existing shaders and restore the base shader on unequip',()=>{
  const scene=new T.Scene()
  const mat=new T.MeshLambertMaterial()
  const before=shader=>{shader.uniforms.base={value:1}}
  mat.onBeforeCompile=before
  const key=mat.customProgramCacheKey()
  const glass=new T.MeshPhongMaterial({transparent:true})
  scene.add(new T.Mesh(undefined,mat),new T.Mesh(undefined,mat),new T.Mesh(undefined,glass))
  const uniform={value:new Float32Array(4)}
  beamMaterials(scene,true,uniform)
  const shader={fragmentShader:'#include <tonemapping_fragment>',uniforms:{}}
  mat.onBeforeCompile(shader)
  assert.equal(shader.uniforms.base.value,1)
  assert.equal(shader.uniforms.weaponBeam,uniform)
  assert.equal(shader.fragmentShader.split('uniform vec4 weaponBeam;').length,2)
  assert.equal(mat.customProgramCacheKey(),key+'-beam')
  assert.equal(glass.version,0)
  beamMaterials(scene,false,uniform)
  assert.equal(mat.onBeforeCompile,before)
  assert.equal(mat.customProgramCacheKey(),key)
})
