import {buildHouse} from '../house/scene.mjs'
import {edit} from '../laptop/edit.mjs'

// Use the release's fflate and Three.js bindings. Decode only on entering
// this exercise, keeping the mall and the restaurant out of memory together.
async function restaurantAssets(pack) {
  const files=await loadGamePack(pack)
  const metadata=JSON.parse(fh(files['scene.json']))
  const textures=new Map()
  for(const [key,raw] of Object.entries(files)){
    const [id,ext]=key.split('.')
    if(ext==='webp'||ext==='png'){
      const texture=new Dt()
      texture.flipY=false
      if(id!=='ground')texture.colorSpace=Ut
      if(Number.isFinite(Number(id)))texture.wrapS=texture.wrapT=hi
      texture.anisotropy=4
      textures.set(Number.isFinite(Number(id))?Number(id):id,{texture,blob:new Blob([raw],{type:'image/'+ext})})
    }
  }
  return {metadata,textures,data:files['mesh.bin'],colors:files['light.rgb']}
}

// On WebGL the ground keeps its close-up tile detail. Sample a shared
// light map for the interior, sidewalks and car parks in world metres.
function restaurantGround(mat,texture){
  mat.onBeforeCompile=shader=>{
    shader.uniforms.diningLight={value:texture}
    shader.vertexShader='varying vec3 siteUV;\n'+shader.vertexShader.replace(
      '#include <project_vertex>', `
        siteUV=vec3((position.xz+vec2(29.,28.))*20./vec2(768.,1280.),normal.y);
        #include <project_vertex>
      `)
    shader.fragmentShader='varying vec3 siteUV;\nuniform sampler2D diningLight;\n'+shader.fragmentShader.replace(
      '#include <opaque_fragment>', `
        vec2 border=min(siteUV.xy,1.-siteUV.xy);
        float cover=smoothstep(.0,.025,min(border.x,border.y))*max(0.,siteUV.z);
        vec3 wash=texture2D(diningLight,siteUV.xy).rgb*(255./160.);
        outgoingLight*=mix(vec3(.62,.62,.67),wash,cover);
        #include <opaque_fragment>
      `)
  }
}

function canopyShade(shader){
  shader.vertexShader='varying vec2 awning;\n'+shader.vertexShader.replace(
    '#include <project_vertex>', 'awning=position.xy;\n#include <project_vertex>')
  shader.fragmentShader='varying vec2 awning;\n'+shader.fragmentShader.replace(
    '#include <opaque_fragment>', `
      if(awning.x< -15.50){
        float sun=1.-smoothstep(1.56,2.18,awning.y);
        vec3 shade=mix(vec3(.40,.55,.79),vec3(1.38,1.21,1.04),sun);
        outgoingLight*=shade*(.68+.32*smoothstep(.0,.34,awning.y));
      }
      #include <opaque_fragment>
    `)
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

// Close the serving hatch above the worktop to block the sightline
// across the dining area.
export function kitchenShutter(T={BoxGeometry:Fn,BufferAttribute:Yt,MeshBasicMaterial:Mt,Mesh:pt}) {
  const panel=new T.BoxGeometry(5.84,1.96,.045,8,80,1)
  const v=panel.attributes.position
  const rgb=new Float32Array(3*v.count)
  for(let i=0;i<v.count;i++){
    const h=v.getY(i),x=v.getX(i)
    const rib=[.45,1.15,.95,.85][Math.round(80*(h/1.96+.5))%4]
    const light=(.17+.045*Math.cos(x*2.4))*(1-.46*h*h)*rib
    rgb.set([light,light*.98,light*.91],3*i)
  }
  panel.setAttribute('color',new T.BufferAttribute(rgb,3))
  panel.translate(-7.32,1.895,4.045)
  return new T.Mesh(panel,new T.MeshBasicMaterial({vertexColors:true}))
}

// The two drive-through openings each have a recessed pane and a slider.
// Solid timber panels overlap the frames. Adding these before the space
// is built makes both sides block sight, movement and rounds.
export function boardedWindows(T={BoxGeometry:Fn,BufferAttribute:Yt,MeshBasicMaterial:Mt,Mesh:pt}) {
  const material=new T.MeshBasicMaterial({vertexColors:true})
  const boards=[]
  for(const [x,z] of [[1.335,3.016],[1.437,4.01],[1.335,10.768],[1.437,11.762]]){
    const panel=new T.BoxGeometry(.105,1.58,1.01,1,64,8)
    const v=panel.attributes.position
    const rgb=new Float32Array(3*v.count)
    for(let i=0;i<v.count;i++){
      const row=Math.round((v.getY(i)/1.58+.5)*64)
      const grain=Math.sin((v.getZ(i)+z)*4+row*7)
      const plank=.3+.065*Math.sin(Math.floor(row/8)*8+z)+grain*.025
      const light=plank*(row%8===0?.23:1)*(v.getX(i)<0?.52:1)
      rgb.set([light,light*.59,light*.31],3*i)
    }
    panel.setAttribute('color',new T.BufferAttribute(rgb,3))
    panel.translate(x+.026,1.841,z)
    boards.push(new T.Mesh(panel,material))
    const brace=new T.BoxGeometry(.04,1.68,.12)
    const colors=new Float32Array(brace.attributes.position.count*3)
    for(let i=0;i<colors.length;i+=3)colors.set([.43,.265,.14],i)
    brace.setAttribute('color',new T.BufferAttribute(colors,3))
    brace.rotateX(x<1.4?.52:-.52).translate(x+.098,1.841,z)
    boards.push(new T.Mesh(brace,material))
  }
  return boards
}

async function restaurantScene(cpu,room) {
  const gym=room?.gym,house=gym||room?.house
  const {metadata,textures,data,colors}=await restaurantAssets(gym?'gym':house?'house':'restaurant')
  const scene=new Ma()
  const sun=new Js(0xffe2ba,2.55)
  sun.position.set(-28,21,9)
  scene.add(sun,new Ia(0xe0f2ff,0xc6b3a9,2.25))
  scene.fog=gym?new er(0x536679,.007):new er(0xf2d1ac,.009)
  const sky=new pt(new Ar(119,40,24),new Mt({
    side:Vt,depthWrite:false,fog:false,map:cpu||gym?null:parkingSkyMap()
  }))
  sky.userData.sky=sky.userData.parkingSky=true
  sky.renderOrder=900
  if(!gym)scene.add(sky)

  const doors=(metadata.doors||metadata.pivots).map(xyz=>{
    const hinge=new In()
    hinge.position.fromArray(xyz)
    scene.add(hinge)
    return hinge
  })
  const ground=[3,4,5,16,22],emissive=[7,52,66,73,76]
  const swing=new Map(),floors=[]
  let materials
  if(gym)materials=buildGym(scene,doors,metadata,textures)
  else if(house)materials=buildHouse(scene,doors,metadata,textures,data)
  else materials=metadata.materials.map((id,materialId)=>{
    if(materialId===26)return restaurantGlass()
    const options={map:textures.get(id).texture,side:Ft}
    const mat=new Mt(options)
    if(ground.includes(materialId))restaurantGround(mat,textures.get('ground').texture)
    else if(!emissive.includes(materialId))mat.vertexColors=true
    if(materialId===15)mat.onBeforeCompile=canopyShade
    return mat
  })
  if(room&&!house){
    const boards=boardedWindows()
    scene.add(...boards)
    materials.push(boards[0].material)
  }
  if(room?.door===3){
    const shutter=kitchenShutter()
    scene.add(shutter)
    materials.push(shutter.material)
  }
  let colorOffset=0
  for(const [materialId,door,offset,count,indices] of house?[]:metadata.meshes){
    let start=data.byteOffset+offset
    const geometry=new qt()
    for(const [name,size] of [['position',3],['normal',3],['uv',2]]){
      const values=new Float32Array(data.buffer,start,count*size)
      geometry.setAttribute(name,new Yt(values,size))
      start+=values.byteLength
    }
    geometry.setIndex(new Yt(new Uint16Array(data.buffer,start,indices),1))
    let mat=materials[materialId]
    if(door===room?.door&&materialId===26){
      // A covered door pane blocks both sight and shots until forced.
      mat=new Jn({color:0x796751,side:Ft})
      materials.push(mat)
    }
    if(mat.vertexColors){
      if(door<0){
        const rgb=new Float32Array(count*3)
        for(let i=0;i<rgb.length;i++)rgb[i]=colors[colorOffset++]/160
        geometry.setAttribute('color',new Yt(rgb,3))
      }else{
        // A hinged leaf changes orientation, so keep its live lighting.
        if(!swing.has(mat))swing.set(mat,new Jn({map:mat.map,side:Ft}))
        mat=swing.get(mat)
      }
    }
    const mesh=new pt(geometry,mat)
    if(materialId===22)floors.push([geometry,geometry.attributes.uv])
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
  if(!house&&colorOffset!==colors.length)throw Error('Restaurant light bake does not match geometry')
  scene.updateMatrixWorld(true)

  // Keep compressed source images for context recovery. Upload in pairs
  // and free each decoded bitmap before moving to the next texture.
  let disposed=false
  async function reupload(renderer) {
    // The CPU path needs only one of the two floor textures. Preserve
    // both UV frames in case a graphics context is lost or restored.
    for(const [geometry,original] of floors){
      let attr=original
      if(renderer.cpu){
        const pos=geometry.attributes.position
        attr=new Yt(new Float32Array(pos.count*2),2)
        for(let i=0;i<pos.count;i++)attr.setXY(i,(pos.getX(i)+16)/18,(pos.getZ(i)+12)/34)
      }
      geometry.setAttribute('uv',attr)
    }
    if(!house)materials[22].map=textures.get(renderer.cpu?'tiles':metadata.materials[22]).texture
    for(const id of house?[]:ground){
      if(renderer.cpu&&id!==22)materials[id].color.setRGB(.74,.72,.73)
      else materials[id].color.setRGB(1,1,1)
    }
    const queue=[]
    for(const [id,item] of textures){
      if(!house&&(renderer.cpu?id==='ground'||id===metadata.materials[22]:id==='tiles'))continue
      if(item.blob)queue.push(item)
    }
    async function upload() {
      while(queue.length&&!disposed){
        const {texture,blob}=queue.pop()
        let image=await createImageBitmap(blob,{premultiplyAlpha:'none'})
        if(renderer.cpu&&image.width===image.height&&(image.width===1024||house&&image.width===2048)){
          const large=image
          image=await createImageBitmap(large,{resizeWidth:image.width/2,resizeHeight:image.height/2,resizeQuality:'high'})
          large.close()
        }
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
    if(gym)room.dispose()
    scene.traverse(o=>o.geometry?.dispose())
    for(const m of materials)m.dispose()
    for(const m of swing.values())m.dispose()
    sky.material.map?.dispose()
    sky.material.dispose()
    sun.dispose()
    for(const {texture} of textures.values())texture.dispose()
    textures.clear()
    scene.clear()
  }
  try{
    await reupload(et)
    return {scene,doors,dispose,reupload,plan:metadata.plan}
  }catch(error){
    dispose()
    throw error
  }
}

export function patchRestaurantScene(source) {
  const {replace,finish}=edit(source)
  const entry='function rE(cpu){'
  replace(entry,[restaurantAssets,
    restaurantGround,canopyShade,restaurantGlass,kitchenShutter,boardedWindows,buildHouse,restaurantScene,entry].join('\n'))
  return finish()
}
