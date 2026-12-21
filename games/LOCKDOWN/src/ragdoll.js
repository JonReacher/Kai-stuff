import * as T from 'three'
import {V,Q} from './assets.js'
import {clamp} from './space.js'
const h=1/90,delta=V(),relative=V(),facing=V(),across=V(),thigh=V()
const line=(a,b)=>b.clone().sub(a).normalize()
function frame(base,top,left,right){
 const y=line(base,top),z=line(right,left).cross(y).normalize()
 const x=y.clone().cross(z).normalize()
 return Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z))
}
// Joint particles are sampled from the animated pose at the moment of impact.
// Rigid shoulder and pelvis triangles carry the body's twist. Limb segments
// use distance constraints with minimum bend distances to prevent folding flat.
export class Ragdoll{
 constructor(actor,space,impact){
  this.actor=actor;this.space=space;this.points={};this.links=[];this.time=0;this.accum=0
  actor.root.updateMatrixWorld(true)
  const v=V(Math.sin(actor.yaw),0,Math.cos(actor.yaw)).multiplyScalar(actor.speed*.64)
  const push=impact.clone().normalize()
  const side=V(push.z,0,-push.x).multiplyScalar(Math.random()-.5)
  const node=(name,r,mass=1)=>{
   const bone=actor.j[name]
   const initial=bone.getWorldPosition(V()),p=initial.clone()
   const y=clamp((p.y-actor.y)/actor.height)
   const speed=v.clone().addScaledVector(push,.26+y*y*1.97).addScaledVector(side,y)
   // Give released arms their own outward momentum as the torso tips.
   const lateral=name.startsWith('Left')?1:name.startsWith('Right')?-1:0
   const extend=name.includes('Hand')?2.35:name.includes('ForeArm')?1.46:name.endsWith('Foot')||name.includes('Toe')?.29:0
   speed.x+=lateral*extend*Math.cos(actor.yaw)
   speed.z-=lateral*extend*Math.sin(actor.yaw)
   if(extend>1)speed.addScaledVector(push,-.55)
   speed.y-=.46+y*.2
   this.points[name]={bone,p,initial,old:p.clone().addScaledVector(speed,-h),r,inv:1/mass,rot:bone.getWorldQuaternion(Q())}
  }
  const link=(a,b,min=1,max=1)=>{
   let A=this.points[a],B=this.points[b],d=A.initial.distanceTo(B.initial)
   this.links.push({a:A,b:B,min:d*min,max:d*max,w:A.inv/(A.inv+B.inv)})
  }
  node('Hips',.145,3.3);node('Spine',.136,1.8);node('Spine1',.154,2.5);node('Spine2',.143,2.5)
  node('Neck',.105);node('Head',.122,1.5);node('HeadTop_End',.08)
  this.bones=['Hips','Spine','Spine1','Spine2','Neck','Head','HeadTop_End']
  this.segments={}
  const chain=names=>{
   for(let i=1;i<names.length;i++){
    link(names[i-1],names[i]);this.segments[names[i-1]]=names[i]
    if(i>=2)link(names[i-2],names[i],.95,1.04)
   }
  }
  chain(this.bones)
  link('Hips','Neck',.91,1.02);link('Spine1','HeadTop_End',.87,1.03)
  for(const s of ['Left','Right']){
   const limb=['Arm','ForeArm','Hand','HandIndex1','UpLeg','Leg','Foot','ToeBase'].map(k=>s+k)
   this.bones.push(...limb)
   const [arm,elbow,hand,finger,leg,knee,foot,toe]=limb
   node(arm,.107,1.3);node(elbow,.076);node(hand,.059);node(finger,.043)
   node(leg,.129,1.8);node(knee,.098);node(foot,.077);node(toe,.05)
   for(const n of ['Neck','Spine2','Spine1','Hips'])link(n,arm)
   for(const n of ['Hips','Spine','Spine2'])link(n,leg)
   link(arm,elbow);link(elbow,hand);link(hand,finger)
   link(leg,knee);link(knee,foot);link(foot,toe)
   link(leg,foot,.76,1.2);link(knee,toe,.78,1.18)
   link(arm,hand,.47,2.2);link(elbow,finger,.76,1.35)
   link('Hips',knee,.61,1.3);link('Spine2',elbow,.51,1.82)
   this.segments[arm]=elbow;this.segments[elbow]=hand;this.segments[hand]=finger
   this.segments[leg]=knee;this.segments[knee]=foot;this.segments[foot]=toe
  }
  link('LeftArm','RightArm');link('LeftUpLeg','RightUpLeg')
  link('LeftArm','RightUpLeg');link('RightArm','LeftUpLeg')
  link('LeftLeg','RightLeg',.6,3.7)
  // Soft minimum distances prevent a loose hand from passing through the chest.
  for(const s of ['Left','Right'])for(const part of ['Hand','ForeArm']){
   for(const t of ['Spine1','Spine2','Hips','Head']){
    const A=this.points[s+part],B=this.points[t]
    const d=A.initial.distanceTo(B.initial)
    link(s+part,t,Math.min(1,(A.r+B.r)/d),10)
   }
  }
  this.parts=Object.values(this.points)
  this.original=this.basis().invert();this.origin=actor.root.position.clone()
  actor.model.boundingSphere.radius=2.45
 }
 basis(){
  const j=this.points
  return frame(j.Hips.p,j.Neck.p,j.LeftArm.p,j.RightArm.p)
 }
 collide(body){
  const {p,r,old}=body
  const boxes=this.space.grid.get(Math.floor(p.x/4)+128*Math.floor(p.z/4))
  if(!boxes)return
  for(let b of boxes){
   if(p.x<b.l-r||p.x>b.r+r||p.z<b.t-r||p.z>b.f+r||p.y>b.b+r||p.y<b.a-r)continue
   delta.set(p.x-clamp(p.x,b.l,b.r),p.y-clamp(p.y,b.a,b.b),p.z-clamp(p.z,b.t,b.f))
   const d=delta.length()
   if(d>=r)continue
   if(d<1e-6){p.y=b.b+r;delta.set(0,1,0)}
   else{delta.divideScalar(d);p.addScaledVector(delta,r-d)}
   relative.subVectors(p,old)
   const speed=relative.dot(delta)
   relative.addScaledVector(delta,-speed).multiplyScalar(.84)
   if(speed<-.025)relative.addScaledVector(delta,-speed*.09)
   old.copy(p).sub(relative)
  }
 }
 knees(){
  const pts=this.points
  across.subVectors(pts.LeftUpLeg.p,pts.RightUpLeg.p).normalize()
  for(const side of ['Left','Right']){
   const hip=pts[side+'UpLeg'].p,knee=pts[side+'Leg'].p,ankle=pts[side+'Foot'].p
   thigh.subVectors(hip,ankle).normalize()
   facing.crossVectors(across,thigh).normalize()
   const bend=delta.subVectors(knee,hip).dot(facing)
   if(bend<0){
    knee.addScaledVector(facing,-bend*.56)
    ankle.addScaledVector(facing,bend*.23)
   }
  }
 }
 step(){
  for(const {p,old} of this.parts){
   delta.subVectors(p,old);old.copy(p);p.addScaledVector(delta,.994);p.y-=9.81*h*h
  }
  for(let pass=0;pass<8;pass++){
   for(const {a,b,min,max,w} of this.links){
    delta.subVectors(b.p,a.p)
    const d=delta.length()
    if(d<1e-7||d>=min&&d<=max)continue
    delta.multiplyScalar((d-clamp(d,min,max))/d)
    a.p.addScaledVector(delta,w);b.p.addScaledVector(delta,w-1)
   }
   if(pass%2===1){this.knees();for(const part of this.parts)this.collide(part)}
  }
 }
 update(dt){
  if(this.time>3.6)return
  this.time+=dt;this.accum+=dt
  while(this.accum>=h){this.step();this.accum-=h}
  const a=this.actor,j=this.points
  const rotation=this.basis().multiply(this.original)
  a.root.position.copy(this.origin).add(j.Hips.p).sub(j.Hips.initial)
  a.root.updateMatrixWorld(true)
  for(const key of this.bones){
   const cur=j[key],next=j[this.segments[key]],bone=cur.bone
   const rot=rotation.clone().multiply(cur.rot)
   if(next){
    const before=line(cur.initial,next.initial).applyQuaternion(rotation)
    rot.premultiply(Q().setFromUnitVectors(before,line(cur.p,next.p)))
   }
   const parent=bone.parent
   bone.position.copy(cur.p).applyMatrix4(new T.Matrix4().copy(parent.matrixWorld).invert())
   bone.quaternion.copy(parent.getWorldQuaternion(Q()).invert().multiply(rot))
   bone.updateMatrixWorld(true)
  }
  a.x=j.Hips.p.x;a.z=j.Hips.p.z
  a.shadow.position.set(a.x,a.y+.027,a.z)
  a.shadow.scale.set(1.57,1.46,1)
 }
}
