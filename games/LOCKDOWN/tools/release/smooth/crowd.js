// The combined mesh has identity bind and world transforms. Compute a bound
// in the local space of every joint that actually influences a vertex.
// Each final position is a convex combination of points from these boxes.
const spans=g._crowdRuns={
 starts:new Int32Array(o.length),counts:new Int32Array(o.length),
 bytes:c.BYTES_PER_ELEMENT,length:0
}
const point=new G(),eyePos=[0,0,0],actorBounds=new Ln()
function jointBoxes(part){
 const geom=part.g,skel=part.a.model.skeleton
 const {skinWeight,skinIndex,position}=geom.attributes
 const boxes=new Array(skel.bones.length)
 for(let i=0;i<position.count;i++){
  let sum=0
  for(let j=0;j<4;j++){
   const w=skinWeight.array[4*i+j]
   if(!w)continue
   if(!(w>0))return null
   sum+=w
   const k=skinIndex.array[4*i+j]
   const box=boxes[k]||(boxes[k]=new Ln())
   box.expandByPoint(point.fromBufferAttribute(position,i).applyMatrix4(skel.boneInverses[k]))
  }
  if(!(Math.abs(sum-1)<1e-5))return null
 }
 const data=[]
 for(let k=0;k<boxes.length;k++){
  const b=boxes[k];if(!b)continue
  const a=b.min,v=b.max
  data.push(k,(a.x+v.x)*.5,(a.y+v.y)*.5,(a.z+v.z)*.5,
             (v.x-a.x)*.5,(v.y-a.y)*.5,(v.z-a.z)*.5)
 }
 return new Float64Array(data)
}
for(const part of o)part.bounds=jointBoxes(part)
const boxData=new Float64Array(6)
function culled(part){
 const bounds=part.bounds
 if(!bounds)return false
 let x=Infinity,y=Infinity,z=Infinity,X=-Infinity,Y=-Infinity,Z=-Infinity
 const joints=part.a.model.skeleton.bones
 for(let i=0;i<bounds.length;i+=7){
  const M=joints[bounds[i]].matrixWorld.elements
  const a=bounds[i+1],b=bounds[i+2],c=bounds[i+3]
  const r=bounds[i+4],s=bounds[i+5],t=bounds[i+6]
  const cx=M[0]*a+M[4]*b+M[8]*c+M[12],rx=Math.abs(M[0])*r+Math.abs(M[4])*s+Math.abs(M[8])*t
  const cy=M[1]*a+M[5]*b+M[9]*c+M[13],ry=Math.abs(M[1])*r+Math.abs(M[5])*s+Math.abs(M[9])*t
  const cz=M[2]*a+M[6]*b+M[10]*c+M[14],rz=Math.abs(M[2])*r+Math.abs(M[6])*s+Math.abs(M[10])*t
  x=Math.min(x,cx-rx);X=Math.max(X,cx+rx)
  y=Math.min(y,cy-ry);Y=Math.max(Y,cy+ry)
  z=Math.min(z,cz-rz);Z=Math.max(Z,cz+rz)
 }
 actorBounds.min.set(x-.025,y-.025,z-.025)
 actorBounds.max.set(X+.025,Y+.025,Z+.025)
 if(!m.intersectsBox(actorBounds))return true
 actorBounds.min.toArray(boxData);actorBounds.max.toArray(boxData,3)
 return e._behindSolid?.(boxData,eyePos)===true
}
// Retain the original index buffer on the GPU. Only send the runs of
// consecutive visible characters. Their order is the same on all drivers.
function C(reflect){
 m.setFromProjectionMatrix(p.multiplyMatrices(t.projectionMatrix,t.matrixWorldInverse))
 const eye=t.matrixWorld.elements
 eyePos[0]=eye[12];eyePos[1]=eye[13];eyePos[2]=eye[14]
 let n=0,end=-1
 for(let i=0;i<o.length;i++){
  const part=o[i],actor=part.a
  let shown=actor.root.visible
  if(shown){
   u.copy(actor.model.boundingSphere).applyMatrix4(actor.model.matrixWorld)
   shown=m.intersectsSphere(u)
   if(!shown&&reflect){u.center.y*=-1;shown=m.intersectsSphere(u)}
   if(shown&&!reflect&&culled(part))shown=false
  }
  part.shown=shown
  if(!shown)continue
  if(end!==part.start){
   spans.starts[n]=part.start*spans.bytes
   spans.counts[n++]=0
  }
  spans.counts[n-1]+=part.g.index.count
  end=part.start+part.g.index.count
 }
 spans.length=n
 g.visible=n>0
}
// The original per-character skeletons used by shooting and animation are
// independent. Only populate visible spans in this render-only palette.
const jointMatrix=new He()
g.skeleton._fillVisible=function(){
 const out=this.boneMatrices
 for(let i=0;i<o.length;i++){
  const part=o[i]
  if(!part.shown)continue
  const end=part.bone+part.a.model.skeleton.bones.length
  for(let k=part.bone;k<end;k++){
   jointMatrix.multiplyMatrices(s[k].matrixWorld,r[k])
   jointMatrix.toArray(out,16*k)
  }
 }
 if(this.boneTexture)this.boneTexture.needsUpdate=true
}
