import {edit} from '../laptop/edit.mjs'

// The offline game replaces this fetch with a single, selected archive.
async function modelFiles(id) {
  const {unzipSync}=await import('fflate')
  const response=await fetch(new URL('models/'+id+'.bin',import.meta.url))
  if(!response.ok)throw Error('Missing player model '+id)
  return unzipSync(new Uint8Array(await response.arrayBuffer()))
}

export async function suppliedGun(kit,T,cpu=false,fast=cpu) {
  const files=await modelFiles(kit.gun.id)
  const {meta,materials,batches}=JSON.parse(new TextDecoder().decode(files.manifest))
  const root=new T.Group()
  root.name='PlayerGun'
  root.userData=meta
  const groups={}
  const fitted=kit.mods.filter(id=>meta.fittings?.[id])
  for(const name of ['Slide','Frame','Magazine','Trigger',...fitted]){
    const group=groups[name]=new T.Group()
    group.name=name
    root.add(group)
    const part=meta.fittings?.[name]
    if(part?.aim){
      meta.aim=part.aim
      meta.optic=true
    }
    if(part?.front)meta.front=part.front
    if(name==='flood'||name==='compact'){
      // The two lamps were exported on different display builds. Align
      // their clamps to the bare frame, the bridge or the shroud's rail.
      const rail=fitted.includes('shroud')?-.0337:fitted.includes('bridge')?-.0116:0
      group.position.y=rail+(name==='flood'?.0116:0)
    }
  }
  const maps=new Map()
  async function texture(name,normal=false) {
    if(!name)return null
    if(maps.has(name))return maps.get(name)
    // Software uploads a full mip chain to every worker. At Auto sizes the
    // top mip of a 2K weapon texture is rarely reached.
    const blob=new Blob([files[name]],{type:'image/webp'})
    let bmp=await createImageBitmap(blob)
    if(cpu&&Math.max(bmp.width,bmp.height)>1024){
      const original=bmp
      bmp=await createImageBitmap(original,{resizeWidth:original.width/2,resizeHeight:original.height/2,resizeQuality:'high'})
      original.close()
    }
    const map=new T.Texture(bmp)
    if(!normal)map.colorSpace=T.SRGBColorSpace
    map.anisotropy=4
    map.wrapS=map.wrapT=T.RepeatWrapping
    map.flipY=false
    map.needsUpdate=true
    maps.set(name,map)
    return map
  }
  // Each custom accessory lives in the same archive. Skip unused meshes
  // and avoid decoding their images or allocating GPU / worker resources.
  const paints=[]
  async function paint(index){
    if(paints[index])return paints[index]
    const {rgb,tex,normal,rough,factor}=materials[index]
    const mat=new T.MeshPhongMaterial({
      map:await texture(tex),normalMap:cpu?null:await texture(normal,true),
      side:T.DoubleSide,shininess:Math.round(15+50*(1-rough)),specular:0x292d35
    })
    mat.color.setRGB(...rgb)
    if(mat.normalMap)mat.normalScale.set(factor,factor)
    return paints[index]=mat
  }
  for(const [name,mat,filename,count,attrs] of batches){
    const [group,detail]=name.split('/')
    if(!groups[group])continue
    const bytes=files[filename], geom=new T.BufferGeometry()
    const compressed=new Uint16Array(bytes.buffer,bytes.byteOffset,bytes.length/2)
    let indices=compressed.subarray(8*count), used=null, size=count
    const reduced=fast&&files['fast/'+filename]
    if(reduced){
      // Compact referenced vertices once at load. No geometry work per frame.
      indices=new Uint16Array(reduced.buffer,reduced.byteOffset,reduced.length/2).slice()
      const remap=new Int32Array(count).fill(-1)
      used=new Uint16Array(count)
      size=0
      for(let i=0;i<indices.length;i++){
        const j=indices[i]
        if(remap[j]<0){used[size]=j;remap[j]=size++}
        indices[i]=remap[j]
      }
    }
    let cursor=0
    for(const [attr,width] of [['position',3],['normal',3],['uv',2]]){
      const dest=new Float32Array(size*width)
      for(let channel=0;channel<width;channel++){
        const [bias,scale]=attrs[cursor/count]
        for(let i=0;i<size;i++)dest[i*width+channel]=bias+compressed[cursor+(used?used[i]:i)]*scale
        cursor+=count
      }
      geom.setAttribute(attr,new T.BufferAttribute(dest,width))
    }
    geom.setIndex(new T.BufferAttribute(indices,1))
    const layer=detail==='Lens'?new T.MeshBasicMaterial({
      color:0x67c7e8,opacity:.095,side:T.DoubleSide,transparent:true,depthWrite:false
    }):await paint(mat)
    const mesh=new T.Mesh(geom,layer)
    if(detail)mesh.name=detail
    groups[group].add(mesh)
  }
  return root
}

export function patchSupplied(source) {
  const {replace,finish}=edit(source)
  const entry='function q0(){'
  replace(entry,['function modelFiles(id){return loadGamePack(id)}',suppliedGun,entry].join('\n'))
  return finish()
}
