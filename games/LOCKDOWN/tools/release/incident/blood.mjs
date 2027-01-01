// Seed the artwork independently of the simulation. The two textures are
// made once per scene, then reused for every shot and every trail mark.
export function bloodTexture(mist) {
  const image=document.createElement('canvas')
  image.width=image.height=256
  const ctx=image.getContext('2d')
  let seed=173
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  function dab(x,y,r,soft,alpha){
    ctx.globalAlpha=alpha
    if(soft){
      const grad=ctx.createRadialGradient(x,y,0,x,y,r)
      grad.addColorStop(0,'#95131b')
      grad.addColorStop(.45,'#840f19af')
      grad.addColorStop(1,'#64081500')
      ctx.fillStyle=grad
    }else ctx.fillStyle=random()<.5?'#690a13':'#87121a'
    ctx.beginPath()
    ctx.arc(x,y,r,0,Math.PI*2)
    ctx.fill()
  }
  if(mist)dab(128,128,93,true,.6)
  // Overlap irregular, softly feathered lobes with a fringe of fine mist.
  // On the ground the same distribution produces a denser, broken edge.
  for(let i=0;i<(mist?620:155);i++){
    const angle=random()*Math.PI*2
    const d=random()**.83
    const x=128+Math.cos(angle)*d*107,y=128+Math.sin(angle)*d*103
    const soft=mist&&i<96
    const r=soft?(9+random()*28)*(1-.7*d):mist?.45+random()*1.6:
      .8+random()*(d<.36?35:7)*(1-d*.8)
    dab(x,y,r,soft,soft?.12+.21*(1-d):.42+random()*.57)
  }
  const map=new Jc(image)
  map.colorSpace=Ut
  return map
}

// A short-lived cloud, small joint drips and persistent ground marks have
// separate bounded pools, so a burst can't evict every previous footprint.
export function bloodEffects(s,{Group=In,PlaneGeometry=Rn,MeshBasicMaterial=Mt,Mesh=pt}={},texture=bloodTexture) {
  let group,plane,woundBone,woundOffset,serial=0
  const maps=[],pools={mist:[],trail:[],drip:[]}
  function acquire(type,limit){
    if(!group){
      group=new Group()
      plane=new PlaneGeometry(1,1)
      const scene=s.lot?.dynamics||s.scene
      scene.add(group)
      s.effects.push(group)
    }
    const pool=pools[type]
    let mesh=pool.length<limit?null:pool.shift()
    if(!mesh){
      const mist=type==='mist'
      const map=maps[+mist]??=texture(mist)
      mesh=new Mesh(plane,new MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false}))
      mesh.name=type
      group.add(mesh)
    }
    pool.push(mesh)
    mesh.visible=true
    mesh.userData={time:s.timer}
    mesh.material.opacity=1
    return mesh
  }
  function trace(actor,impact=false,dir){
    const {x,y,z,lastDrip}=actor
    if(!impact){
      if(!actor.bleed)return
      const moved=!lastDrip||Math.hypot(lastDrip.x-x,lastDrip.z-z)>.65
      if(lastDrip&&s.timer-lastDrip.time<(moved?.75:3.4))return
      if(actor===s.enemy&&woundBone){
        const p=woundBone.localToWorld(woundOffset.clone())
        const drip=acquire('drip',4)
        Object.assign(drip.userData,{p,floor:y})
      }
    }
    actor.lastDrip={x,z,time:s.timer}
    const angle=dir?Math.atan2(-dir.z,-dir.x):serial*2.4
    const u=x+Math.cos(angle)*.22,v=z+Math.sin(angle)*.22
    const floor=s.space.surface?.(u,v,y)??y
    if(Math.abs(floor-y)>.2)return
    const mesh=acquire('trail',22)
    mesh.position.set(u,floor+.006,v)
    mesh.rotation.set(-Math.PI/2,0,++serial*2.4)
    const size=impact?.68:.26
    mesh.scale.set(size,size*.76,1)
    mesh.updateMatrixWorld()
  }
  function face(mesh,angle){
    mesh.quaternion.copy(s.camera.quaternion)
    mesh.rotateZ(angle)
    mesh.updateMatrixWorld()
  }
  function plume(mesh,age){
    const {point,dir,angle,side}=mesh.userData
    const t=age/.36,spread=1-(1-t)**3
    const size=(.23+.59*spread)*(side===1?1:.7)
    // Push toward the entry side, curl away from the contact and disperse.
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
    trace(actor,true,dir)
    if(!point||!dir)return
    // Anchor later drips to the nearest joint as the shooter moves or ducks.
    if(actor===s.enemy&&actor.hp&&actor.model?.skeleton){
      const probe=point.clone()
      let best=Infinity
      for(const bone of actor.model.skeleton.bones){
        const distance=probe.setFromMatrixPosition(bone.matrixWorld).distanceToSquared(point)
        if(distance<best){best=distance;woundBone=bone}
      }
      if(woundBone)woundOffset=woundBone.worldToLocal(point.clone())
    }
    for(const side of [-1,1]){
      const mesh=acquire('mist',6)
      Object.assign(mesh.userData,{point,dir,angle:serial*2.4+side,side})
      plume(mesh,0)
    }
  }
  function update(){
    if(!group)return
    trace(s.p)
    if(s.enemy)trace(s.enemy)
    for(const mesh of group.children){
      if(!mesh.visible)continue
      const {time,p,floor}=mesh.userData
      const age=s.timer-time
      if(mesh.name==='trail'){
        if(age>=25)mesh.visible=false
        else if(age>20)mesh.material.opacity=(25-age)/5
      }else if(mesh.name==='mist'){
        if(age>=.36)mesh.visible=false
        else plume(mesh,age)
      }else{
        mesh.position.copy(p)
        mesh.position.y-=4.9*age*age
        if(mesh.position.y<=floor){mesh.visible=false;continue}
        mesh.scale.set(.05,.075+age*.05,1)
        face(mesh,0)
      }
    }
  }
  function dispose(){
    group?.removeFromParent()
    plane?.dispose()
    for(const mesh of group?.children||[])mesh.material.dispose()
    for(const map of maps)map?.dispose()
  }
  return {hit,update,dispose}
}
