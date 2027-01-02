import {suppliedGun} from './supplied.mjs'
import {edit} from '../laptop/edit.mjs'

// Standalone Three.js tooling can use this loader to produce the menu layers.
// The game replaces only this function with a local embedded archive reader.
async function sourceArchive(){
  const {unzipSync}=await import('fflate')
  const res=await fetch(new URL('gear.bin',import.meta.url))
  return unzipSync(new Uint8Array(await res.arrayBuffer()))
}

export async function prepareGear(kit,T,cpu=false,archive=sourceArchive,fast=cpu){
  let data
  async function item(id){
    data??=await archive()
    const read=name=>data[id+'/'+name]
    const meta=JSON.parse(new TextDecoder().decode(read('manifest')))
    const paint=new Blob([read('paint.webp')],{type:'image/webp'})
    // Exclude only the 4K mip on CPU, saving 64 MiB in every worker.
    const image=cpu&&id==='optic'?
      await createImageBitmap(paint,{resizeWidth:2048,resizeHeight:2048,resizeQuality:'high'}):
      await createImageBitmap(paint)
    return {id,meta,image,read}
  }
  const id=kit.gun.id
  const gun=id==='revolver'?suppliedModel(await item('revolver'),T):await suppliedGun(kit,T,cpu,fast)
  const meta=gun.userData
  if(id==='custom9'){
    meta.mount=[.0537,-.005]
    meta.base=[-.0688,.023]
  }
  if(id==='revolver')meta.mount=[.054,-.071]
  if(id!=='custom9'&&kit.mods.some(m=>!['optic','reflex','mag','comp'].includes(m)))
    await suppliedGun(kit,T,cpu,fast,gun)
  const sight=kit.mods.find(m=>m==='optic'||m==='reflex')
  return sight?{gun,...await item(sight)}:{gun}
}

function suppliedModel(gear,T){
  const {id,meta,image,read}=gear
  const root=new T.Group()
  root.name=id==='revolver'?'PlayerGun':id
  const texture=new T.Texture(image)
  texture.flipY=false
  texture.anisotropy=4
  texture.colorSpace=T.SRGBColorSpace
  texture.needsUpdate=true
  const paint=new T.MeshPhongMaterial({map:texture,shininess:32,specular:0x232832})
  for(const [name,count] of meta.meshes){
    const data=read(name),g=new T.BufferGeometry()
    const src=new Float32Array(data.buffer,data.byteOffset,count*8)
    let offset=0
    for(const [attr,n] of [['position',3],['normal',3],['uv',2]]){
      const dst=new Float32Array(count*n)
      for(let j=0;j<n;j++,offset+=count)for(let i=0;i<count;i++)dst[i*n+j]=src[offset+i]
      g.setAttribute(attr,new T.BufferAttribute(dst,n))
    }
    const size=count*32
    g.setIndex(new T.BufferAttribute(new Uint16Array(data.buffer,data.byteOffset+size,(data.length-size)/2),1))
    const lens=name==='Lens'
    const mesh=new T.Mesh(g,lens?new T.MeshBasicMaterial({
      color:id==='optic'?0x4fbdd3:0x92beeb,opacity:.105,
      side:T.DoubleSide,transparent:true,depthWrite:false
    }):paint)
    mesh.name=name
    if(name==='Cylinder'){
      const [x,y,z]=meta.axis
      g.translate(-x,-y,-z)
      const cylinder=new T.Group()
      cylinder.name=name
      cylinder.position.set(x,y,z)
      mesh.name=''
      cylinder.add(mesh)
      root.add(cylinder)
      continue
    }
    root.add(mesh)
  }
  root.userData={front:meta.front,bore:.042,aim:meta.aim,revolver:id==='revolver'}
  return root
}

// All measurements are in the common grip frame. Extensions follow the
// animated magazine or cylinder and sights follow the mounting surface.
export function playerModel(kit,T,model,merge,gear){
  const gun=gear.gun, meta=gun.userData
  gun.name='PlayerGun'
  const slide=gun.getObjectByName('Slide'), mag=gun.getObjectByName('Magazine')
  const body=0x24282d, black=0x101318, graphite=0x34383e
  function group(name,parent){
    const g=new T.Group()
    g.name=name
    parent.add(g)
    return g
  }
  function details(parent,draw){
    const material=new T.MeshPhongMaterial({vertexColors:true,shininess:44,specular:0x282c32})
    const parts=[]
    function add(g,tint,x,y,z){
      const rgb=material.color.clone().set(tint), count=g.attributes.position.count
      const values=new Float32Array(count*3)
      for(let i=0;i<count;i++)rgb.toArray(values,3*i)
      g.setAttribute('color',new T.BufferAttribute(values,3))
      parts.push(g.translate(x,y,z))
    }
    const box=(tint,x,y,z,w,h,d,angle=0)=>add(new T.BoxGeometry(w,h,d).rotateZ(angle),tint,x,y,z)
    const disc=(tint,x,y,z,r,d,side=false)=>add(new T.CylinderGeometry(r,r,d,16)
      .rotateX(Math.PI/2).rotateY(side?Math.PI/2:0),tint,x,y,z)
    // A chamfered rectangular extrusion with hard normals at each cut.
    function bevel(tint,x,y,z,w,h,d,b){
      const u=w/2,v=h/2,l=d/2
      const loop=[[-u+b,-v],[u-b,-v],[u,-v+b],[u,v-b],[u-b,v],[-u+b,v],[-u,v-b],[-u,-v+b]]
      const pos=[],indices=[]
      for(const end of [l,-l]){
        const a=pos.length/3
        for(const [px,py] of loop)pos.push(px,py,end)
        for(let i=1;i<7;i++){
          if(end>0)indices.push(a,a+i,a+i+1)
          else indices.push(a,a+i+1,a+i)
        }
      }
      for(let i=0;i<8;i++){
        const a=pos.length/3, p=loop[i], q=loop[(i+1)%8]
        pos.push(...p,-l,...q,-l,...q,l,...p,l)
        indices.push(a,a+1,a+2,a,a+2,a+3)
      }
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.BufferAttribute(new Float32Array(pos),3))
      g.setAttribute('uv',new T.BufferAttribute(new Float32Array(pos.length/3*2),2))
      g.setIndex(indices)
      g.computeVertexNormals()
      add(g,tint,x,y,z)
    }
    draw(box,disc,bevel)
    const mesh=new T.Mesh(merge(parts).scale(.001,.001,.001),material)
    parent.add(mesh)
  }
  if(kit.gun.id==='fn509'){
    // The source only includes the exposed floorplate. Show the concealed
    // magazine body when it comes out of the grip during a reload.
    const body=new T.BoxGeometry(.019,.094,.033).rotateX(-.23).translate(0,-.023,.01)
    const insert=new T.Mesh(body,new T.MeshPhongMaterial({color:graphite}))
    insert.name='Follower'
    insert.visible=false
    mag.add(insert)
  }
  if(kit.mods.includes('mag')&&!meta.revolver){
    const ext=group('mag',kit.gun.shellTime?gun:mag)
    if(kit.gun.shellTime)details(ext,(box,disc)=>{
      disc(graphite,0,32,-702,12,91)
      for(let i=0;i<4;i++)disc(black,0,32,-739+5*i,13.2,2.6)
    })
    else if(meta.long&&!meta.base){
      const ak=kit.gun.id==='ak74'
      ext.position.set(0,ak?-.148:-.134,ak?-.196:-.126)
      ext.rotation.x=ak?.52:.32
      details(ext,(box,disc,bevel)=>{
        bevel(body,0,0,0,32,23,74,3)
        bevel(graphite,0,-10,0,34,5,76,1.3)
        for(const s of [-1,1])for(let i=0;i<3;i++)box(black,s*16,4-i*4,0,1,2,65)
      })
    }else details(ext,(box,disc,bevel)=>{
      const y=meta.base[0]*1000-8,z=meta.base[1]*1000+1
      bevel(body,0,y,z,32,19,43,3)
      bevel(graphite,0,y-8,z,34,4,45,1.3)
      for(const s of [-1,1])for(let i=0;i<3;i++)box(black,s*16,y+3-i*3,z,1,1.2,42)
      disc(black,0,y+1,z+21.7,2.2,.8)
    })
  }
  if(kit.mods.includes('comp')){
    const brake=group('comp',gun), front=meta.front*1000+3
    brake.position.y=meta.bore-.042
    meta.front-=.029
    meta.comp=true
    details(brake,(box,disc,bevel)=>{
      bevel(body,0,42,front-17,29,24,28,2.5)
      disc(black,0,42,front-31,8.6,1)
      disc(graphite,0,42,front-31.5,7.6,.5)
      disc(black,0,42,front-32,5.5,.8)
      for(let i=0;i<3;i++){
        const z=front-9-i*8
        box(black,0,54,z,19,1,5)
        for(const s of [-1,1])box(black,s*14.5,43,z,1,9,4.5)
      }
    })
  }
  if(gear.id){
    const [top,z]=meta.mount
    const sight=suppliedModel(gear,T)
    sight.position.set(0,top-.054,z+.007)
    const mount=meta.long||meta.revolver||kit.gun.id==='custom9'?gun:slide
    mount.add(sight)
    meta.aim=gear.meta.aim+sight.position.y
    meta.optic=true
  }
  if(meta.optic&&kit.gun.id==='ar15'){
    const sight=gun.getObjectByName(kit.mods.find(id=>['micro','bridge','reflex','optic'].includes(id)))
    const riser=group('Riser',sight)
    riser.position.set(0,.096-sight.position.y,meta.mount[1]-sight.position.z)
    details(riser,(box,disc,bevel)=>{
      bevel(body,0,0,0,24,8.6,62,1.8)
      box(graphite,0,-3,0,27,2,62)
    })
  }
  return gun
}

// The software rasterizer requires small batches. On WebGL the rigid parts
// of each moving group can share a draw. Never bake an animation transform,
// the clear lenses, or named parts (e.g. the revolver's cylinder).
export function mergeWeaponBatches(gun,merge){
  for(const group of gun.children){
    if(!group.isGroup)continue
    const batches=new Map()
    for(const mesh of group.children){
      if(!mesh.isMesh||mesh.name||mesh.children.length||mesh.material.transparent)continue
      if(mesh.position.lengthSq()||mesh.quaternion.w!==1||
         mesh.scale.x!==1||mesh.scale.y!==1||mesh.scale.z!==1)continue
      if(!batches.has(mesh.material))batches.set(mesh.material,[])
      batches.get(mesh.material).push(mesh)
    }
    for(const parts of batches.values()){
      if(parts.length<2)continue
      const joined=merge(parts.map(part=>part.geometry))
      if(!joined)continue
      for(const mesh of parts)mesh.geometry.dispose()
      parts[0].geometry=joined
      group.remove(...parts.slice(1))
    }
  }
}

function finishWeapon(gun,cpu){
  if(!cpu)mergeWeaponBatches(gun,xh)
  const painted=new Set()
  gun.traverse(part=>{
    const mat=part.material
    if(!mat?.isMeshPhongMaterial||painted.has(mat))return
    painted.add(mat)
    if(cpu){
      mat.color.multiplyScalar(1.32)
      return
    }
    // Broad, cool overhead reflection and a thin edge highlight. Use the
    // already perturbed normal so engravings and machined bevels catch light.
    mat.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>', `
        vec3 viewDirGun = normalize(vViewPosition);
        float edgeGun = 1. - clamp(dot(normal,viewDirGun),0.,1.);
        float skyGun = smoothstep(.16,.91,reflect(-viewDirGun,normal).y);
        outgoingLight += vec3(.032,.047,.068) *
          (.27*skyGun + edgeGun*edgeGun*(.36+skyGun));
        #include <opaque_fragment>
      `)
    }
  })
}

export function disposePlayerModel(gun){
  const materials=new Set(),maps=new Set()
  gun.traverse(part=>{
    if(!part.isMesh)return
    part.geometry.dispose()
    materials.add(part.material)
  })
  for(const paint of materials){
    if(paint.map)maps.add(paint.map)
    if(paint.normalMap)maps.add(paint.normalMap)
    paint.dispose()
  }
  for(const texture of maps){
    texture.image?.close?.()
    texture.dispose()
  }
}

// Pose the existing skinned player hands. All targets are given in metres
// in grip space, with +Y up and -Z toward the muzzle.
function X0(rig){
  const {actor,joints}=gh('hands')
  actor.material.color.set(0xdadcdf)
  // Omit the skin underneath the sleeves. The textured arm mesh has a fixed
  // rest length, while the sleeves follow the elbow and wrist independently.
  const hands=actor.geometry.clone(),verts=hands.attributes.position,indices=hands.index.array
  const wristEdge=Math.abs(joints['hand.L'].rest.x)-.053,visible=[]
  const outside=i=>Math.abs(verts.getX(indices[i]))>wristEdge
  for(let i=0;i<indices.length;i+=3){
    if(outside(i)&&outside(i+1)&&outside(i+2))
      visible.push(indices[i],indices[i+1],indices[i+2])
  }
  hands.setIndex(visible)
  actor.geometry=hands
  rig.add(actor)
  // A continuous sleeve surface runs from the elbow to a fitted wrist cuff.
  // Offset the folds around each ring so the fabric bends across the arm.
  const positions=[],triangles=[]
  const rings=[
    [-1,.072],[-.18,.065],[.05,.064],[.19,.058],[.22,.061],[.32,.059],[.45,.054],
    [.51,.057],[.61,.052],[.66,.048],[.70,.050],[.78,.044],[.86,.038]
  ]
  for(let i=0;i<rings.length;i++){
    const [along,radius]=rings[i]
    for(let j=0;j<16;j++){
      const t=j*Math.PI/8
      const r=radius*(1+.023*Math.cos(5*t-i*.2))
      positions.push(r*Math.cos(t),along+.028*Math.sin(t+i*.9),r*Math.sin(t))
      const a=i*16+j,b=i*16+(j+1)%16
      if(i)triangles.push(a-16,a,b,b,b-16,a-16)
    }
  }
  const cloth=new qt()
  cloth.setAttribute('position',new Yt(new Float32Array(positions),3))
  cloth.setIndex(triangles)
  cloth.computeVertexNormals()
  const cuff=new di(.039,.045,.175,16).translate(0,.9,0)
  const fabric=new Ks({color:0x242d39,shininess:5,specular:0x11151a})
  const knit=new Ks({color:0x121720,shininess:4,specular:0x0e1114})
  const basis=(x,z)=>{
    x.normalize()
    const y=z.cross(x).normalize()
    return sn().setFromRotationMatrix(new He().makeBasis(x,y,x.clone().cross(y)))
  }
  const up=Te(0,1,0)
  function arm(side,s){
    const upper=joints['upper_arm.'+side],lower=joints['forearm.'+side],hand=joints['hand.'+side]
    const shoulder=Te(s*.22,-.26,.54),elbow=Te(s*.205,-.19,.258)
    upper.position.copy(shoulder).sub(upper.parent.rest)
    upper.quaternion.setFromUnitVectors(lower.rest.clone().sub(upper.rest).normalize(),elbow.clone().sub(shoulder).normalize())
    const inverse=upper.quaternion.clone().invert(),raw=hand.rest.clone().sub(lower.rest).normalize()
    const bind=basis(Te(-s*.095,-.052,0),Te(0,0,1))
    const palm=basis(Te(-s*.013,.016,-.104),Te(0,1,0)).multiply(bind.invert())
    hand.scale.setScalar(.875)
    // Keep fingertips curled around the back of each knuckle. Index fingers
    // remain separate, one at the trigger and one below the guard.
    function point(name,first,second,bend=.56){
      const a=joints[name+'.01.'+side],b=joints[name+'.02.'+side],c=joints[name+'.03.'+side]
      const align=(q,v,u)=>sn().setFromUnitVectors(v.clone().normalize(),u.normalize().applyQuaternion(q.clone().invert()))
      a.quaternion.copy(align(palm,b.position,first))
      b.quaternion.copy(align(palm.clone().multiply(a.quaternion),c.position,second))
      c.rotation.z=s*bend
    }
    const curl=[]
    if(s>0){
      point('thumb',Te(-.81,.48,-.45),Te(-.055,.16,-1),.31)
      point('f_index',Te(0,0,-1),Te(-.65,0,-.89))
      point('f_middle',Te(-1,-.045,-.75),Te(-.34,.02,1))
      point('f_ring',Te(-1,-.035,-.37),Te(-.13,.02,1))
      point('f_pinky',Te(-1,-.025,-.27),Te(-.18,.02,1))
    }else{
      point('thumb',Te(-.09,.52,-.96),Te(0,.08,-1),.24)
      point('f_index',Te(1,-.11,-.76),Te(1,-.08,.28))
      for(const name of ['f_middle','f_ring','f_pinky']){
        point(name,Te(.92,-.08,-.93),Te(1,-.08,.25))
      }
      // Cache a second finger pose for wrapping under a long handguard.
      for(const name of ['thumb','f_index','f_middle','f_ring','f_pinky']){
        for(const joint of ['01','02','03']){
          const q=joints[name+'.'+joint+'.L'].quaternion
          curl.push([q,q.clone()])
        }
      }
      point('thumb',Te(.29,.47,-.74),Te(.18,1,-.53),.15)
      point('f_index',Te(.48,-.05,-1),Te(.95,-.04,.14),.7)
      point('f_middle',Te(.60,-.06,-.8),Te(1,-.03,.4),.7)
      point('f_ring',Te(.77,-.06,-.57),Te(1,-.03,.6),.71)
      point('f_pinky',Te(.75,-.04,-.49),Te(1,-.03,.54),.59)
      for(const item of curl)item.push(item[0].clone())
    }
    const sleeve=new In()
    sleeve.add(new pt(cloth,fabric),new pt(cuff,knit))
    sleeve.scale.x=sleeve.scale.z=.94
    rig.add(sleeve)
    const fore=sn(),turn=sn(),wrist=Te(),joint=Te(),dir=Te()
    return (grip,k,reach)=>{
      wrist.copy(s>0?grip.right:grip.left)
      joint.copy(elbow)
      turn.identity()
      if(s<0){
        for(const [q,closed,open] of curl)q.slerpQuaternions(closed,open,grip.support?1-reach:0)
        if(grip.support){
          wrist.lerp(grip.support,1-reach)
          joint.lerp(grip.elbow,1-reach)
          turn.slerp(grip.turn,1-reach)
        }
        wrist.y-=(grip.support?.177:.19)*k
        wrist.z+=(grip.support?.043:.058)*k
        if(!grip.support)wrist.x-=.019*k
        joint.y-=.125*k
        joint.z+=.053*k
      }
      lower.position.subVectors(joint,shoulder).applyQuaternion(inverse)
      hand.position.subVectors(wrist,joint)
      dir.copy(hand.position).normalize()
      fore.setFromUnitVectors(raw,dir)
      lower.quaternion.copy(inverse).multiply(fore)
      sleeve.position.copy(joint)
      sleeve.quaternion.setFromUnitVectors(up,dir)
      sleeve.scale.y=hand.position.length()
      fore.invert()
      hand.position.applyQuaternion(fore)
      hand.quaternion.copy(fore).multiply(turn).multiply(palm)
    }
  }
  const right=arm('R',1),left=arm('L',-1)
  let old,last,oldReach
  return (grip,k,reach)=>{
    if(grip!==old)right(grip,0,0)
    if(grip!==old||k!==last||reach||oldReach)left(grip,k,reach)
    old=grip
    last=k
    oldReach=reach
  }
}

function playerGrip(id,target){
  // Grip depths differ between the supplied models. Arms stay attached to
  // their respective contact points through movement, aiming and recoil.
  const z=({fn509:-.010,deagle:-.018,revolver:.014,ar15:-.004,ak74:-.003,benelli:-.008})[id]||0
  const grip={right:Te(id==='benelli'?.038:.035,-.055,.101+z),left:Te(-.05,-.066,.092+z)}
  if(target){
    const c=Math.cos(.28),s=Math.sin(.28)
    grip.turn=sn().setFromRotationMatrix(new He().makeBasis(Te(s,c,0),Te(-s*c,s*s,-c),Te(-c*c,c*s,s)))
    grip.support=Te(-.088,id==='ak74'?-.003:-.009,.056).add(Te(...target))
    grip.elbow=Te(-.254,-.146,grip.support.z+.197)
    // Reach toward the magazine well before starting the downward pull.
    grip.left.set(-.042,-.085,id==='ak74'?-.080:-.045)
  }
  return grip
}

// Rearward travel in metres. Hit the shoulder immediately on the first
// rendered frame, then settle like a critically damped spring. Aiming braces
// the weapon, and each gun and barrel keep their own recoil multiplier.
export function kickback(kit,age,aim) {
  if(age<0||age>=.38)return 0
  // Keep the first frame visible, then settle before the next automatic shot.
  const t=age*27+(kit.gun.automatic?Math.max(0,age-1/30)*40:0)
  // Limit travel toward the camera independently of angular rise.
  const travel=Math.min(kit.gun.long?.061:.07,.158/(kit.gun.kick*1.35))
  const stroke=travel*kit.kick*(1-aim*.23)
  return stroke*(1+t)*Math.exp(-t)
}

// Alias the release's existing Three constructors. No second engine, assets
// fetched at runtime, or changes to the NPC model/animation paths.
function q0(){
  const T={
    Group:In, Mesh:pt, BufferAttribute:Yt, BufferGeometry:qt, BoxGeometry:Fn, CylinderGeometry:di,
    Texture:Dt, SRGBColorSpace:Ut, DoubleSide:Ft, RepeatWrapping:hi,
    MeshPhongMaterial:Ks, MeshBasicMaterial:Mt
  }
  const scene=new Ma(),camera=new Ht(48,1,.008,5),rig=new In()
  const pivot=new In(),forward=Te(0,0,-1),aimLine=Te()
  pivot.add(rig)
  scene.add(new Ia(0xe1edff,0xb4a39d,2.08),pivot)
  for(const [pos,color,power] of [[[-2,2,-3],0xffdaaa,4.18],[[2,1.1,1],0xb1d8ff,2.86]]){
    const light=new Js(color,power)
    light.position.set(...pos)
    scene.add(light)
  }
  const pose=X0(rig)
  let laser,emitter
  const flash=new jc(0xffc175,0,1.6)
  const flare=muzzleFlash(),bloom=muzzleFlash(true)
  scene.add(bloom)
  // Use the shared sidearm case without modifying it, and a distinct
  // animated hull for loading and ejecting shotgun shells.
  const brass=Eh('9mm'),size=brass.scale.x
  const round=new In()
  for(const [radius,length,offset,color] of [
    [.010,.056,.006,0xa72013],[.0103,.012,-.028,0xa77935],[.011,.002,-.034,0xc19548]
  ]){
    round.add(new pt(new di(radius,radius,length,16).translate(0,offset,0),new Ks({color})))
  }
  round.rotation.x=-Math.PI/2
  const spent=round.clone()
  rig.add(flash,flare,brass,round,spent)
  let generation=0,shellTime,shell,tilt,lastFrame
  let gun,slide,mag,follower,trigger,cylinder,hammer,grip,lastShot,age,current
  async function reset(kit){
    const revision=++generation
    lastShot=-1
    age=-1
    lastFrame=-1
    tilt=0
    shellTime=kit.gun.shellTime
    shell=shellTime?spent:brass
    spent.visible=brass.visible=round.visible=false
    brass.scale.set(size,size*(kit.gun.long?2:1),size)
    const fast=et.cpu||vh==='Fast'
    const key=kit.gun.id+':'+kit.mods.join(',')+':'+vh
    if(key===current)return
    const next=playerModel(kit,T,mh,xh,await prepareGear(kit,T,et.cpu,sourceArchive,fast))
    if(generation!==revision)return disposePlayerModel(next)
    finishWeapon(next,et.cpu)
    if(gun){
      rig.remove(gun)
      disposePlayerModel(gun)
    }
    gun=next
    current=key
    rig.add(gun)
    emitter=gun.getObjectByName('laser')
    if(emitter)laser??=railLaser(scene,camera)
    slide=gun.getObjectByName('Slide')
    mag=gun.getObjectByName('Magazine')
    follower=gun.getObjectByName('Follower')
    trigger=gun.getObjectByName('Trigger')
    cylinder=gun.getObjectByName('Cylinder')
    hammer=gun.getObjectByName('Hammer')
    const {front:tip,bore,support}=gun.userData
    grip=playerGrip(kit.gun.id,support)
    flare.position.set(0,bore,tip-.026)
    flash.position.set(0,bore+.063,tip-.044)
  }
  function update(p,time,aspect,offset){
    // Smooth hand alignment independently of the world FOV. At full aim
    // eliminate residual bob, roll and lateral sway for a true sight picture.
    const a=p.ads*p.ads*(3-2*p.ads), loose=1-a
    const {long,aim,bore}=gun.userData
    const fov=long?52-10*a:48-8*a
    if(camera.aspect!==aspect||Math.abs(camera.fov-fov)>.001){
      camera.aspect=aspect
      camera.fov=fov
      camera.updateProjectionMatrix()
    }
    // Project the world aim point through the separate viewmodel lens.
    // Rotate the whole pose, including sights, hands and muzzle effects.
    const scale=1/camera.projectionMatrix.elements[5]
    pivot.quaternion.setFromUnitVectors(forward,aimLine.set(offset.x*scale,offset.y*scale,-1).normalize())
    // Keep the support hand down between rounds. Each shell comes into
    // view beside the palm, moves to the loading port, and slides forward.
    // On interruption the hand blends back to the fore-end.
    let reload=p.loading?Math.sin(Math.PI*p.loading/playerKit.reload):0
    let k=reload*reload*reload,reach=Math.min(1,reload*2.6)
    let locked=!p.mag&&reload<.3
    if(shellTime){
      const cycle=1-p.loading/shellTime
      const ease=(start,stop)=>{
        const u=Math.min(1,Math.max(0,(cycle-start)/(stop-start)))
        return u*u*(3-2*u)
      }
      const dt=lastFrame<0?0:Math.max(0,time-lastFrame)
      lastFrame=time
      if(p.loading){
        tilt=Math.max(tilt,ease(0,.29))
        const lift=ease(.19,.56),feed=ease(.53,.85),drop=ease(.84,1)
        round.position.set(-.042*(1-lift),-.146+.143*lift+.026*feed,-.058-.084*lift-.069*feed)
        grip.left.copy(round.position).add(Te(-.041,-.051,.101))
        grip.left.y-=.019*feed
        grip.left.z+=.026*feed
        grip.left.lerp(Te(-.083,-.197,.043),drop)
        round.visible=cycle>.2&&cycle<.85
        locked=!p.mag&&cycle<.78
      }else{
        tilt=Math.max(0,tilt-dt/.18)
        round.visible=false
      }
      reload=tilt*.84
      reach=tilt
      k=0
    }
    // Even the longest frame (100 ms) leaves .27 recoil. Ignore an old
    // shot when recreating the weapon after a graphics context reset.
    if(lastShot!==p.shot){
      age=p.kick>.25?time:-1
      lastShot=p.shot
    }
    const dt=time-age
    const run=p.run*loose, bob=p.motion*loose,lower=p.aid.lower
    const kick=p.kick*playerKit.kick
    const x=aspect<1?.058:long?.121:.105
    rig.position.set(
      x*loose+Math.sin(p.step)*.012*bob+p.swayX*loose,
      ((long?-.166:-.129)+Math.sin(time*2.2)*.002+p.swayY)*loose+Math.cos(2*p.step)*.008*bob
        -aim*a-run*.036+reload*.009+kick*.023-lower*.22,
      (long?-.481+.052*a:-.438+.075*a)+kickback(playerKit,dt,a))
    rig.rotation.set(
      .064*loose-run*.29+.12*reload+kick*(long?.105:.19)-lower*.43,
      (long?.145:.185)*loose+.29*run+reload*(long?.29:.62),
      -.059*loose-reload*.83-.19*run+Math.sin(p.step)*.013*bob,'YXZ')
    if(cylinder){
      // Swing the cylinder out to the supporting hand on reload. Spent
      // shells remain in the cylinder until it opens.
      cylinder.position.x=-.044*k
      cylinder.rotation.z=(p.shot-p.kick)*2*Math.PI/playerKit.mag+reload*1.8
      hammer.rotation.x=-p.kick*.15
    }else{
      if(mag)mag.position.set(0,-.177*k,.043*k)
      if(follower)follower.visible=k>.01
      if(slide)slide.position.z=(long?.057:.032)*(locked?1:Math.min(1,p.kick*1.82))
    }
    if(trigger)trigger.position.z=.0035*p.kick
    pose(grip,k,reach)
    laser?.(emitter,De,offset)
    // Temper the apparent diameter through the narrower aiming lens.
    const size=(long?1.18:.68)*(1-.14*a)*(gun.userData.comp?.8:1)
    muzzlePulse(flare,flash,dt,size,26,p.shot*2.4,camera.position)
    muzzleBloom(bloom,flare,false)
    shell.visible=!cylinder&&dt>=0&&dt<.38
    if(shell.visible){
      shell.position.set(.018+dt*1.4,bore+.004+dt*.82-3.7*dt*dt,(long?-.133:-.035)+dt*.53)
      shell.rotation.set(dt*21,dt*19,dt*38)
    }
  }
  return {scene,camera,update,reset,get optic(){return gun.userData.optic}}
}

export function patchView(source){
  const {block,replace,finish}=edit(source)
  const embedded=`
    // Player models adapted for LOCKDOWN. Poses, lighting, sight glass,
    // moving parts and texture compression have been changed.
    // .38 Special Revolver by David Boese, https://creativecommons.org/licenses/by-nc/4.0/
    // https://sketchfab.com/3d-models/38-special-revolver-3246c31648204534a2c6d671fe38452e
    // Dot Sight by KwintenH, https://creativecommons.org/licenses/by/4.0/
    // https://sketchfab.com/3d-models/dot-sight-8d530751bcfb41ce994cb42673ddfff7
    // FIXED JTH Scar Reflex Sight Attachment by Barcelo, https://creativecommons.org/licenses/by/4.0/
    // https://sketchfab.com/3d-models/fixed-jth-scar-reflex-sight-attachment-8100b54fcd7e4314b21e6e6e45cd1a31
    async function sourceArchive(){
      return sourceArchive.files??=await loadGamePack('gear')
    }`
  block('function X0(A){','function incidentPan(',[embedded,prepareGear,suppliedModel,playerModel,mergeWeaponBatches,finishWeapon,disposePlayerModel,X0,playerGrip,kickback,q0,''].join('\n'))
  replace('RA.reset(playerKit)','await RA.reset(playerKit);if(kt!==t)return;')
  return finish()
}
