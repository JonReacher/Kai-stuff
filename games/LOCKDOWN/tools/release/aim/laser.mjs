// The sight ray and the rail attachment live in two different camera spaces.
// Draw a textured ribbon between their projections behind the weapon, where
// the slide, barrel and hands can occlude it on both rendering paths.
export function laserTrace(session,dir,probe) {
  const {camera,space,actors,raycaster}=session
  const eye=camera.position
  let range=space.ray(eye.x,eye.y,eye.z,dir.x,dir.y,dir.z,160,true)
  raycaster.set(eye,dir)
  for(const actor of actors){
    if(!actor.root.visible||actor.state==='down')continue
    probe.set(actor.x,actor.y+actor.height*.5,actor.z)
    if(raycaster.ray.distanceSqToPoint(probe)>1.8||eye.distanceTo(probe)>range+1.5)continue
    const hit=raycaster.intersectObject(actor.model,false)[0]
    if(hit&&hit.distance<range)range=hit.distance
  }
  return range
}

export function railLaser(scene,camera) {
  const origin=Te(),direction=Te(),probe=Te()
  function sprite(spot){
    const image=document.createElement('canvas')
    image.width=image.height=128
    const ctx=image.getContext('2d')
    const light=spot?ctx.createRadialGradient(64,64,0,64,64,64):ctx.createLinearGradient(0,0,0,128)
    if(spot){
      for(const [t,color] of [[0,'#fff7e8'],[.11,'#ffcdc4'],[.19,'#ff2821'],[.29,'#ff1009bf'],[.56,'#ff171757'],[1,'#ff0a0000']])
        light.addColorStop(t,color)
    }else{
      for(const side of [-1,1]){
        for(const [t,color] of [[0,'#ff6351'],[.07,'#ff1808f8'],[.13,'#ff130cb3'],[.3,'#ff241542'],[.5,'#ff150000']])
          light.addColorStop(.5+side*t,color)
      }
    }
    ctx.fillStyle=light
    ctx.fillRect(0,0,128,128)
    if(!spot){
      // A bright source and much fainter scattered light near the target.
      const fade=ctx.createLinearGradient(0,0,128,0)
      fade.addColorStop(0,'#fff')
      fade.addColorStop(.76,'#ffffffaf')
      fade.addColorStop(1,'#ffffff54')
      ctx.globalCompositeOperation='destination-in'
      ctx.fillStyle=fade
      ctx.fillRect(0,0,128,128)
    }
    const map=new Jc(image)
    map.colorSpace=Ut
    const mesh=new pt(new Rn(1,1),new Mt({map,transparent:true,depthWrite:false,toneMapped:false,fog:false}))
    mesh.name=spot?'Laser spot':'Laser beam'
    mesh.visible=false
    scene.add(mesh)
    return mesh
  }
  const beam=sprite(false),spot=sprite(true)
  return function update(emitter,s,aim){
    const p=s.p
    const power=emitter&&!p.loading&&!p.aid.active?Math.max(0,1-1.8*p.run)*(1-.88*p.kick):0
    beam.visible=spot.visible=false
    if(!power)return
    // Centre of the front lens of the common laser mesh, in its local frame.
    emitter.localToWorld(origin.set(-.02654,.03485,-.12133))
    if(origin.z>=-.01)return
    const range=laserTrace(s,aimDirection(s,direction),probe)
    const depth=1.3,scale=depth/camera.projectionMatrix.elements[5]
    const x=aim.x*scale,y=aim.y*scale
    const u=-origin.x*depth/origin.z,v=-origin.y*depth/origin.z
    const dx=x-u,dy=y-v
    beam.position.set((x+u)*.5,(y+v)*.5,-depth)
    beam.rotation.z=Math.atan2(dy,dx)
    beam.scale.set(Math.hypot(dx,dy),.025*scale,1)
    beam.material.opacity=power*(.93-.32*p.ads)
    beam.visible=true
    if(range<160){
      spot.position.set(x,y,-depth)
      spot.scale.setScalar(scale*(.04+.052/(1+.17*range)))
      spot.material.opacity=power*Math.max(.42,1-range/120)
      spot.visible=true
    }
  }
}
