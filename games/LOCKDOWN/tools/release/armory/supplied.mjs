import {edit} from '../laptop/edit.mjs'

// The offline game replaces this fetch with a single, selected archive.
async function modelFiles(id) {
  const {unzipSync}=await import('fflate')
  const response=await fetch(new URL('models/'+id+'.bin',import.meta.url))
  if(!response.ok)throw Error('Missing player model '+id)
  return unzipSync(new Uint8Array(await response.arrayBuffer()))
}

export async function suppliedGun(kit,T,cpu=false) {
  const files=await modelFiles(kit.gun.id)
  const {meta,materials,batches}=JSON.parse(new TextDecoder().decode(files.manifest))
  const root=new T.Group()
  root.name='PlayerGun'
  root.userData=meta
  const groups={}
  for(const name of ['Slide','Frame','Magazine','Trigger']){
    const group=groups[name]=new T.Group()
    group.name=name
    root.add(group)
  }
  const maps=new Map()
  async function texture(name,normal=false) {
    if(!name)return null
    if(maps.has(name))return maps.get(name)
    // The software renderer uploads the image into its own mip chain and
    // sends it to each worker. Only WebGL consumes tangent-space maps.
    const bmp=await createImageBitmap(new Blob([files[name]],{type:'image/webp'}))
    const map=new T.Texture(bmp)
    if(!normal)map.colorSpace=T.SRGBColorSpace
    map.anisotropy=4
    map.wrapS=map.wrapT=T.RepeatWrapping
    map.flipY=false
    map.needsUpdate=true
    maps.set(name,map)
    return map
  }
  const paints=[]
  for(const {rgb,tex,normal,rough,factor} of materials){
    const mat=new T.MeshPhongMaterial({
      map:await texture(tex),normalMap:cpu?null:await texture(normal,true),
      side:T.DoubleSide,shininess:Math.round(15+50*(1-rough)),specular:0x292d35
    })
    mat.color.setRGB(...rgb)
    if(mat.normalMap)mat.normalScale.set(factor,factor)
    paints.push(mat)
  }
  for(const [group,mat,filename,count,attrs] of batches){
    const bytes=files[filename], geom=new T.BufferGeometry()
    const compressed=new Uint16Array(bytes.buffer,bytes.byteOffset,bytes.length/2)
    let cursor=0
    for(const [attr,width] of [['position',3],['normal',3],['uv',2]]){
      const dest=new Float32Array(count*width)
      for(let channel=0;channel<width;channel++){
        const [bias,scale]=attrs[cursor/count]
        for(let j=channel;j<dest.length;j+=width)dest[j]=bias+compressed[cursor++]*scale
      }
      geom.setAttribute(attr,new T.BufferAttribute(dest,width))
    }
    geom.setIndex(new T.BufferAttribute(compressed.subarray(cursor),1))
    groups[group].add(new T.Mesh(geom,paints[mat]))
  }
  return root
}

export function patchSupplied(source) {
  const {replace,finish}=edit(source)
  const entry='function q0(){'
  replace(entry,['function modelFiles(id){return loadGamePack(id)}',suppliedGun,entry].join('\n'))
  return finish()
}
