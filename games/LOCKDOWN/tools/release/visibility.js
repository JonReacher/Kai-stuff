// LOCKDOWN • WebGL visibility for the mall and parking lot.
// All collision, animation, lighting, texture and render-target data stay intact.
export function visibility(scene,floor){
 const view=scene.matrix.clone(),last=view.clone(),transform=view.clone()
 const batches=[],walls=[],planes=new Float64Array(24)
 const eye=[0,0,0],below=[0,0,0]
 let mirror=false,dirty=true

 // The crowd owns a separate combined mesh. The per-actor skeletons used
 // for precise hit tests, animation and ragdolls are never changed.
 let frame=0
 if(floor)scene.addEventListener('childadded',({child})=>{
  if(!child.isSkinnedMesh||!child.geometry.attributes.outfit)return
  const skeleton=child.skeleton
  if(!skeleton||skeleton.boneTexture)return
  const update=skeleton.update
  let pose=-1
  skeleton.update=function(){
   // Three traverses the same crowd again for the nested mirror pass.
   if(pose===frame)return
   update.call(this);pose=frame
  }
  const material=child.material,compile=material.onBeforeCompile
  material.onBeforeCompile=function(shader,renderer){
   compile.call(this,shader,renderer)
   shader.vertexShader=shader.vertexShader.replace('#include <skinbase_vertex>',`
    mat4 boneMatX = getBoneMatrix(skinIndex.x);
    mat4 boneMatY = skinWeight.y == 0. ? mat4(0.) : getBoneMatrix(skinIndex.y);
    mat4 boneMatZ = skinWeight.z == 0. ? mat4(0.) : getBoneMatrix(skinIndex.z);
    mat4 boneMatW = skinWeight.w == 0. ? mat4(0.) : getBoneMatrix(skinIndex.w);
   `)
  }
 })

 // Only solid, unrotated boxes can block other objects. Use rectangles
 // inside their surfaces, inset from all edges. Never treat the collision
 // geometry (which includes glass) or a textured cutout as a wall.
 function blocker(m,mx,b){
  const mat=m.material
  if(!floor||m.geometry.type!=='BoxGeometry'||mat.transparent||mat.map||
     mat.alphaTest||!mat.depthWrite||mat.side!==0||!mat.colorWrite)return
  if(mx[1]||mx[2]||mx[4]||mx[6]||mx[8]||mx[9]||mx[0]<=0||mx[5]<=0||mx[10]<=0)return
  const size=[b[3]-b[0],b[4]-b[1],b[5]-b[2]]
  const axis=size.indexOf(Math.min(...size)),u=(axis+1)%3,v=(axis+2)%3
  const area=size[u]*size[v]
  if(area<9||size[axis]<.055)return
  const loU=Math.max(b[u]+.025,u===1?.25:-Infinity),hiU=b[u+3]-.025
  const loV=Math.max(b[v]+.025,v===1?.25:-Infinity),hiV=b[v+3]-.025
  const coord=(b[axis]+b[axis+3])*.5
  if(loU>=hiU||loV>=hiV||axis===1&&coord<.25)return
  walls.push({axis,u,v,area,coord,loU,hiU,loV,hiV})
 }
 // Untextured unit boxes and round columns have quarter-turn symmetry.
 // Rotate the local X/Z basis, including the scale, so the camera is in
 // the positive quadrant. The reflected camera shares the same X and Z.
 // The opposite faces then never contribute fragments in either pass.
 function faces(m,matrices){
  const g=m.geometry,mat=m.material,p=g.parameters
  const box=g.type==='BoxGeometry',cyl=g.type==='CylinderGeometry'
  if((!box&&!cyl)||mat.side!==0||mat.map||mat.transparent)return null
  if(box&&(p.width!==1||p.height!==1||p.depth!==1||g.index.count!==36))return null
  if(cyl&&(p.radiusTop!==1||p.radiusBottom!==1||p.height!==1||
     p.radialSegments%4||p.thetaLength!==Math.PI*2||p.heightSegments!==1||p.openEnded))return null
  let lowest=Infinity,highest=-Infinity
  for(let i=0;i<matrices.length;i+=16){
   if(matrices[i+1]||matrices[i+9]||matrices[i+5]<=0)return null
   lowest=Math.min(lowest,matrices[i+13]+matrices[i+5]*.5)
   highest=Math.max(highest,matrices[i+13]-matrices[i+5]*.5)
  }
  // Keep both cap ranges available. A batch entirely above both cameras
  // needs only its bottom cap. With reflections off the reverse also holds.
  const indices=g.index.array,parts=g.groups,out=[]
  function part(k){
   const {start,count}=parts[k]
   for(let j=start;j<start+count;j++){
    // Each sector's duplicate center has exactly the same position and normal.
    out.push(cyl&&k!==0&&(j-start)%3===2?indices[start+2]:indices[j])
   }
  }
  part(box?3:2)
  const bottom=out.length
  if(box){part(0);part(4)}
  else{
   const n=p.radialSegments
   for(let i=0;i<n;i++)if(i<n/2||i>=3*n/4)
    for(let j=0;j<6;j++)out.push(indices[i*6+j])
  }
  const sides=out.length
  part(box?2:1)
  const geometry=m.geometry=g.clone()
  geometry.clearGroups();geometry.setIndex(out)
  return {geometry,lowest,highest,bottom,sides,total:out.length}
 }
 function orient(data,at,src,k,q){
  const a=q&1?8:0,s=q>=2?-1:1,t=a?-s:s
  for(let j=0;j<3;j++){
   data[at+j]=s*src[k+a+j]
   data[at+8+j]=t*src[k+8-a+j]
  }
 }
 for(const m of scene.children){
  if(!m.isInstancedMesh||m.count<3)continue
  const matrix=m.instanceMatrix,color=m.instanceColor
  const matrices=matrix.array.slice(),colors=color?.array.slice()
  if(!m.geometry.boundingBox)m.geometry.computeBoundingBox()
  const box=m.geometry.boundingBox.clone(),items=[]
  for(let i=0;i<m.count;i++){
   transform.fromArray(matrices,i*16)
   box.copy(m.geometry.boundingBox).applyMatrix4(transform)
   const b=box.min.toArray()
   box.max.toArray(b,3)
   blocker(m,transform.elements,b)
   items.push({b,candidates:[]})
  }
  matrix.setUsage(35048) // WebGL DYNAMIC_DRAW
  color?.setUsage(35048)
  batches.push({m,matrix,color,matrices,colors,items,shape:null,previous:new Int32Array(m.count).fill(-1)})
 }

 // Choose one promising solid in each direction once, at scene creation.
 // An omitted candidate only costs an extra draw. Visibility never depends
 // on the score, only on the exact containment test below.
 const rank=new Float64Array(6),choice=Array(6)
 for(const {items} of batches)for(const {b,candidates} of items){
  rank.fill(0)
  for(const wall of walls){
   const {axis:a,u,v,coord:c,loU,hiU,loV,hiV}=wall
   const d=Math.max(b[a]-c,c-b[a+3])
   if(d<.025)continue
   const du=Math.max(loU-b[u+3],b[u]-hiU,0)
   const dv=Math.max(loV-b[v+3],b[v]-hiV,0)
   const side=c>b[a+3]?a+3:a
   const score=Math.min(400,wall.area)/(.5+d*d+du*du+dv*dv)
   if(score>rank[side]){choice[side]=wall;rank[side]=score}
  }
  for(let k=0;k<6;k++)if(rank[k])candidates.push(choice[k])
 }

 // Intersect rays to all eight corners with a rectangle's plane.
 // Testing the extrema at both depths covers the entire convex box.
 // Avoid near-plane clipping and leave a depth margin for rounding.
 function hidden(b,walls,p){
  for(let i=0;i<walls.length;i++){
   const w=walls[i],a=w.axis,u=w.u,v=w.v
   const distance=w.coord-p[a]
   if(Math.abs(distance)<.6)continue
   const near=distance>0?b[a]:b[a+3]
   if(distance>0?near<=w.coord+.025:near>=w.coord-.025)continue
   const f=distance/(near-p[a])
   const g=distance/((distance>0?b[a+3]:b[a])-p[a])
   if(p[u]+(b[u]-p[u])*(b[u]<p[u]?f:g)<=w.loU||
      p[u]+(b[u+3]-p[u])*(b[u+3]>p[u]?f:g)>=w.hiU||
      p[v]+(b[v]-p[v])*(b[v]<p[v]?f:g)<=w.loV||
      p[v]+(b[v+3]-p[v])*(b[v+3]>p[v]?f:g)>=w.hiV)continue
   return true
  }
  return false
 }
 function frustum(e){
  for(let i=0;i<6;i++){
   const s=i&1?1:-1,k=i>>1,j=i*4
   const x=e[3]+s*e[k],y=e[7]+s*e[k+4],z=e[11]+s*e[k+8]
   planes[j]=x;planes[j+1]=y;planes[j+2]=z
   planes[j+3]=e[15]+s*e[k+12]+.01*Math.hypot(x,y,z)
  }
 }
 function seen(b,flip){
  for(let j=0;j<24;j+=4){
   const x=planes[j],y=planes[j+1]*flip,z=planes[j+2]
   if(x*b[x>0?3:0]+y*b[y>0?4:1]+z*b[z>0?5:2]+planes[j+3]<0)return false
  }
  return true
 }
 function upload(attr,first,end,stride){
  // A culled parent can leave an upload pending for a later draw.
  const pending=attr.updateRanges[0]
  if(pending){
   const start=Math.min(first*stride,pending.start)
   pending.count=Math.max(end*stride,pending.start+pending.count)-start
   pending.start=start
  }else attr.addUpdateRange(first*stride,(end-first)*stride)
  attr.needsUpdate=true
 }
 scene.onBeforeRender=(renderer,root,camera)=>{
  if(camera===floor?.camera)return
  frame++
  const shiny=!!floor?.material.uniforms.shine.value
  view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  if(!dirty&&view.equals(last)&&mirror===shiny)return
  // Parking is also created for the CPU renderer, which consumes its raw
  // triangle lists. Specialize only when Three actually renders a frame.
  if(dirty)for(const batch of batches)batch.shape=faces(batch.m,batch.matrices)
  dirty=false;mirror=shiny;last.copy(view)
  frustum(view.elements)
  const e=camera.matrixWorld.elements
  eye[0]=below[0]=e[12];eye[2]=below[2]=e[14];eye[1]=e[13];below[1]=-e[13]
  for(const {m,matrix,color,matrices,colors,items,shape,previous} of batches){
   if(shape){
    const {geometry,lowest,highest,bottom,sides,total}=shape
    const from=!mirror&&eye[1]>highest+.01?bottom:0
    geometry.setDrawRange(from,(eye[1]<lowest-.01?sides:total)-from)
   }
   let count=0,first=items.length,end=0,firstColor=first,endColor=0
   for(let i=0;i<items.length;i++){
    const {b,candidates}=items[i]
    if((!seen(b,1)||hidden(b,candidates,eye))&&
       (!mirror||!seen(b,-1)||hidden(b,candidates,below)))continue
    const k=16*i
    let q=0
    if(shape){
     const x=eye[0]-matrices[k+12],z=eye[2]-matrices[k+14]
     const left=x*matrices[k]+z*matrices[k+2]<0
     const back=x*matrices[k+8]+z*matrices[k+10]<0
     q=left?(back?2:1):(back?3:0)
    }
    const key=4*i+q
    if(previous[count]!==key){
     if(colors&&(previous[count]>>2)!==i){
      firstColor=Math.min(firstColor,count);endColor=count+1
      for(let j=0;j<3;j++)color.array[3*count+j]=colors[3*i+j]
     }
     previous[count]=key
     first=Math.min(first,count);end=count+1
     for(let j=0;j<16;j++)matrix.array[16*count+j]=matrices[16*i+j]
     if(q)orient(matrix.array,count*16,matrices,k,q)
    }
    count++
   }
   m.count=count;m.visible=count>0
   if(end>first){
    upload(matrix,first,end,16)
    if(endColor>firstColor)upload(color,firstColor,endColor,3)
   }
  }
 }
}
