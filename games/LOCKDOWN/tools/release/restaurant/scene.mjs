import {edit} from '../laptop/edit.mjs'

// Use the release's fflate and Three.js bindings. Decode only on entering
// this exercise, keeping the mall and the restaurant out of memory together.
async function restaurantAssets() {
  const files=await loadGamePack('restaurant')
  const metadata=JSON.parse(fh(files['scene.json']))
  const textures=new Map()
  for(const [key,raw] of Object.entries(files)){
    const [id,ext]=key.split('.')
    if(ext==='webp'||ext==='png'){
      const texture=new Dt()
      texture.flipY=false
      texture.colorSpace=Ut
      texture.wrapS=texture.wrapT=hi
      texture.anisotropy=4
      textures.set(Number(id),{texture,blob:new Blob([raw],{type:'image/'+ext})})
    }
  }
  return {metadata,textures,data:files['mesh.bin']}
}

function restaurantGlass() {
  // These are single, two-sided planes. The CPU path uses the same blue
  // tint and depth-tested transparency, with a constant viewing angle.
  const glass=new Ks({color:0x95c9e6,transparent:true,opacity:.2,shininess:80,
    specular:0x9caebf,depthWrite:false,side:Ft})
  glass.forceSinglePass=true
  glass.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>', `
      float grazing = 1.0 - abs(dot(normal,normalize(vViewPosition)));
      float sheen = grazing*grazing;
      diffuseColor.a += .34*sheen;
      outgoingLight += vec3(.12,.22,.32)*sheen;
      #include <opaque_fragment>
    `)
  }
  return glass
}

async function restaurantScene(cpu) {
  const {metadata,textures,data}=await restaurantAssets()
  const scene=new Ma()
  const sun=new Js(0xffe2ba,2.55)
  sun.position.set(-28,21,9)
  scene.add(sun,new Ia(0xe0f2ff,0xc6b3a9,2.25))
  scene.fog=new er(0xf2d1ac,.009)
  const sky=new pt(new Ar(119,40,24),new Mt({
    side:Vt,depthWrite:false,fog:false,map:cpu?null:parkingSkyMap()
  }))
  sky.userData.sky=sky.userData.parkingSky=true
  sky.renderOrder=900
  scene.add(sky)

  const doors=metadata.pivots.map(xyz=>{
    const hinge=new In()
    hinge.position.fromArray(xyz)
    scene.add(hinge)
    return hinge
  })
  const materials=metadata.materials.map((id,materialId)=>{
    if(materialId===26)return restaurantGlass()
    const options={map:textures.get(id).texture,side:Ft}
    // Luminous light fittings and lettering should stay legible indoors.
    return [7,52,66,73,76].includes(materialId) ? new Mt(options) : new Jn(options)
  })
  for(const [materialId,door,offset,count,indices] of metadata.meshes){
    let start=data.byteOffset+offset
    const geometry=new qt()
    for(const [name,size] of [['position',3],['normal',3],['uv',2]]){
      const values=new Float32Array(data.buffer,start,count*size)
      geometry.setAttribute(name,new Yt(values,size))
      start+=values.byteLength
    }
    geometry.setIndex(new Yt(new Uint16Array(data.buffer,start,indices),1))
    const mesh=new pt(geometry,materials[materialId])
    mesh.userData.materialId=materialId
    mesh.userData.glass=materialId===26
    if(door<0){
      scene.add(mesh)
    }else{
      const hinge=doors[door]
      geometry.translate(-hinge.position.x,0,-hinge.position.z)
      hinge.add(mesh)
    }
    mesh.matrixAutoUpdate=false
    geometry.computeBoundingSphere()
  }
  scene.updateMatrixWorld(true)

  // Keep compressed source images for context recovery. Upload in pairs
  // and free each decoded bitmap before moving to the next texture.
  let disposed=false
  async function reupload(renderer) {
    const queue=[...textures.values()]
    async function upload() {
      while(queue.length&&!disposed){
        const {texture,blob}=queue.pop()
        const image=await createImageBitmap(blob,{premultiplyAlpha:'none'})
        try{
          if(disposed)return
          texture.image=image
          texture.needsUpdate=true
          if(renderer.cpu)renderer.upload(texture)
          else renderer.initTexture(texture)
          texture.image={width:image.width,height:image.height}
        }finally{
          image.close()
        }
      }
    }
    await Promise.all([upload(),upload()])
  }
  function dispose() {
    if(disposed)return
    disposed=true
    scene.traverse(o=>o.geometry?.dispose())
    for(const m of materials)m.dispose()
    sky.material.map?.dispose()
    sky.material.dispose()
    sun.dispose()
    for(const {texture} of textures.values())texture.dispose()
    textures.clear()
    scene.clear()
  }
  try{
    await reupload(et)
    return {scene,doors,dispose,reupload}
  }catch(error){
    dispose()
    throw error
  }
}

export function patchRestaurantScene(source) {
  const {replace,finish}=edit(source)
  const entry='function rE(cpu){'
  replace(entry,[restaurantAssets,
    restaurantGlass,restaurantScene,entry].join('\n'))
  return finish()
}
