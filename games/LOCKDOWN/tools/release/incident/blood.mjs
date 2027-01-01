// The same small, bounded group is drawn by WebGL and both CPU paths.
// Keep it out of the collision world and the static scenery cache.
export function bloodEffects(s,{Group=In,SphereGeometry=Ar,MeshBasicMaterial=Mt,Mesh=pt}={}) {
  let group,geometry,material,cursor=0
  function drop(x,y,z,radius,dx=0,dy=0,dz=0) {
    if(!group){
      group=new Group()
      geometry=new SphereGeometry(1,7,4)
      material=new MeshBasicMaterial({color:0x89181a})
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
  function trace(actor,impact=false) {
    const {x,y,z,lastDrip}=actor
    if(!impact){
      if(!actor.bleed)return
      const moved=!lastDrip||Math.hypot(lastDrip.x-x,lastDrip.z-z)>.75
      if(lastDrip&&s.timer-lastDrip.time<(moved?1.1:7))return
    }
    actor.lastDrip={x,z,time:s.timer}
    const angle=cursor*2.4
    for(const [distance,size] of [[.16,impact?.074:.045],[.23,.023],[.28,.013]]){
      const u=x+Math.cos(angle+distance*3)*distance,v=z+Math.sin(angle+distance*3)*distance
      const floor=s.space.surface?.(u,v,y)??y
      if(Math.abs(floor-y)<.2)drop(u,floor+.006,v,size)
    }
  }
  function hit(actor,point,dir) {
    trace(actor,true)
    if(!point)return
    // A short scatter at the actual contact point, once per shell.
    for(let i=0;i<5;i++){
      const side=(i-2)*.38
      drop(point.x,point.y,point.z,.014+i*.002,
        -dir.x*.85+dir.z*side,.16+(i*3%5)*.18,-dir.z*.85-dir.x*side)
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
      if(age>=(dy?.28:20)){mesh.visible=false;continue}
      if(dy){
        mesh.position.set(x+dx*age,y+dy*age-4.9*age*age,z+dz*age)
        mesh.scale.setScalar(radius*(1-age/.28))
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
