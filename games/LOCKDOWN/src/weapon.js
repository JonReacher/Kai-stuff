import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import * as T from 'three'
import {skin,V,Q} from './assets.js'
import {lerp,clamp} from './space.js'
import {model,casing} from './equipment.js'

function arms(rig){
 const {actor,joints:j}=skin('hands')
 actor.material.color.set(0xdadcdf)
 rig.add(actor)
 const fabric=new T.MeshPhongMaterial({color:0x222933,shininess:4,specular:0x0e1215})
 const band=new T.MeshPhongMaterial({color:0x0e1216})
 const update=[],folds=[]
 for(let i=0;i<7;i++){
  const r=.065-i*.0026
  folds.push(new T.CylinderGeometry(r-.004,r+.003,.036,12).translate(0,i*.031,0))
 }
 const cloth=mergeGeometries(folds.slice(0,6))
 for(const [side,s] of [['L',-1],['R',1]]){
  const arm=j['upper_arm.'+side],lower=j['forearm.'+side],hand=j['hand.'+side]
  const shoulder=V(s*.22,-.26,.54)
  arm.position.copy(shoulder).sub(arm.parent.rest)
  const elbow=V(s*.205,-.19,.258)
  const wrist=s>0?V(.037,-.069,.118):V(-.049,-.082,.099)
  const direction=elbow.clone().sub(shoulder)
  const A=Q().setFromUnitVectors(lower.rest.clone().sub(arm.rest).normalize(),direction.normalize())
  arm.quaternion.copy(A)
  const raw=hand.rest.clone().sub(lower.rest).normalize()
  // Orient the palm from its knuckle axis and the direction of its fingers.
  // The authored rig is mirrored, with each index finger toward positive Z.
  const basis=(x,z)=>{
   x.normalize()
   const y=z.cross(x).normalize()
   return Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,x.clone().cross(y)))
  }
  const bind=basis(V(-s*.095,-.052,0),V(0,0,1))
  const wristQ=basis(V(-s*.013,.016,-.104),V(0,1,0)).multiply(bind.invert())
  // Keep both thumbs alongside the grip and curl the fingers around it.
  const point=(name,first,second)=>{
   const a=j[name+'.01.'+side],b=j[name+'.02.'+side],c=j[name+'.03.'+side]
   const align=(q,v,u)=>Q().setFromUnitVectors(v.clone().normalize(),u.normalize().applyQuaternion(q.clone().invert()))
   a.quaternion.copy(align(wristQ,b.position,first))
   b.quaternion.copy(align(wristQ.clone().multiply(a.quaternion),c.position,second))
   c.rotation.z=s*.56
  }
  point('thumb',s>0?V(-.81,.39,-.45):V(-.09,.70,-.90),s>0?V(-.17,.13,-1):V(0,.21,-1))
  point('f_index',s>0?V(0,0,-1):V(1,-.11,-.76),s>0?V(-.65,0,-.89):V(1,-.08,.28))
  for(const name of ['f_middle','f_ring','f_pinky']){
   point(name,V(-s*.82,-.08,-.78),V(-s,-.08,.54))
  }
  const sleeve=new T.Group()
  sleeve.add(new T.Mesh(cloth,fabric),new T.Mesh(folds[6],band))
  rig.add(sleeve)
  const F=Q(),v=V(),u=V(),inverse=A.clone().invert()
  update.push((reload)=>{
   let k=side==='L'?reload:0
   const end=v.copy(wrist)
   end.y-=.20*k;end.z+=.068*k;end.x-=.038*k
   u.copy(elbow);u.y-=.125*k;u.z+=.053*k
   lower.position.subVectors(u,shoulder).applyQuaternion(inverse)
   hand.position.subVectors(end,u)
   const dir=end.copy(hand.position).normalize()
   F.setFromUnitVectors(raw,dir)
   lower.quaternion.copy(inverse).multiply(F)
   sleeve.position.copy(u)
   sleeve.quaternion.setFromUnitVectors(V(0,1,0),dir)
   sleeve.scale.y=hand.position.length()/.265
   F.invert()
   hand.position.applyQuaternion(F)
   hand.quaternion.copy(F).multiply(wristQ)
  })
 }
 let last=-1
 return t=>{
  if(t===last)return
  if(last<0)update[1](0)
  update[0](t);last=t
 }
}
export function weapon(){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(54,1,.008,5),rig=new T.Group()
 scene.add(new T.HemisphereLight(0xfff2df,0xa4a5a9,1.94),rig)
 for(let [p,c,i] of [[[-2,2,-3],0xffdaad,3.25],[[2,.7,1],0xd0e4ff,2.14]]){
  const l=new T.DirectionalLight(c,i);l.position.set(...p);scene.add(l)
 }
 const gun=model('glock-17')
 gun.rotation.y=-Math.PI/2;gun.scale.setScalar(.027)
 gun.position.set(0,-.021,-.051);rig.add(gun)
 const slide=gun.getObjectByName('Slide'),mag=gun.getObjectByName('Magazine'),trigger=gun.getObjectByName('Trigger')
 const pose=arms(rig)
 const sight=new T.MeshBasicMaterial({color:0xfffce5})
 const beads=[-1,0,1].map(s=>new T.BoxGeometry(.003,.003,.002).translate(.011*s,.059,s?.049:-.145))
 rig.add(new T.Mesh(mergeGeometries(beads),sight))
 const flash=new T.PointLight(0xffa75b,0,.85);flash.position.set(0,.105,-.22);rig.add(flash)
 const flare=new T.Mesh(new T.OctahedronGeometry(.046),new T.MeshBasicMaterial({color:0xffedb2}))
 flare.position.set(0,.042,-.203);rig.add(flare)
 const shell=casing('9mm');rig.add(shell)
 let lastShot=-1,age=1
 function update(p,t,aspect){
  camera.aspect=aspect;camera.updateProjectionMatrix()
  const a=p.ads,reload=p.loading?Math.sin(Math.PI*p.loading/1.85):0,bob=p.motion*(1-a*.82),run=p.run
  const kick=p.kick
  const x=aspect<1?.058:.105
  rig.position.set(lerp(x+Math.sin(p.step)*.012*bob,0,a)+p.swayX*(1-a),lerp(-.134+Math.sin(t*2.2)*.002+Math.cos(2*p.step)*.008*bob,-.061,a)-run*.036+reload*.009+kick*.023+p.swayY*(1-a),-.445+.053*a+kick*.045)
  rig.rotation.set(.065*(1-a)-run*.29+.12*reload+kick*.24,.185*(1-a)+.29*run+reload*.62,-.059*(1-a)-reload*.83-.19*run+Math.sin(p.step)*.013*bob,'YXZ')
  const k=Math.pow(reload,3)
  mag.position.y=-6.55*k;mag.position.x=1.6*k
  slide.position.x=!p.mag&&reload<.3?1.18:1.18*clamp(kick*1.82)
  trigger.position.x=.13*kick
  pose(k)
  flare.visible=kick>.55;flash.intensity=flare.visible?.43:0
  if(lastShot!==p.shot){age=p.shot?t: -2;lastShot=p.shot}
  const dt=t-age
  shell.visible=dt>=0&&dt<.38
  if(shell.visible){
   shell.position.set(.018+dt*1.4,.046+dt*.82-3.7*dt*dt,-.035+dt*.53)
   shell.rotation.set(dt*21,dt*19,dt*38)
  }
 }
 return {scene,camera,update}
}
