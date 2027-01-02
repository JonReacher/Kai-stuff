import {edit} from '../laptop/edit.mjs'

// The offline game replaces this fetch with a single, selected archive.
async function modelFiles(id) {
  const {unzipSync}=await import('fflate')
  const response=await fetch(new URL('models/'+id+'.bin',import.meta.url))
  if(!response.ok)throw Error('Missing player model '+id)
  return unzipSync(new Uint8Array(await response.arrayBuffer()))
}

// Other weapons can borrow just the fittings from the Custom Glock pack.
// Keep the receiver and its grip coordinates when mounting those parts.
export async function suppliedGun(kit,T,cpu=false,fast=cpu,receiver=null) {
  const id=kit.gun.id
  const files=await modelFiles(receiver?'custom9':id)
  const {meta,materials,batches}=JSON.parse(new TextDecoder().decode(files.manifest))
  const root=receiver||new T.Group()
  if(!receiver){
    root.name='PlayerGun'
    root.userData=meta
  }
  const host=root.userData
  const {bore,long}=host,tipOffset=host.front-meta.front
  const groups={}
  const fitted=kit.mods.filter(name=>meta.fittings&&(name==='laser'||meta.fittings[name]))
  const base=receiver?[]:['Slide','Frame','Magazine','Trigger']
  for(const name of [...base,...fitted]){
    const group=groups[name]=new T.Group()
    group.name=name
    root.add(group)
    const part=meta.fittings?.[name]
    if(part?.aim){
      if(receiver){
        // Use the host's rail in place of the pistol-specific brackets.
        const [top,z]=host.mount
        const forward=name==='bridge'
        group.position.set(0,top-(forward?.056:.055),z+(forward?.014:.017))
      }
      host.aim=part.aim+group.position.y
      host.optic=true
    }
    if(part?.front){
      group.position.set(0,bore-meta.bore,tipOffset)
      host.front=part.front+group.position.z
    }
    if(name==='laser'){
      // The laser is a separate mesh in the original bridge assembly.
      const x=long?-.011:id==='custom9'?0:id==='revolver'?.005:-.004
      group.position.set(x,bore-meta.bore,long?host.support[2]+.035:tipOffset)
    }
    if(name==='flood'||name==='compact'){
      // On long guns the clamp sits ahead of the support hand. On
      // sidearms a shroud or the native bridge changes the lower rail.
      const rail=long?({mp7:-.0046,ar15:.030,ak74:.026,benelli:.012})[id]:
        fitted.includes('shroud')?bore-.0595:
        id==='custom9'&&fitted.includes('bridge')?.0068:
        ({fn509:.010,m1911:.020,deagle:.017,revolver:.023})[id]??.0184
      group.position.set(0,rail-.0184+(name==='flood'?.0116:0),
        long?host.support[2]+.035:tipOffset)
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
    const [group,detail]=(name==='bridge'&&mat===4?'laser':name).split('/')
    if(!groups[group])continue
    if(receiver&&(group==='micro'||group==='bridge')&&mat!==5)continue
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
