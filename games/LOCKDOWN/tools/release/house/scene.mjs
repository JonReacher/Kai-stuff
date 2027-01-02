// The original unlit atlases include the artist's daylight and shadows.
// Mesh positions and UVs are packed together, normals as signed bytes.
export function buildHouse(scene,doors,metadata,textures,data,
  T={MeshBasicMaterial:Mt,MeshPhongMaterial:Ks,BufferGeometry:qt,BufferAttribute:Yt,
    Mesh:pt,SphereGeometry:Ar,DoubleSide:Ft},glass=restaurantGlass) {
  const materials=metadata.materials.map(([id,cutoff,tint])=>{
    if(id===null)return glass()
    const mat=new T.MeshBasicMaterial({map:textures.get(id).texture,alphaTest:cutoff,side:T.DoubleSide})
    mat.color.setScalar(tint)
    return mat
  })
  for(const [id,door,offset,count,length,lo,step] of metadata.meshes){
    const geometry=new T.BufferGeometry(),base=data.byteOffset+offset
    const packed=new Uint16Array(data.buffer,base,count*5)
    const directions=new Int8Array(data.buffer,base+10*count,3*count)
    const pos=new Float32Array(3*count),uv=new Float32Array(2*count)
    for(let i=0;i<count;i++){
      for(let j=0;j<3;j++)pos[i*3+j]=lo[j]+step[j]*packed[5*i+j]
      for(let j=0;j<2;j++)uv[i*2+j]=lo[3+j]+step[3+j]*packed[5*i+3+j]
    }
    geometry.setAttribute('position',new T.BufferAttribute(pos,3))
    geometry.setAttribute('uv',new T.BufferAttribute(uv,2))
    geometry.setAttribute('normal',new T.BufferAttribute(Float32Array.from(directions,n=>n/127),3))
    geometry.setIndex(new T.BufferAttribute(new Uint16Array(data.buffer,base+13*count+(count%2),length),1))
    geometry.computeBoundingBox()
    geometry.computeBoundingSphere()
    const mesh=new T.Mesh(geometry,materials[id])
    mesh.userData.glass=id===3
    mesh.userData.materialId=id
    mesh.matrixAutoUpdate=false
    const parent=door<0?scene:doors[door]
    parent.add(mesh)
  }
  const brass=new T.MeshPhongMaterial({color:0xa78143,shininess:48})
  materials.push(brass)
  for(const [i,[,,,dx,dz]] of metadata.doors.entries()){
    doors[i].userData.span={dx,dz}
    if(i===1||i===2)continue
    for(const side of [-1,1]){
      const knob=new T.Mesh(new T.SphereGeometry(.043,12,8),brass)
      knob.position.set(dx?dx-.09:.058*side,1.02,dz?dz-.09:.058*side)
      doors[i].add(knob)
    }
  }
  return materials
}
