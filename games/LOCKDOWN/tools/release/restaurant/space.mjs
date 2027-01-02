import {edit} from '../laptop/edit.mjs'

// Su is Three's Raycaster in the pinned release. Keep a separate ray for
// scenery so the normal weapon ray can still be used by the session.
export function restaurantSpace(lot,Raycaster=Su,room=null) {
  const {minX,maxX,minZ,maxZ}= {minX:-28,maxX:8,minZ:-26,maxZ:33}
  const scale=24, width=(maxX-minX)*scale, height=(maxZ-minZ)*scale
  const cells=new Uint8Array(width*height)
  const X=x=>(x-minX)*scale, Z=z=>(z-minZ)*scale
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v))
  const sceneMeshes=[], opaque=[], moving=new Set(), raycaster=new Raycaster()
  lot.scene.updateMatrixWorld(true)

  // This map is single-storey. Project the occupied height band of the
  // supplied meshes into a grid once, including parked cars and furniture.
  // Store the two walkable surfaces separately from obstacles and glazing.
  const xs=[0,0,0], zs=[0,0,0]
  function raster(mesh) {
    const {attributes,index}=mesh.geometry
    const v=attributes.position, m=mesh.matrixWorld.elements
    for(let i=0;i<(index?.count??v.count);i+=3){
      let bottom=Infinity,top=-Infinity
      for(let j=0;j<3;j++){
        const k=index?index.getX(i+j):i+j
        const x=v.getX(k),y=v.getY(k),z=v.getZ(k)
        xs[j]=X(m[0]*x+m[4]*y+m[8]*z+m[12])
        zs[j]=Z(m[2]*x+m[6]*y+m[10]*z+m[14])
        const h=m[1]*x+m[5]*y+m[9]*z+m[13]
        bottom=Math.min(bottom,h)
        top=Math.max(top,h)
      }
      if(bottom>=1.74 || top<-.25)continue
      let value=mesh.userData.glass?4:3
      if(top<.04){
        if(bottom<-.01 || top-bottom>.02)continue
        value=mesh.userData.materialId===22?2:1
      }
      // Include zero-thickness projections, e.g. a vertical pane.
      const z0=Math.max(0,Math.floor(Math.min(...zs)))
      const z1=Math.min(height-1,Math.floor(Math.max(...zs)))
      for(let row=z0;row<=z1;row++){
        let left=width,right=-1
        for(let j=0,k=2;j<3;k=j++){
          const a=zs[j],b=zs[k]
          if(Math.max(a,b)<row || Math.min(a,b)>row+1)continue
          const dx=xs[k]-xs[j]
          const from=a===b?0:clamp((row-a)/(b-a),0,1)
          const to=a===b?1:clamp((row+1-a)/(b-a),0,1)
          left=Math.min(left,xs[j]+dx*from,xs[j]+dx*to)
          right=Math.max(right,xs[j]+dx*from,xs[j]+dx*to)
        }
        const start=row*width+Math.max(0,Math.floor(left))
        const end=row*width+Math.min(width-1,Math.floor(right))
        for(let k=start;k<=end;k++)if(value>cells[k])cells[k]=value
      }
    }
  }
  lot.scene.traverse(mesh=>{
    if(!mesh.isMesh || mesh.userData.sky)return
    mesh.geometry.computeBoundingBox()
    sceneMeshes.push(mesh)
    if(!mesh.userData.glass||room&&mesh.parent===lot.doors[room.door])opaque.push(mesh)
    if(lot.doors.includes(mesh.parent))moving.add(mesh)
    else raster(mesh)
  })

  // The asset pack separates each leaf at its hinge. The main entrance
  // shares one control for two opposing leaves. The rear exit faces +Z.
  const openings=[]
  function doorway(indices,length,alongX=false) {
    const leaves=indices.map(i=>{
      const group=lot.doors[i],{x,z}=group.position
      const span=(i===1||i===2)?-length:length
      return {index:i,group,x,z,dx:alongX?span:0,dz:alongX?0:span,sign:alongX?-1:Math.sign(span)}
    })
    const first=leaves[0],fraction=leaves.length/2
    openings.push({leaves,alongX,x:first.x+first.dx*fraction,z:first.z+first.dz*fraction,
      half:length*fraction,progress:0,open:false,side:1,barricaded:indices.includes(room?.door)})
  }
  doorway([0,1],1.275)
  doorway([2],1.275)
  for(let i=3;i<7;i++)doorway([i],1.249,i===6)

  function touches(leaf,x,z,r,angle=leaf.group.rotation.y) {
    const c=Math.cos(angle),s=Math.sin(angle)
    const dx=c*leaf.dx+s*leaf.dz, dz=c*leaf.dz-s*leaf.dx
    const u=x-leaf.x,v=z-leaf.z,t=clamp((u*dx+v*dz)/(dx*dx+dz*dz),0,1)
    return (u-t*dx)**2+(v-t*dz)**2<(r+.052)**2
  }
  function nearby(p) {
    let best=null,nearest=1.95
    for(const door of openings){
      const dx=p.x-door.x, dz=p.z-door.z
      const across=door.alongX?dx:dz, away=door.alongX?dz:dx
      const distance=Math.hypot(away,Math.max(0,Math.abs(across)-door.half))
      if(distance>=nearest || Math.abs(across)>door.half+.32)continue
      // Do not offer interaction through a partition or adjacent window.
      let clear=true
      for(let i=1;i<24;i++){
        const x=X(p.x-dx*i/24),z=Z(p.z-dz*i/24)
        if(cells[Math.floor(z)*width+Math.floor(x)]>=3){clear=false;break}
      }
      if(clear){nearest=distance;best=door}
    }
    return best
  }
  let held=false
  function update(p,dt,interact) {
    const selected=nearby(p)
    if(interact && !held && selected){
      if(!selected.progress)selected.side=(selected.alongX?p.z-selected.z:p.x-selected.x)>0?-1:1
      selected.open=!selected.open
      if(selected.open)space.onDoor?.('latch')
    }
    held=interact
    for(const door of openings){
      if(door.progress===Number(door.open))continue
      const progress=clamp(door.progress+(door.open?1:-1)*dt/(door.barricaded?.9:.48),0,1)
      const angle=progress*progress*(3-2*progress)*Math.PI/2*door.side
      if(door.leaves.some(leaf=>touches(leaf,p.x,p.z,.31,angle*leaf.sign))){
        // A closing door yields to an officer in the opening.
        door.open=true
        continue
      }
      door.progress=progress
      if(progress===0||progress===1&&door.barricaded)space.onDoor?.('shut')
      if(progress===1)door.barricaded=false
      for(const leaf of door.leaves){
        leaf.group.rotation.y=angle*leaf.sign
        leaf.group.updateMatrixWorld(true)
      }
    }
    if(selected?.barricaded)return selected.open?'Forcing door…':'[F]  Force door'
    return selected?'[F]  '+(selected.open?'Close':'Open')+(selected.leaves.length>1?' doors':' door'):''
  }
  function blocked(x,z,y,r=.31) {
    if(x-r<minX || x+r>=maxX || z-r<minZ || z+r>=maxZ)return true
    for(const door of openings)for(const leaf of door.leaves)if(touches(leaf,x,z,r))return true
    const u=X(x),v=Z(z),radius=r*scale
    for(let row=Math.floor(v-radius);row<=v+radius;row++){
      const dz=Math.max(0,Math.abs(row+.5-v)-.5)
      const span=Math.sqrt(radius*radius-dz*dz)
      for(let col=Math.floor(u-span);col<=u+span;col++){
        if(cells[row*width+col]>=3)return true
      }
    }
    return false
  }
  function move(p,dx,dz,r=.31) {
    // Most steps have already been subdivided by the game loop.
    const steps=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dz))/.12))
    for(let i=0;i<steps;i++){
      if(dx&&!blocked(p.x+dx/steps,p.z,p.y,r))p.x+=dx/steps
      if(dz&&!blocked(p.x,p.z+dz/steps,p.y,r))p.z+=dz/steps
    }
    p.y=cells[Math.floor(Z(p.z))*width+Math.floor(X(p.x))] ? .005 : -.199
  }
  function ray(x,y,z,dx,dy,dz,max=160,throughGlass=false) {
    const length=Math.hypot(dx,dy,dz)
    space.hitDoor=false
    if(!length)return max
    raycaster.ray.origin.set(x,y,z)
    raycaster.ray.direction.set(dx,dy,dz).normalize()
    raycaster.far=length*max
    const hit=raycaster.intersectObjects(throughGlass?opaque:sceneMeshes,false)[0]
    if(!hit)return max
    space.hitDoor=moving.has(hit.object)
    return hit.distance/length
  }
  function clear(a,b,from=1.4,to=1.4) {
    return ray(a.x,a.y+from,a.z,b.x-a.x,b.y+to-a.y-from,b.z-a.z,1,true)>=.999
  }
  // The fall solver uses the game's four-metre grid of solid boxes.
  // Only build the floor and static obstacles around the occupied room.
  function fallGrid(space) {
    const {x,z}=room
    space.add(x,-.095,z,10,.2,10,'floor')
    const step=.125
    for(let v=z-3;v<z+3;v+=step){
      let start=null
      for(let u=x-3;u<=x+3;u+=step){
        const solid=u<x+3&&cells[Math.floor(Z(v))*width+Math.floor(X(u))]>=3
        if(solid)start??=u
        else if(start!==null){
          space.add((start+u-step)/2,1,v,u-start,2,step)
          start=null
        }
      }
    }
    return space.grid
  }
  let chart
  function drawMap(ctx,angles) {
    if(!chart){
      chart=document.createElement('canvas')
      chart.width=width;chart.height=height
      const pen=chart.getContext('2d'),image=pen.createImageData(width,height)
      const palette=[[45,56,64],[66,78,88],[82,97,109],[172,185,197],[110,182,219]]
      for(let i=0;i<cells.length;i++){
        const rgb=palette[cells[i]]
        image.data[i*4]=rgb[0];image.data[i*4+1]=rgb[1]
        image.data[i*4+2]=rgb[2];image.data[i*4+3]=255
      }
      pen.putImageData(image,0,0)
    }
    ctx.drawImage(chart,minX,minZ,maxX-minX,maxZ-minZ)
    ctx.lineWidth=.48;ctx.strokeStyle='#88dacc'
    for(const door of openings)for(const leaf of door.leaves){
      const angle=angles?angles[leaf.index]:leaf.group.rotation.y
      ctx.save();ctx.translate(leaf.x,leaf.z);ctx.rotate(-angle)
      ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(leaf.dx,leaf.dz);ctx.stroke()
      ctx.restore()
    }
  }
  // The interior tile (material 22) and the outside pavement are at the
  // same elevation. Check the shooter and listener positions separately.
  const indoors=p=>cells[Math.floor(Z(p.z))*width+Math.floor(X(p.x))]===2
  const space={move,blocked,ray,clear,fallGrid,update,indoors,near:p=>!!nearby(p),drawMap,hitDoor:false,
    bounds:{minX,maxX,minZ,maxZ},spawn:{x:-21,y:-.199,z:.5,yaw:-Math.PI/2,pitch:0}}
  return space
}

export function patchRestaurantSpace(source) {
  const {replace,finish}=edit(source)
  const anchor='const Ye=A=>document.getElementById(A)'
  replace(anchor,restaurantSpace+'\n'+anchor)
  return finish()
}
