// Keep the original mall instances before WebGL starts compacting and
// rotating them for the camera. Only scenery receives a mark. In particular
// the hit character, shadows and previous marks can't intercept the ray.
export function bloodSurfaces(objects,{Raycaster=Su}={}) {
  const meshes=objects.filter(o=>o.isMesh&&!o.isSkinnedMesh&&!o.userData.sky&&
    !o.material.userData.sky&&!o.material.alphaTest&&
    (!o.material.transparent||o.material.isMeshPhongMaterial))
    .map(o=>o.isInstancedMesh?Object.assign(Object.create(o),{
      instanceMatrix:o.instanceMatrix.clone(),geometry:o.geometry,count:o.count
    }):o)
  const ray=new Raycaster()
  return (point,dir,range)=>{
    ray.set(point,dir)
    ray.near=.002
    ray.far=range
    const hit=ray.intersectObjects(meshes,false)[0]
    if(!hit)return
    const {object,instanceId,face}=hit
    const matrix=object.matrixWorld.clone()
    if(instanceId!==undefined){
      object.getMatrixAt(instanceId,matrix)
      matrix.premultiply(object.matrixWorld)
    }
    const inverse=matrix.invert()
    const normal=face.normal.clone().transformDirection(inverse.clone().transpose())
    if(normal.dot(dir)>0)normal.negate()
    return {point:hit.point,normal,distance:hit.distance,object,inverse}
  }
}

// Keep the stamp on the receiving face, including narrow posts, shelf
// edges and rotated boxes. Test the footprint in the object's local units.
export function fitBloodMark(hit,along,across,width,height) {
  const {inverse,point,object:{geometry}}=hit
  if(!geometry.boundingBox)geometry.computeBoundingBox()
  const {min,max}=geometry.boundingBox
  const at=point.clone().applyMatrix4(inverse)
  const u=point.clone().addScaledVector(along,width*.5).applyMatrix4(inverse).sub(at)
  const v=point.clone().addScaledVector(across,height*.5).applyMatrix4(inverse).sub(at)
  let fit=1
  for(const axis of ['x','y','z']){
    const extent=Math.abs(u[axis])+Math.abs(v[axis])
    if(extent<1e-6)continue
    fit=Math.min(fit,(max[axis]-at[axis])/extent,(at[axis]-min[axis])/extent)
  }
  return Math.max(0,fit)
}

// Draw once during loading, away from the first shot. Only the canvas
// pixels persist across deployments. GPU resources belong to each scene.
export function bloodCanvas(kind,variant=0,amount=1) {
  const image=document.createElement('canvas')
  const pool=kind==='pool',mist=kind==='mist',spray=kind==='spray'
  const size=pool?512:256
  image.width=image.height=size
  const ctx=image.getContext('2d')
  ctx.scale(size/256,size/256)
  let seed=173+variant*397
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const turn=Math.PI*2
  function bead(x,y,r,length,angle,color,opacity){
    ctx.fillStyle=color
    ctx.globalAlpha=opacity
    ctx.beginPath()
    ctx.ellipse(x,y,length,r,angle,0,turn)
    ctx.fill()
  }
  if(kind==='run'){
    // Local +X points down the face. Vary the length and spacing of
    // rivulets independently from the direction of the impact spray.
    for(let i=0;i<8*amount;i++){
      const y=128+(rand()-.5)*153,end=166+rand()**1.8*82
      const r=.6+rand()**2*2.3
      ctx.globalAlpha=.59+rand()*.33
      ctx.strokeStyle='#660413'
      ctx.lineWidth=r*1.45
      ctx.beginPath()
      ctx.moveTo(126,y)
      ctx.bezierCurveTo(144,y+rand()*5-2,158,y-2,end,y)
      ctx.stroke()
      bead(end,y,r*1.4,r*.7,0,'#570411',.92)
    }
  }else if(kind==='smear'){
    for(let i=0;i<108;i++){
      const y=(rand()+rand()-1)*100,x=114+rand()*28
      const length=(62+rand()*48)*(1-Math.abs(y)*.004),r=.3+rand()**3*7
      bead(x,y+128,r,length,y*.0006,'#800610',.05+rand()*.37)
    }
  }else if(mist){
    const haze=ctx.createRadialGradient(128,128,0,128,128,108)
    haze.addColorStop(0,'#8e0912c0')
    haze.addColorStop(.45,'#8b071458')
    haze.addColorStop(1,'#64081500')
    bead(128,128,108,108,0,haze,1)
    for(let i=0;i<590;i++){
      const angle=rand()*turn,d=rand()**.78
      const r=i<70?(7+rand()*20)*(1-.6*d):.4+rand()**3*2.2
      bead(128+Math.cos(angle)*d*109,128+Math.sin(angle)*d*105,
        r,r*1.3,angle,'#740511',i<70?.08+rand()*.17:.32+rand()*.64)
    }
  }else{
    // Distort a continuous wet centre at several scales. A thin, broken
    // meniscus catches the light, with darker liquid just inside the rim.
    const field=Float32Array.from({length:4096},()=>rand()-.5)
    function noise(x,y){
      const i=Math.floor(x),j=Math.floor(y)
      const a=x-i,b=y-j,k=i+64*j
      return (field[k&4095]*(1-a)+field[(k+1)&4095]*a)*(1-b)+
        (field[(k+64)&4095]*(1-a)+field[(k+65)&4095]*a)*b
    }
    const pixels=ctx.createImageData(size,size),rgba=pixels.data
    const radius=pool?92:spray?32*Math.sqrt(amount):53
    for(let row=0,k=0;row<size;row++)for(let col=0;col<size;col++,k+=4){
      const x=col*256/size-128,y=row*256/size-128
      if(x*x+y*y>radius*radius*4)continue
      const coarse=noise(x/34,y/34),grain=noise(x*.83,y*.83)
      const rough=coarse*.41+noise(x/12,y/12)*.2+noise(x/4,y/4)*.065+grain*.029
      const d=Math.sqrt(x*x+y*y)/radius+rough*(pool?1:2.15)
      if(d>1.065)continue
      const light=noise(x/19,y/5)*.5+grain*.3
      const gleam=Math.max(0,light-.12)*(d>.92?310:83)
      const rim=Math.max(0,1-Math.abs(d-.959)*29)
      const red=88+28*d+25*coarse+13*light+7*grain
      rgba[k]=red+gleam+rim*24
      rgba[k+1]=2+gleam+rim*4
      rgba[k+2]=13+light*10+gleam+rim*6
      rgba[k+3]=Math.min(1,(1.065-d)*14)*(pool?244:226)
    }
    ctx.putImageData(pixels,0,0)
    if(pool){
      // Broken reflections of the overhead lights on the wet surface.
      for(let i=0;i<24;i++){
        const x=128+(rand()-.5)*122,y=128+(rand()-.5)*116
        for(let j=0;j<6;j++){
          const r=.22+rand()**3*1.1
          bead(x+rand()*5,y+rand()*2,r,1.6*r,0,'#ffe9df',.09+rand()**2*.58)
        }
      }
    }
    // Jets break into elongated drops along local +X. Small satellites
    // around the pool run into its perimeter instead of making a circle.
    for(let i=0;i<(pool?155:spray?592*amount:64);i++){
      const angle=rand()*turn
      const d=pool?77+rand()*43:18+rand()**1.4*100
      const r=.35+rand()**4*(pool?3.2:spray?2.8:6)*(1.3-d/150)
      const x=Math.cos(angle)*d,y=Math.sin(angle)*d
      const bias=spray&&i%3!==0
      const stretch=bias?1+rand()**2*3:1+rand()*.6
      bead(128+(bias?Math.abs(x):x),128+y*(bias?.6:1),r,r*stretch,
        bias?Math.atan2(y*.6,Math.abs(x)):angle,rand()<.6?'#620511':'#910711',.48+rand()*.52)
    }
    if(spray){
      for(let i=0;i<44*amount;i++){
        const a=(rand()-.5)*(i%3?1.6:turn),length=24+rand()**2*84
        const w=.55+rand()**2*3.1,offset=(rand()-.5)*32
        for(let j=0;j<23;j++){
          const t=rand(),x=length*t,y=offset+(rand()-.5)*t*8
          const r=w*(1-.78*t)
          bead(128+x*Math.cos(a)-y*Math.sin(a),128+x*Math.sin(a)+y*Math.cos(a),
            r,r*(1+rand()*2),a,'#720610',.28+rand()*.51)
        }
      }
    }
  }
  return image
}

export function bloodTexture(kind,variant,amount=1) {
  const map=new Jc(bloodTexture.images.get(kind+variant+':'+amount))
  map.colorSpace=Ut
  return map
}

// Separate bounded pools keep automatic fire from clearing the floor.
export function bloodEffects(s,{Group=In,PlaneGeometry=Rn,MeshBasicMaterial=Mt,Mesh=pt}={},texture=bloodTexture) {
  let group,plane,serial=0,amount=1
  if(texture===bloodTexture&&!bloodTexture.images){
    const images=bloodTexture.images=new Map()
    for(const kind of ['spray','run','pool','trail','mist','smear']){
      const count=['spray','run','pool'].includes(kind)?3:1
      for(let i=0;i<count;i++){
        for(const scale of kind==='spray'||kind==='run'?[1,.5,.25]:[1])
          images.set(kind+i+':'+scale,bloodCanvas(kind,i,scale))
      }
    }
  }
  const maps=new Map(),wounds=new Map()
  const pools={mist:[],trail:[],drip:[],spray:[],run:[],pool:[]}
  function setMap(mesh){
    const {kind,variant}=mesh.userData
    const scale=kind==='spray'||kind==='run'?amount:1
    const key=kind+variant+':'+scale
    if(!maps.has(key))maps.set(key,texture(kind,variant,scale))
    mesh.material.map=maps.get(key)
  }
  // Use the original dimensions every time, so changing the slider back
  // and forth preserves the age and the exact full-size footprint.
  function footprint(mesh,age){
    const {width,height,kind}=mesh.userData
    const factor=Math.sqrt(amount)
    if(kind==='pool'){
      const spread=1-(1-Math.min(1,age/5))**3
      mesh.scale.set(width*(.12+.88*spread)*factor,width*(.09+.69*spread)*factor,1)
    }else if(kind==='smear'){
      mesh.scale.set(width,height*amount,1)
    }else mesh.scale.set(width*factor,height*factor,1)
    mesh.updateMatrixWorld()
  }
  function syncLevel(){
    const next=(s.settings?.bloodLevel??2)/2
    if(next===amount)return
    amount=next
    if(!group)return
    group.visible=amount!==0
    if(!group.visible)return
    for(const mesh of group.children){
      if(mesh.name==='spray'||mesh.name==='run')setMap(mesh)
      if(mesh.name==='pool'||mesh.name==='trail')footprint(mesh,s.timer-mesh.userData.time)
    }
  }
  function acquire(type,limit,kind=type){
    if(!group){
      group=new Group()
      plane=new PlaneGeometry(1,1)
      const scene=s.lot?.dynamics||s.scene
      scene.add(group)
      s.effects.push(group)
    }
    const pool=pools[type]
    let mesh=pool.length<limit?null:pool.shift()
    const variant=kind==='spray'||kind==='pool'||kind==='run'?serial%3:0
    if(!mesh){
      mesh=new Mesh(plane,new MeshBasicMaterial({transparent:true,depthWrite:false,toneMapped:false}))
      mesh.name=type
      group.add(mesh)
    }
    pool.push(mesh)
    mesh.visible=true
    if(mesh.userData.run)mesh.userData.run.visible=false
    mesh.userData={time:s.timer,kind,variant}
    setMap(mesh)
    mesh.material.opacity=1
    return mesh
  }
  function cast(point,dir,range){
    return s.space.bloodRay?.(point,dir,range)
  }
  function surfaceMark(hit,type,along,width,height){
    const {point,normal,distance,object}=hit
    const across=normal.clone().cross(along)
    const fit=fitBloodMark(hit,along,across,width,height)
    if(fit<.025)return
    const mesh=acquire(type,24)
    mesh.position.copy(point).addScaledVector(normal,.004)
    mesh.quaternion.setFromRotationMatrix(mesh.matrix.makeBasis(along,across,normal))
    if(type==='run')mesh.userData.length=width*fit
    mesh.scale.set(type==='run'?.01:width*fit,height*fit,1)
    mesh.material.opacity=Math.max(.55,1-distance*.05)
    // Restaurant doors can swing after the shot. Store the contact in
    // hinge space while keeping the decal in the shared effects group.
    if(s.lot?.doors?.includes(object.parent)){
      const hinge=object.parent
      mesh.userData.hinge=hinge
      mesh.userData.local=hinge.worldToLocal(mesh.position.clone())
      mesh.userData.rotation=hinge.quaternion.clone().invert().multiply(mesh.quaternion)
    }
    mesh.updateMatrixWorld()
    return mesh
  }
  function stain(hit,dir){
    const {normal,distance}=hit
    // The strike is at UV (.5,.5). Use the component of the shot parallel
    // to the face for the long axis, with gravity breaking a head-on tie.
    const along=dir.clone().projectOnPlane(normal)
    if(along.lengthSq()<.003){
      along.set(0,-1,0).projectOnPlane(normal)
      if(along.lengthSq()<.003)along.set(1,0,0).projectOnPlane(normal)
    }
    along.normalize()
    const height=.79+Math.min(.52,distance*.14)
    const width=height/Math.max(.39,Math.abs(dir.dot(normal)))
    const spray=surfaceMark(hit,'spray',along,width,height)
    if(spray&&Math.abs(normal.y)<.35){
      const down=normal.clone().set(0,-1,0).projectOnPlane(normal).normalize()
      spray.userData.run=surfaceMark(hit,'run',down,height*(.68+.11*Math.sin(serial*2)),height*.26)
    }
  }
  function project(point,dir){
    const hit=cast(point,dir,10)
    if(hit){stain(hit,dir);return}
    // In open space the spray falls forward onto the ground.
    const falling=dir.clone()
    falling.y-=.82
    falling.normalize()
    const landing=cast(point,falling,4)
    if(landing&&landing.normal.y>.6)stain(landing,falling)
  }
  function ground(actor,p){
    const floor=s.space.surface?.(p.x,p.z,actor.y)??actor.y
    if(Math.abs(floor-actor.y)>.3)return
    return floor
  }
  function mark(p,floor,angle,width,height,kind='trail'){
    const mesh=kind==='pool'?acquire('pool',10):acquire('trail',22,kind)
    mesh.position.set(p.x,floor+.006,p.z)
    mesh.rotation.set(-Math.PI/2,0,angle)
    Object.assign(mesh.userData,{width,height})
    footprint(mesh,0)
  }
  function location(actor){
    const injury=wounds.get(actor)
    if(injury?.bone)return injury.bone.localToWorld(injury.offset.clone())
    const body=actor.ragdoll?.points
    return body?.Spine2?.p||body?.Hips?.p||actor
  }
  function trace(actor,impact){
    const {x,z,lastDrip}=actor
    const moved=lastDrip&&Math.hypot(lastDrip.x-x,lastDrip.z-z)>.65
    if(!impact){
      const injury=wounds.get(actor)
      if(!actor.bleed||actor.ragdoll||!injury.drips)return
      const interval=(moved?.75:3.4)/amount
      if(lastDrip&&s.timer-lastDrip.time<interval)return
      injury.drips--
    }
    const p=impact||location(actor)
    actor.lastDrip={x,z,time:s.timer}
    const floor=ground(actor,p)
    if(floor==null)return
    const angle=moved?Math.atan2(lastDrip.z-z,x-lastDrip.x):serial*2.4
    if(!impact&&wounds.get(actor)?.bone){
      const drip=acquire('drip',4,'trail')
      Object.assign(drip.userData,{p,floor,angle})
    }else{
      mark(p,floor,angle,impact?.23:moved?.32:.21,.16)
    }
  }
  function settle(actor,injury){
    const body=actor.ragdoll
    if(!body||body.time<.32||injury.pooled)return
    const p=location(actor),floor=ground(actor,p)
    if(floor==null||(p.y>floor+.48&&body.time<1.35))return
    const last=injury.last
    if(!last||Math.hypot(p.x-last.x,p.z-last.z)>.095){
      // Connect successive positions only while the wound scrapes the ground.
      if(last){
        const dx=p.x-last.x,dz=p.z-last.z,d=Math.hypot(dx,dz)
        if(d<.65)mark({x:(last.x+p.x)/2,z:(last.z+p.z)/2},floor,
          Math.atan2(-dz,dx),d*2+.23,.32,'smear')
      }
      injury.last={x:p.x,z:p.z}
    }
    if(body.time<1.12)return
    injury.pooled=true
    // The movement surface interpolates steps. Find the rendered tread
    // below the wound and limit the spread at the edge of a platform.
    const down=s.camera.position.clone().set(0,-1,0)
    const origin=down.clone().set(p.x,Math.max(floor+.2,p.y+.06),p.z)
    const support=cast(origin,down,origin.y-floor+.35)
    if(s.space.bloodRay&&(!support||support.normal.y<.98))return
    const angle=++serial*2.4
    let width=1.9+.19*Math.sin(serial*1.3)
    if(support){
      const along=down.clone().set(Math.cos(angle),0,-Math.sin(angle))
      const across=support.normal.clone().cross(along)
      width*=fitBloodMark(support,along,across,width,width*.78)
    }
    if(width<.12)return
    mark(p,support?.point.y??floor,angle,width,width*.78,'pool')
  }
  function face(mesh,angle){
    mesh.quaternion.copy(s.camera.quaternion)
    mesh.rotateZ(angle)
    mesh.updateMatrixWorld()
  }
  function plume(mesh,age){
    const {point,dir,angle,side}=mesh.userData
    const t=age/.36,spread=1-(1-t)**3
    const size=(.23+.59*spread)*Math.sqrt(amount)
    const drift=spread*side*.14
    mesh.position.copy(point).addScaledVector(dir,-.025-.19*spread)
    mesh.position.x+=dir.z*drift
    mesh.position.z-=dir.x*drift
    mesh.position.y+=age*(side===1?.33:-.24)-age*age*.63
    mesh.scale.set(size,size*.81,1)
    mesh.material.opacity=(1-t*t)*.94
    face(mesh,angle+side*t*.32)
  }
  function hit(actor,point,dir){
    syncLevel()
    if(!amount||actor.ragdoll||actor.state==='down')return
    // A fresh shot can move the source of a trail, but cannot replenish
    // it or restart pooling. Keep the budget independent of the slider.
    let injury=wounds.get(actor)
    if(!injury){
      injury={impacts:4,drips:8}
      wounds.set(actor,injury)
      trace(actor,point||actor)
    }
    if(!injury.impacts||!point||!dir)return
    injury.impacts--
    serial++
    project(point,dir)
    // The skeleton continues to animate after a fatal hit. The joint
    // carries the wound into the fall, even if the actor's HP is zero.
    if(actor===s.p)return
    const probe=point.clone()
    let best=Infinity
    for(const bone of actor.model?.skeleton?.bones||[]){
      const distance=probe.setFromMatrixPosition(bone.matrixWorld).distanceToSquared(point)
      if(distance<best){best=distance;injury.bone=bone}
    }
    if(injury.bone)injury.offset=injury.bone.worldToLocal(point.clone())
    for(const side of [-1,1]){
      const mesh=acquire('mist',6)
      Object.assign(mesh.userData,{point,dir,angle:serial*2.4+side,side})
      plume(mesh,0)
    }
  }
  function update(){
    syncLevel()
    if(!amount)return
    for(const [actor,injury] of wounds){
      trace(actor)
      settle(actor,injury)
    }
    if(!group)return
    for(const mesh of group.children){
      if(!mesh.visible)continue
      const {time,p,floor,angle,width,hinge,local,rotation}=mesh.userData
      const age=s.timer-time
      if(mesh.name==='trail'){
        if(age>=25)mesh.visible=false
        else if(age>20)mesh.material.opacity=(25-age)/5
      }else if(mesh.name==='mist'){
        if(age>=.36)mesh.visible=false
        else plume(mesh,age)
      }else if(mesh.name==='drip'){
        mesh.position.copy(p)
        mesh.position.y-=4.9*age*age
        if(mesh.position.y<=floor){
          mesh.visible=false
          mark(p,floor,angle,.23,.17)
          continue
        }
        mesh.scale.set(.05,.075+age*.05,1)
        face(mesh,0)
      }else if(mesh.name==='pool'&&mesh.scale.x<width*Math.sqrt(amount)){
        footprint(mesh,age)
      }else if(mesh.name==='run'&&mesh.scale.x<mesh.userData.length){
        mesh.scale.x=mesh.userData.length*(.06+.94*Math.min(1,age/2.4)**.7)
        mesh.updateMatrixWorld()
      }
      if(hinge){
        mesh.position.copy(local).applyMatrix4(hinge.matrixWorld)
        mesh.quaternion.multiplyQuaternions(hinge.quaternion,rotation)
        mesh.updateMatrixWorld()
      }
    }
  }
  function dispose(){
    group?.removeFromParent()
    plane?.dispose()
    for(const mesh of group?.children||[])mesh.material.dispose()
    for(const map of maps.values())map.dispose()
    wounds.clear()
  }
  return {hit,update,dispose}
}
