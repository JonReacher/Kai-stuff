// Build alternative indices only. Neither the simplifier nor another set of
// vertices/textures ships in the page. Original keeps every source triangle.
import {MeshoptSimplifier as meshopt} from 'meshoptimizer'
import {unzipSync,zipSync} from 'fflate'

await meshopt.ready

export function withFastIndices(source) {
  const files=unzipSync(source)
  const {meta,batches}=JSON.parse(new TextDecoder().decode(files.manifest))
  let changed=false
  for(const [group,,file,count,channels] of batches){
    if(group.includes('/')||meta.fittings?.[group])continue
    const bytes=files[file]
    const packed=new Uint16Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/2)
    const indices=new Uint32Array(packed.subarray(8*count))
    if(indices.length<3000)continue
    const pos=new Float32Array(count*3), attrs=new Float32Array(count*5)
    const locks=new Uint8Array(count)
    for(const [i,[bias,scale]] of channels.entries()){
      for(let j=0;j<count;j++){
        const v=bias+scale*packed[count*i+j]
        if(i<3)pos[3*j+i]=v
        else attrs[5*j+i-3]=v
      }
    }
    // Do not move the front post, rear notch or aperture. Preserve the tip
    // used to locate the muzzle effect. Do not prune any locked component.
    for(let j=0;j<count;j++){
      const x=pos[3*j],y=pos[3*j+1],z=pos[3*j+2]
      if((Math.abs(x)<.008&&y>=meta.aim-.0012)||z<meta.front+.00015)locks[j]=1
    }
    const [result]=meshopt.simplifyWithAttributes(indices,pos,3,attrs,5,
      [.004,.004,.004,.008,.008],locks,Math.floor(indices.length*.05)*3,.00048,
      locks.includes(1)?['Permissive','ErrorAbsolute']:['Permissive','ErrorAbsolute','Prune'])
    if(!result.length||result.length>indices.length*.85)continue
    files['fast/'+file]=new Uint8Array(new Uint16Array(result).buffer)
    changed=true
  }
  if(!changed)return source
  return packFiles(files)
}

export function packFiles(files) {
  for(const key of Object.keys(files)){
    if(/\.(webp|png)$/.test(key))files[key]=[files[key],{level:0}]
  }
  // ZIP uses local calendar fields. Avoid a time or timezone dependency.
  return Buffer.from(zipSync(files,{level:6,mtime:new Date(2000,0,1)}))
}
