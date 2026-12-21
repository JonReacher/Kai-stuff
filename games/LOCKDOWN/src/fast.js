import * as T from 'three'
import binary from './fast.wasm?url&inline'
import {maps,sunBands} from './assets.js'

const DOUBLE=1,BLEND=2,ADD=4,UNLIT=8,BUILDING=16,TILES=32,SKY=64,CUTOUT=128,REPEAT=256
const m=new T.Matrix4(),vp=new T.Matrix4(),rgb=new T.Color(),frustum=new T.Frustum(),sphere=new T.Sphere()
const lastVP=new T.Matrix4(),lastFrame=new T.Matrix4()

// One arena per location. Mesh data and source-resolution textures are copied
// only on entry. Only matrices and dynamic object transforms change per frame.
export async function fastRenderer(){
 const bytes=binary.startsWith("data:")?Uint8Array.from(atob(binary.split(',')[1]),x=>x.charCodeAt(0)):await (await fetch(binary)).arrayBuffer()
 const {instance}=await WebAssembly.instantiate(bytes)
 const api=instance.exports,mem=api.memory
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{alpha:false,desynchronized:true})
 const tmp=document.createElement('canvas'),read=tmp.getContext('2d',{willReadFrequently:true})
 let moving=false,next,tex,meshes,world,projection,worldMatrix,bones,sunMatrix,output,buffer,frame=0,mirrorTime=-1e6,doors=[]
 function alloc(n){
  const offset=next;next=(next+n+15)&~15
  if(next>mem.buffer.byteLength)mem.grow(Math.ceil((next-mem.buffer.byteLength)/65536)+16)
  return offset
 }
 function floats(offset,values){new Float32Array(mem.buffer,offset,values.length).set(values);return offset}
 function data(values,Type=Float32Array){
  if(!values)return 0
  const at=alloc(values.length*Type.BYTES_PER_ELEMENT)
  new Type(mem.buffer,at,values.length).set(values);return at
 }
 function reset(){
  next=api.__heap_base.value;projection=alloc(64);worldMatrix=alloc(64);bones=alloc(16384);sunMatrix=alloc(64)
  tex=new Map();meshes=new Map();doors=[];world=null;frame=0;mirrorTime=-1e6
 }
 reset()
 function bitmap(w,h){
  let size=0,levels=0
  do{
   size+=(w>>levels)*(h>>levels)
   if(levels>=6||Math.min(w,h)>>levels<8)break
   levels++
  }while(true)
  const ptr=alloc(4*size),descriptor=data([ptr,w,h,levels],Uint32Array)
  return {ptr,descriptor}
 }
 function upload(t){
  if(!t)return 0
  if(tex.has(t))return tex.get(t)
  const image=t.image,w=image.width,h=image.height
  const {ptr,descriptor}=bitmap(w,h)
  const dst=new Uint32Array(mem.buffer,ptr,w*h)
  if(t.isDataTexture){
   const a=image.data
   for(let y=0;y<h;y++)for(let x=0;x<w;x++)dst[y*w+x]=0xffffff|(a[(h-1-y)*w+x]<<24)
  }else{
   tmp.width=w;tmp.height=h
   if(t.isCanvasTexture)read.setTransform(1,0,0,-1,0,h)
   read.drawImage(image,0,0)
   new Uint8Array(mem.buffer,ptr,w*h*4).set(read.getImageData(0,0,w,h).data)
  }
  api.mip(descriptor);tex.set(t,descriptor);return descriptor
 }
 function geometry(g){
  if(meshes.has(g))return meshes.get(g)
  const a=g.attributes,n=a.position.count
  if(n>8192)throw Error('Mesh is too large for fast rendering')
  const index=g.index?.array||Uint16Array.from({length:n},(_,i)=>i)
  const descriptor=data([data(a.position.array),data(a.normal?.array),data(a.uv?.array),data(a.color?.array),data(a.skinIndex?.array,Uint16Array),data(a.skinWeight?.array),data(index,Uint16Array),n,index.length],Uint32Array)
  meshes.set(g,descriptor);return descriptor
 }
 function flags(mat){
  return (mat.side!==T.FrontSide?DOUBLE:0)|(mat.transparent?BLEND:0)|(mat.blending===T.AdditiveBlending?ADD:0)|
   (mat.isMeshBasicMaterial?UNLIT:0)|(mat.alphaTest?CUTOUT:0)|(mat.map?.wrapS===T.RepeatWrapping?REPEAT:0)
 }
 function setup(s){
  world=s.activeScene
  const lot=!!s.lot
  world.updateMatrixWorld(true)
  let tiles=0,sun=0
  if(!lot){
   const floor=world.children.find(o=>o.isReflector)
   floats(sunMatrix,floor.material.uniforms.sunMatrix.value.elements)
   sun=alloc(2048*3072*4)
   sunBands((bytes,n)=>new Uint8Array(mem.buffer,sun+n*bytes.length,bytes.length).set(bytes))
   api.reset(1,sun,sunMatrix)
   tiles=bitmap(1152,2880).descriptor
   api.tiles(tiles,upload(maps.Marble));api.mip(tiles)
  }else api.reset(0,0,0)
  for(const o of world.children){
   if(lot&&o.isGroup){doors.push(o);continue}
   if(!o.isMesh||o===s.impacts||o===s.shadowBatch||o.isSkinnedMesh)continue
   const mat=o.material,g=o.geometry,geo=geometry(g)
   const sky=lot&&mat.isShaderMaterial
   let texture=o.isReflector?tiles:sky?clouds():upload(mat.map)
   let mode=o.isReflector?TILES|UNLIT:sky?SKY|DOUBLE|UNLIT:flags(mat)
   if(!lot&&Object.hasOwn(mat,'onBeforeCompile')&&mat.isMeshLambertMaterial)mode|=BUILDING
   const count=o.isInstancedMesh?o.instanceMatrix.count:1
   for(let i=0;i<count;i++){
    if(o.isInstancedMesh){o.getMatrixAt(i,m);o.getColorAt(i,rgb);rgb.multiply(mat.color)}
    else{m.copy(o.matrixWorld);if(mat.color)rgb.copy(mat.color);else rgb.set(0xffffff)}
    api.add(geo,alloc(g.attributes.position.count*24),texture,floats(worldMatrix,m.elements),mode,mat.opacity,rgb.r,rgb.g,rgb.b,mat.map?.repeat.x||1,mat.map?.repeat.y||1)
   }
  }
  api.cache(sun||alloc(2304000*8))
  tmp.width=tmp.height=1
 }
 function clouds(){
  const w=1024,h=512,{ptr,descriptor}=bitmap(w,h)
  const dst=new Uint32Array(mem.buffer,ptr,w*h)
  const hash=(x,y)=>{const n=Math.sin((x&255)*75.31+y*187.19)*41784;return n-Math.floor(n)}
  const lerp=(a,b,k)=>a+(b-a)*k
  function noise(x,y){
   const i=Math.floor(x),j=Math.floor(y),dx=x-i,dy=y-j
   return lerp(lerp(hash(i,j),hash(i+1,j),dx),lerp(hash(i,j+1),hash(i+1,j+1),dx),dy)
  }
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const d=Math.max(0,j/h-.5),t=Math.min(1,d*4.8),x=i*16/w,y=105*d
   const n=noise(x,y)*.58+noise(x*2,y*2)*.29+noise(x*4,y*4)*.13
   const k=Math.max(0,Math.min(1,(n-.36)*2.6))*.65
   const r=lerp(255-167*t,255,k),g=lerp(193-65*t,209,k),b=lerp(144+36*t,183,k)
   dst[j*w+i]=0xff000000|r|(g<<8)|(b<<16)
  }
  api.mip(descriptor);return descriptor
 }
 function mesh(o,transform=o.matrixWorld){
  const a=o.material,c=a.color,geo=geometry(o.geometry),t=upload(a.map)
  if(o.isSkinnedMesh){o.skeleton.update();floats(bones,o.skeleton.boneMatrices)}
  api.model(geo,t,floats(worldMatrix,transform.elements),o.isSkinnedMesh?bones:0,flags(a),a.opacity,c.r,c.g,c.b)
 }
 function group(o){
  if(!o.visible)return
  if(o.isMesh)mesh(o)
  else for(const child of o.children)group(child)
 }
 function instances(o){
  for(let i=0;i<o.count;i++){o.getMatrixAt(i,m);mesh(o,m)}
 }
 function people(s,reflection){
  for(const a of s.actors){
   if(!a.root.visible)continue
   sphere.copy(a.model.boundingSphere).applyMatrix4(a.model.matrixWorld)
   if(reflection)sphere.center.y*=-1
   if(!frustum.intersectsSphere(sphere))continue
   const {x,y,z}=sphere.center
   if(api.visible(x,y,z,sphere.radius))mesh(a.model)
   if(a.gun){group(a.gun);group(a.flash)}
  }
 }
 function render(s,camera,gun){
  if(world!==s.activeScene)setup(s)
  const w=canvas.width,h=canvas.height
  vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  moving=!lastFrame.equals(vp);lastFrame.copy(vp)
  frustum.setFromProjectionMatrix(vp)
  const reflect=!s.lot&&s.settings.reflections
  const now=performance.now()
  if(reflect&&(now-mirrorTime>=(lastVP.equals(vp)?180:88)||frame===0)){
   const rw=Math.min(w,320),rh=Math.min(364,Math.round(rw*h/w))
   api.begin(rw,rh,floats(projection,vp.elements),1,0)
   people(s,true);api.finish();mirrorTime=now;lastVP.copy(vp)
  }
  api.begin(w,h,floats(projection,vp.elements),0,+!!reflect)
  if(s.lot){
   for(const door of doors){door.updateMatrixWorld(true);group(door)}
  }else{
   people(s,false)
   for(const o of s.effects)group(o)
   if(s.impacts.count)instances(s.impacts)
  }
  api.finish()
  if(!s.lot)instances(s.shadowBatch)
  gun.scene.updateMatrixWorld(true)
  api.weapon(floats(projection,gun.camera.projectionMatrix.elements))
  group(gun.scene)
  if(!output||buffer!==mem.buffer||output.width!==w||output.height!==h){
   buffer=mem.buffer
   output=new ImageData(new Uint8ClampedArray(buffer,api.pixels(),w*h*4),w,h)
  }
  ctx.putImageData(output,0,0);frame++
 }
 return {cpu:true,get moving(){return moving},domElement:canvas,reset,upload,render,setDrawingBufferSize(w,h,ratio){
  const scale=Math.min(ratio,Math.sqrt(2304000/(w*h)))
  canvas.width=Math.max(1,Math.floor(w*scale));canvas.height=Math.max(1,Math.floor(h*scale))
 }}
}
