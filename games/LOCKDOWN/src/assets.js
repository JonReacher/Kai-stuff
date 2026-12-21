import * as T from 'three'
import {unzipSync,strFromU8,inflateSync} from 'fflate'
export const V=(...a)=>new T.Vector3(...a),Q=()=>new T.Quaternion()
export const library={},maps={},geo={},sounds={}
const packed=new Map(),resident=new Set()
export const outfitIndex=new Map()
export let outfits
let sunlight
function embedded(tag){
 const raw=tag.textContent
 tag.remove();tag.textContent=''
 if(Uint8Array.fromBase64)return Uint8Array.fromBase64(raw)
 const out=new Uint8Array(raw.length/4*3-(raw.endsWith('==')?2:raw.endsWith('=')?1:0))
 let j=0
 for(let p=0;p<raw.length;p+=65536){
  const chunk=atob(raw.slice(p,p+65536))
  for(let i=0;i<chunk.length;i++)out[j++]=chunk.charCodeAt(i)
 }
 return out
}
export async function loadPack({staged=false}={}){
 let bytes
 const tag=document.querySelector('#baked')
 if(tag)bytes=embedded(tag)
 else{
  const r=await fetch('./mall.bin')
  if(!r.ok)throw Error('Missing mall.bin')
  bytes=new Uint8Array(await r.arrayBuffer())
 }
 const files=unzipSync(bytes)
 bytes=null
 const bin=files['mesh.bin']
 Object.assign(library,JSON.parse(strFromU8(files['world.json'])))
 // Attributes are views into one aligned buffer. No per-vertex JS arrays.
 for(const [k,m] of Object.entries(library.meshes)){
  const g=new T.BufferGeometry()
  for(const [s,key,size] of [['position','p',3],['normal','n',3],['uv','u',2],['skinWeight','w',4],['skinIndex','s',4],['index','i',1]]){
   const [offset,n]=m[key]
   if(!n)continue
   const Type=key==='s'||key==='i'?Uint16Array:Float32Array
   const attr=new T.BufferAttribute(new Type(bin.buffer,bin.byteOffset+offset,n),size)
   if(key==='i')g.setIndex(attr)
   else g.setAttribute(s,attr)
  }
  g.computeBoundingBox();geo[k]=g
  library.meshes[k]={tex:m.tex,b:m.b}
 }
 sunlight=Array.from({length:12},(_,i)=>files['sun'+i+'.deflate'])
 for(const [k,v] of Object.entries(files)){
  const key=k.split('.')[0]
  if(k.endsWith('.ogg')){sounds[key]=v;continue}
  if(!/\.(jpg|png|webp)$/.test(k))continue
  if(/^[MF]\d+$/.test(key))outfitIndex.set(key,outfitIndex.size)
  packed.set(key,new Blob([v],{type:k.endsWith('jpg')?'image/jpeg':k.endsWith('webp')?'image/webp':'image/png'}))
  const t=new T.Texture()
  t.name=key;t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping
  t.anisotropy=4;maps[key]=t
 }
 outfits=new T.DataArrayTexture(null,512,512,outfitIndex.size)
 outfits.source.dataReady=false
 outfits.colorSpace=T.SRGBColorSpace;outfits.magFilter=T.LinearFilter;outfits.minFilter=T.LinearMipmapLinearFilter
 outfits.wrapS=outfits.wrapT=T.RepeatWrapping;outfits.anisotropy=4
 if(!staged)await swapTextures(null,'all')
}
export function restoreSun(texture,renderer){
 // Original 2048 x 3072 depth samples stored as differences between rows.
 // Upload in bands. Even during a restart the staging buffer is only 2 MiB.
 const band=new T.DataTexture(null,2048,256,T.RedFormat,T.FloatType)
 texture.source.dataReady=false;texture.needsUpdate=true
 renderer.initTexture(texture)
 sunBands((buffer,n)=>{
  band.image.data=new Float32Array(buffer.buffer)
  renderer.copyTextureToTexture(band,texture,null,V(0,n*256,0))
 })
}
export function sunBands(receive){
 const buffer=new Uint8Array(2048*256*4),words=new Uint32Array(buffer.buffer)
 for(let n=0;n<sunlight.length;n++){
  inflateSync(sunlight[n],{out:buffer})
  for(let i=2048;i<words.length;i++)words[i]+=words[i-2048]
  receive(buffer,n)
 }
}
function keep(key,zone,gun,ammo){
 if(zone==='all')return true
 if(zone==='menu')return false
 if(['hands','eq_glock-17','eq_ammo_9mm','Retail','Car01','Car02'].includes(key))return true
 if(zone==='lot')return key.startsWith('lot')||key==='Bush'
 if(key.startsWith('eq_'))return key==='eq_'+gun||key==='eq_ammo_'+ammo
 return !key.startsWith('lot')
}
let generation=0
export function clearTextures(){
 generation++
 outfits?.dispose()
 for(const key of resident)evict(key)
}
function evict(key){
 const t=maps[key]
 t.dispose();t.image?.close?.();t.image=null;resident.delete(key)
}
export async function swapTextures(renderer,zone,gun,ammo){
 if(renderer?.cpu){clearTextures();renderer.reset()}
 const token=++generation
 if(zone!=='mall')outfits.dispose()
 for(const key of resident)if(!keep(key,zone,gun,ammo))evict(key)
 const todo=[]
 for(const key of packed.keys())if(!resident.has(key)&&keep(key,zone,gun,ammo))todo.push(key)
 let pending=todo.filter(k=>outfitIndex.has(k)).length
 if(renderer&&!renderer.cpu&&pending){
  outfits.generateMipmaps=true;outfits.needsUpdate=true
  renderer.initTexture(outfits)
 }
 // At most two full-resolution source images in flight, even at the entrance.
 async function next(){
  while(todo.length&&generation===token){
   const key=todo.pop(),t=maps[key]
   const img=await createImageBitmap(packed.get(key),{imageOrientation:'flipY',premultiplyAlpha:'none'})
   if(generation!==token){img.close?.();return}
   t.image=img;t.needsUpdate=true
   resident.add(key)
   if(renderer){
    if(renderer.cpu)renderer.upload(t)
    else if(outfitIndex.has(key)){
     // Allocate each outfit its own 512-square layer. Only the final
     // upload generates the mip chain, once for the entire array.
     outfits.generateMipmaps=--pending===0
     renderer.copyTextureToTexture(t,outfits,null,V(0,0,outfitIndex.get(key)))
    }else renderer.initTexture(t)
    // The compressed Blob is retained for replay and WebGL restoration.
    t.image={width:img.width,height:img.height}
    img.close()
   }
  }
 }
 await Promise.all([next(),next()])
}
export function mat(tex,color=0xffffff){
 return new T.MeshLambertMaterial({map:maps[tex],color,side:T.DoubleSide,alphaTest:.35})
}
export function skin(id){
 const m=library.meshes[id], actor=new T.SkinnedMesh(geo[id],mat(id))
 const joints={},bones=[]
 for(let [name,parent,x,y,z] of m.b){
  const b=new T.Bone();b.name=name;b.rest=V(x,y,z)
  b.position.copy(b.rest)
  if(parent)b.position.sub(joints[parent].rest)
  ;(joints[parent]||actor).add(b)
  bones.push(b);joints[name]=b
 }
 actor.bind(new T.Skeleton(bones));actor.normalizeSkinWeights();actor.boundingSphere=new T.Sphere(V(0,.86,0),1.35);actor.frustumCulled=id!=="hands"
 return {actor,joints}
}
export function canvasMap(w,h,paint){
 const c=document.createElement('canvas');c.width=w;c.height=h
 paint(c.getContext('2d'),w,h)
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
 return tex
}
