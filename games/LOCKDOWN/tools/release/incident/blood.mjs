// The same small, bounded group is drawn by WebGL and both CPU paths.
// Keep it out of the collision world and the static scenery cache.
export function bloodEffects(s,{Group=In,SphereGeometry=Ar,MeshBasicMaterial=Mt,Mesh=pt}={}) {
  let group,geometry,material,woundBone,woundOffset,cursor=0
  const flight=.42
  function drop(x,y,z,radius,dx=0,dy=0,dz=0) {
    if(!group){
      group=new Group()
      geometry=new SphereGeometry(1,7,4)
      material=new MeshBasicMaterial({color:0xae2026})
      const scene=s.lot?.dynamics||s.scene
      scene.add(group)
      s.effects.push(group)
    }
    let mesh=group.children[cursor]
    if(!mesh){mesh=new Mesh(geometry,material);group.add(mesh)}
    cursor=(cursor+1)%32
    mesh.visible=true
    mesh.userData={time:s.timer,x,y,z,radius,dx,dy,dz}
    mesh.position.set(x,y,z)
    mesh.rotation.y=cursor*2.4
    mesh.scale.set(radius,dy?radius:.003,radius*.76)
    mesh.updateMatrixWorld()
  }
  function trace(actor,impact=false,dir) {
    const {x,y,z,lastDrip}=actor
    if(!impact){
      if(!actor.bleed)return
      const moved=!lastDrip||Math.hypot(lastDrip.x-x,lastDrip.z-z)>.75
      if(lastDrip&&s.timer-lastDrip.time<(moved ? .9 : 4))return
      if(actor===s.enemy&&woundBone){
        const p=woundBone.localToWorld(woundOffset.clone())
        drop(p.x,p.y,p.z,.024,(p.x-x)*2,.08,(p.z-z)*2)
      }
    }
    actor.lastDrip={x,z,time:s.timer}
    // Put the impact on the visible side of the shooter's feet.
    const angle=dir?Math.atan2(-dir.z,-dir.x):cursor*2.4
    for(const [distance,offset,size] of [[.21,0,.102],[.31,.28,.04],[.36,-.16,.022]]){
      const u=x+Math.cos(angle+offset)*distance,v=z+Math.sin(angle+offset)*distance
      const floor=s.space.surface?.(u,v,y)??y
      if(Math.abs(floor-y)<.2)drop(u,floor+.006,v,impact?size:size*.62)
    }
  }
  function hit(actor,point,dir) {
    trace(actor,true,dir)
    if(!point)return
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
    // Fan out past the silhouette and stay visible through the muzzle flash.
    for(let i=0;i<7;i++){
      const side=(i-3)*.59
      drop(point.x,point.y,point.z,.029+(i%3)*.008,
        -dir.x*.85+dir.z*side,.24+(i*3%7)*.24,-dir.z*.85-dir.x*side)
    }
  }
  function update() {
    if(!group)return
    trace(s.p)
    if(s.enemy)trace(s.enemy)
    for(const mesh of group.children){
      if(!mesh.visible)continue
      const {time,x,y,z,radius,dx,dy,dz}=mesh.userData
      const age=s.timer-time
      if(age>=(dy?flight:20)){mesh.visible=false;continue}
      if(dy){
        mesh.position.set(x+dx*age,y+dy*age-4.9*age*age,z+dz*age)
        mesh.scale.setScalar(radius*Math.min(1,(flight-age)/.24))
      }else if(age>16){
        const r=radius*(20-age)/4
        mesh.scale.set(r,.003,r*.76)
      }else continue
      mesh.updateMatrixWorld()
    }
  }
  function dispose() {
    group?.removeFromParent()
    geometry?.dispose()
    material?.dispose()
  }
  return {hit,update,dispose}
}
