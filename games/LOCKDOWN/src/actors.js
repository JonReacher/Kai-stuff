import * as T from 'three'
import {heldGun} from './equipment.js'
import {Ragdoll} from './ragdoll.js'
import {library,skin,V,Q,geo} from './assets.js'
import {clamp,lerp,wrap} from './space.js'

const up=V(0,1,0),down=V(0,-1,0),right=V(1,0,0),forward=V(0,0,1)
const axis=(v,r)=>Q().setFromAxisAngle(v,r)
const aim=(a,b)=>Q().setFromUnitVectors(a,b.normalize())
const sides=[['Left','L',1],['Right','R',-1]]
const compiled={}
export function prepareMotion(){
 for(const [key,clip] of Object.entries(library.clips)){
  const poses=clip.frames.map(f=>{
   const p={},delta=(u,v)=>V(...f[v]).sub(V(...f[u]))
   const yaw=-Math.atan2(f.Lshoulder[2]-f.Rshoulder[2],f.Lshoulder[0]-f.Rshoulder[0])
   const torso=aim(up,delta('root','neck')).multiply(axis(up,yaw))
   p.Spine=torso;p.Neck=torso.clone().invert().multiply(axis(up,yaw*.34)).multiply(axis(right,key.endsWith('low')?.55:.03))
   for(let [side,s,sign] of sides){
    const arm=aim(down,delta(s+'shoulder',s+'elbow')).multiply(axis(forward,-sign*Math.PI/2))
    const fore=aim(right.clone().multiplyScalar(sign).applyQuaternion(arm),delta(s+'elbow',s+'hand'))
    p[side+'Arm']=torso.clone().invert().multiply(arm)
    p[side+'ForeArm']=arm.clone().invert().multiply(fore).multiply(arm)
    const upper=aim(down,delta(s+'hip',s+'knee'))
    const lower=aim(down,delta(s+'knee',s+'foot'))
    const foot=aim(V(0,-.52,.85).normalize(),delta(s+'foot',s+'toe'))
    p[side+'UpLeg']=upper
    p[side+'Leg']=upper.clone().invert().multiply(lower)
    p[side+'Foot']=lower.clone().invert().multiply(foot)
   }
   return {p,root:V(...f.root)}
  })
  compiled[key]={...clip,poses}
 }
}
const q=Q(),v=V()
const shieldPose={}
for(const [side,_,sign] of sides){
 const from=right.clone().multiplyScalar(sign)
 const base=aim(from,V(sign*.23,-.27,.94))
 shieldPose[side+'Arm']=base
 shieldPose[side+'ForeArm']=base.clone().invert().multiply(aim(from,V(-sign*.23,.96,-.12)))
}
const gripFrame=Object.fromEntries(sides.map(([side,_,sign])=>[side,Q().setFromRotationMatrix(
 new T.Matrix4().makeBasis(V(0,0,sign),V(sign,0,0),V(0,1,0))
)]))
function reach(j,side,sign,target,tilt,weight){
 const a=j[side+'Arm'],b=j[side+'ForeArm'],c=j[side+'Hand']
 const shoulder=V().setFromMatrixPosition(a.matrixWorld)
 const delta=target.clone().sub(shoulder)
 const l1=b.position.length(),l2=c.position.length(),d=clamp(delta.length(),.08,l1+l2-.001)
 const dir=delta.normalize()
 const u=(d*d+l1*l1-l2*l2)/(2*d)
 const pole=V(sign*.44,-1,-.17)
 const elbow=dir.clone().multiplyScalar(u).addScaledVector(pole.addScaledVector(dir,-pole.dot(dir)).normalize(),Math.sqrt(Math.max(0,l1*l1-u*u)))
 const base=right.clone().multiplyScalar(sign)
 const upper=aim(down,elbow.clone()).multiply(axis(forward,-sign*Math.PI/2))
 const lower=aim(base.clone().applyQuaternion(upper),dir.multiplyScalar(d).sub(elbow)).multiply(upper)
 a.quaternion.slerp(a.parent.getWorldQuaternion(Q()).invert().multiply(upper),weight)
 b.quaternion.slerp(upper.clone().invert().multiply(lower),weight)
 const palm=axis(right,tilt).multiply(gripFrame[side])
 c.quaternion.identity().slerp(lower.clone().invert().multiply(palm),weight)
 for(let i=1;i<=3;i++){
  const finger=j[side+'HandIndex'+i]
  finger.rotation.z=-sign*[0,.32,1.28,.95][i]*weight
 }
}
export class Person{
 constructor(id,x,z,role,scene,gunId){
  const {actor,joints}=skin(id)
  this.cowerStyle=Math.random();this.id=id;this.model=actor;this.j=joints;this.role=role
  this.x=x;this.z=z;this.y=0;this.yaw=Math.random()*6.28;this.clock=Math.random()*7;this.phase=Math.random()
  const h=geo[id].boundingBox.max.y
  this.height=role==='subject'?1.83:(id[0]==='F'?1.58:1.69)+Math.random()*.14
  this.scale=this.height/h
  this.root=new T.Group();this.root.add(actor);scene.add(this.root)
  this.shadow=new T.Object3D()
  this.shadow.rotation.x=-Math.PI/2
  this.gender=id[0].toLowerCase();this.speed=0;this.cool=0;this.low=0;this.hands=0;this.alert=0;this.skip=0
  this.state=role==='civilian'?'flee':'stand'
  if(role==='subject'){
   this.gunId=gunId
   this.gun=heldGun(gunId)
   this.root.add(this.gun)
   this.weaponAngle=0;this.aimAngle=0;this.flashTime=0
   this.flash=new T.Mesh(new T.OctahedronGeometry(.17),new T.MeshBasicMaterial({color:0xffcc57}))
   this.root.add(this.flash);this.flash.visible=false
   this.fireLight=new T.PointLight(0xff9a48,0,3)
   this.root.add(this.fireLight)
  }
  this.animate(.01,true)
 }
 remove(scene){
  scene.remove(this.root)
  this.model.skeleton.dispose();this.model.material.dispose()
  if(this.gun){
   for(const part of this.gun.children[0].children)part.geometry.dispose()
   this.gun.children[0].children[0].material.dispose()
   this.flash.geometry.dispose();this.flash.material.dispose()
  }
 }
 fall(space,impulse){
  if(this.ragdoll)return
  this.state='down'
  this.ragdoll=new Ragdoll(this,space,impulse)
  this.speed=0
  if(this.gun){this.gun.visible=false;this.flash.visible=false;this.fireLight.intensity=0}
 }
 animate(dt,init=false){
  if(this.ragdoll){this.ragdoll.update(dt);return}
  const j=this.j,model=this.model,subject=this.role==='subject',cower=this.state==='hide'||this.state==='cover'
  const mode=cower?'low':this.speed<.36?'idle':this.speed<1.96?'walk':this.speed>3.63?'dash':'run'
  const clip=compiled[this.gender+mode]
  this.clock+=dt
  const s=this.scale
  if(mode==='walk'||mode==='run'||mode==='dash') this.phase+=dt*this.speed/(clip.length*s)
  else this.phase+=dt/clip.duration
  let t=(this.phase%1)*(clip.poses.length-1),a=clip.poses[Math.floor(t)],b=clip.poses[Math.floor(t)+1]
  t%=1
  const k=init?1:1-Math.exp(-dt*(mode==='dash'?32:18))
  this.low=lerp(this.low,+cower,k)
  this.hands=lerp(this.hands,+(this.state==='safe'),k*.7)
  v.copy(a.root).lerp(b.root,t)
  const baseline=this.gender==='f'?.919:.895
  const hip=j.Hips
  const height=hip.rest.y+(v.y-baseline)*(j.LeftUpLeg.rest.y/baseline)
  hip.position.lerp(v.set(v.x+hip.rest.x,height,hip.rest.z+clamp(v.z,-.12,.12)),k)
  for(let bone in a.p){
   const node=j[bone];if(!node)continue
   q.copy(a.p[bone]).slerp(b.p[bone],t)
   if(this.hands>.001&&bone.endsWith('Arm')){
    let sign=bone.startsWith('Left')?1:-1
    q.slerp(axis(forward,sign*(bone.includes('Fore')?1.48:.18)),this.hands)
   }
   if(!subject&&this.low>.05&&shieldPose[bone])q.slerp(shieldPose[bone],this.low*(.64+.35*this.cowerStyle))
   node.quaternion.slerp(q,k)
  }
  j.Head.rotation.y=Math.sin(this.clock*2.4)*.135+Math.sin(this.clock*.7)*.18
  // Pose the hands in model space before applying world orientation.
  this.root.position.set(0,0,0);this.root.rotation.set(0,0,0);model.scale.setScalar(1)
  if(subject)this.root.updateMatrixWorld(true)
  else{j.LeftToeBase.updateWorldMatrix(true,false);j.RightToeBase.updateWorldMatrix(true,false)}
  let minY=Infinity
  for(let n of ['LeftFoot','RightFoot','LeftToeBase','RightToeBase'])minY=Math.min(minY,j[n].matrixWorld.elements[13]-(n.endsWith('Foot')?.078:.008))
  if(subject){
   const chest=j.Spine2.matrixWorld.elements
   const short=this.gun.userData.short,relaxed=this.speed>1.85&&this.flashTime<=0
   const y=chest[13]+.051,z=chest[14]+(short?.372:.282)
   const grip=clamp(1-this.hands*1.8)
   this.weaponAngle=lerp(this.weaponAngle,this.aimAngle+(relaxed?.47:0)-(this.flashTime>0?.108:0),k)
   const angle=this.weaponAngle
   const leftZ=short?-.055:this.gunId==='m1897'?.217:this.gunId==='aug'?.043:.129
   const center=-.077/s
   reach(j,'Right',-1,V(center-.035,y-.033+.076*Math.sin(angle),z-.076*Math.cos(angle)),angle+.055,grip)
   reach(j,'Left',1,V(center+(short?.061:.045),y+(short?-.057:-.013)-leftZ*Math.sin(angle),z+leftZ*Math.cos(angle)),angle-.09,grip)
   this.gun.position.set(-.077,y*s,z*s)
   this.gun.rotation.x=angle
   const tip=this.gun.userData.tip
   this.flash.position.set(-.077,y*s+.049-tip*Math.sin(angle),z*s+tip*Math.cos(angle)+.041)
   this.flash.visible=this.flashTime>0
   this.fireLight.position.copy(this.flash.position);this.fireLight.intensity=this.flash.visible?2.3:0
   this.gun.visible=this.state!=='safe'
  }
  this.root.position.set(this.x,this.y+clamp(-minY*s,-.1,.14),this.z)
  this.root.rotation.set(0,this.yaw,0,'YXZ')
  model.scale.setScalar(s)
  this.shadow.position.set(this.x,this.y+.028,this.z)
 }
}
