import * as T from 'three'
import {H,dist,wrap,clamp,lerp,zone} from './space.js'
import {crowd} from './crowd.js'
import {profiles,reaction,face,nextShot} from './encounter.js'
import {Person} from './actors.js'
import {V,library,geo} from './assets.js'
import {Routes} from './routes.js'
import {parking} from './parking.js'
import {loadouts,casing} from './equipment.js'
const rand=(l,h)=>lerp(l,h,Math.random())
const pick=list=>list[Math.floor(Math.random()*list.length)]
const to=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z)
const floor=p=>p.y>H/2?1:0
const location=a=>zone(a.x,a.z)+(floor(a)?', upper gallery':', ground floor')
const CAPACITY=17,RESERVE=68
// Use skin influence at the exact point struck. This works while crouching,
// turning or moving up a ramp, independent of model height.
export function isHeadHit(a,hit){
 const {skinIndex,skinWeight}=a.model.geometry.attributes
 const bones=a.model.skeleton.bones
 let influence=0
 for(const [k,i] of [hit.face.a,hit.face.b,hit.face.c].entries()){
  const factor=hit.barycoord.getComponent(k)
  for(let j=0;j<4;j++){
   const bone=bones[skinIndex.getComponent(i,j)]
   if(bone===a.j.Head||bone===a.j.HeadTop_End)influence+=factor*skinWeight.getComponent(i,j)
  }
 }
 return influence>.43
}
export class Session{
 constructor(world,scene,camera,sound,settings,finish){
  this.world=world;this.scene=scene;this.camera=camera;this.sound=sound;this.settings=settings;this.finish=finish
  this.actors=[];this.effects=[];this.raycaster=new T.Raycaster()
  this.routes=new Routes(world.space)
  const soft=new T.MeshBasicMaterial({color:0x140f0d,map:world.shadowMap,transparent:true,opacity:.8,depthWrite:false})
  this.shadowBatch=new T.InstancedMesh(new T.PlaneGeometry(1.55,1.18),soft,38)
  // One bounded draw for shot marks, even during long sessions with refills.
  this.impacts=new T.InstancedMesh(new T.SphereGeometry(.045,5,4),new T.MeshBasicMaterial({color:0x201b1a}),128)
  this.impacts.count=0;this.impacts.frustumCulled=false;this.impacts.instanceMatrix.setUsage(T.DynamicDrawUsage)
  this.impactMatrix=new T.Matrix4();scene.add(this.impacts)
  this.shadowBatch.instanceMatrix.setUsage(T.DynamicDrawUsage)
  this.shadowBatch.frustumCulled=false;scene.add(this.shadowBatch)
 }
 get space(){return this.lot?.space||this.sandbox?.targets?.space||this.world.space}
 get activeScene(){return this.lot?.scene||this.scene}
 shadows(){
  this.crowd?.update(this.settings.reflections!==false)
  const batch=this.shadowBatch
  batch.count=0
  for(let a of this.actors)if(a.root.visible){
   a.shadow.updateMatrix()
   batch.setMatrixAt(batch.count++,a.shadow.matrix)
  }
  batch.instanceMatrix.needsUpdate=true
 }
 leaveLot(){
  this.lot?.dispose();this.lot=null;this.transition=0
 }
 release(){
  this.sandbox?.dispose();this.sandbox=null
  this.leaveLot();this.world.release()
  this.crowd?.dispose();this.crowd=null
  this.sound.reset?.()
  this.impacts.count=0;this.impactIndex=0
  for(let a of this.actors)a.remove(this.scene)
  for(const o of this.effects){
   this.scene.remove(o)
   if(o.isMesh){o.material.dispose();if(!o.userData.shared||o.geometry!==geo.eq_ammo_9mm)o.geometry.dispose()}
  }
  this.effects=[];this.actors=[];this.shadowBatch.count=0
  this.enemy=null;this.shells=[];this.drop=null
 }
 begin(sandbox=null){
  this.release()
  this.sandbox=sandbox
  this.p={x:0,z:6.5,y:0,yaw:0,pitch:.112,vx:0,vz:0,head:1.61,lean:0,low:false,hp:100,ads:0,run:0,motion:0,step:0,kick:0,damage:0,swayX:0,swayY:0,mag:CAPACITY,reserve:RESERVE,loading:0,delay:0,hits:0,shot:0}
  this.timer=0;this.lastRadio=0;this.hit=0;this.prompt='';this.heard=null;this.command=0;this.called=0;this.evacuated=0;this.losses=0;this.ending=0;this.result='';this.finished=false
  this.nextGun=sandbox?.gun||pick(Object.keys(loadouts).filter(k=>k!==this.previous?.gun))
  this.transition=0;this.fade=0;this.firedAtHead=false;this.incoming=false
  // Indoor demonstrations do not need to construct the parking lot.
  if(sandbox&&sandbox.id!=='entry'){this.message=null;return}
  this.lot=parking()
  this.radio('Dispatch','Proceed to the south entrance. Open the doors to enter.',4.3)
  this.move(.01,{})
 }
 outside(dt,input){
  const p=this.p
  if(this.transition){
   this.transition+=dt
   this.lot.slide(this.transition)
   this.fade=clamp((this.transition-.42)*2.3)
   this.move(dt,{})
   if(this.transition>=.91){if(this.loadInterior)this.loadInterior();else this.enter()}
   return
  }
  this.move(dt,input)
  const near=Math.abs(p.x)<2.65&&p.z<-17.05
  this.prompt=near?(matchMedia('(pointer:coarse)').matches?'[OPEN]  Enter mall':'[F]  Open doors'):''
  if(near&&input.KeyF){
   this.transition=.001;this.prompt='';this.message.until=0
   this.sound.click();this.sound.sound('noise',.21,2100,320,.79,0,.1)
   this.sound.sound('sine',.12,635,635,.23)
  }
 }
 enter(){
  this.leaveLot()
  Object.assign(this.p,{x:0,y:0,z:57.06,vx:0,vz:0,yaw:0,pitch:-.014,run:0,lean:0})
  this.incoming=true;this.lastRadio=.65
  this.enteredAt=this.timer
  this.move(.01,{})
  const place=(id,n,role,gun)=>{
   const a=new Person(id,n.x,n.z,role,this.scene,gun)
   a.y=n.y;this.actors.push(a)
   return a
  }
  const ids=Object.keys(library.meshes).filter(k=>/^[MF]\d+$/.test(k)&&!['M17','F18'].includes(k))
  const entry=[[-3.35,45],[2.6,41],[-7.87,36],[4,32],[1.7,29],[-1.45,24]]
  const start=this.routes.random(Math.random()<.5?0:1,n=>Math.abs(n.x)<15&&n.z<34&&n.z>-51&&(n.y||entry.every(([x,z])=>Math.hypot(n.x-x,n.z-z)>2))&&(!this.previous||dist(n,this.previous)>9))
  const id=pick(ids.filter(k=>k!==this.previous?.id)),gun=this.nextGun
  if(!this.sandbox)this.previous={x:start.x,z:start.z,id,gun}
  const e=this.enemy=place(id,start,'subject',gun)
  Object.assign(e,{hp:2,cool:0,rounds:profiles[gun].capacity,burst:0,reloadTime:0,ambientWait:rand(.45,.95),target:null,see:0,timer:0,danger:this.timer+26,rest:0,route:'',coverCooldown:0,exposed:0,alarmed:false})
  this.roam()
  e.animate(.02,true)
  const pool=ids.filter(k=>k!==id)
  for(let i=0;i<(this.sandbox?.population??37);i++){
   const upper=i>=21
   const n=i<entry.length?this.routes.near({x:entry[i][0],z:entry[i][1],y:0}):
    this.routes.random(+upper,v=>Math.abs(v.x)<15.35&&this.actors.every(a=>floor(a)!==+upper||dist(a,v)>1.7))
   const a=place(pool[i%pool.length],n,'civilian')
   a.pace=rand(2.71,4.39);a.react=i<3?0:rand(.12,1.25);a.foot=rand(.18,.6)
   a.scan=rand(0,.19);a.panic=0;a.reroute=0
   const exposed=this.unsafe(a)
   if(exposed){a.react=0;a.panic=2.5}
   a.evade=n.z>e.z?1:-1
   if(Math.abs(n.z-e.z)<6||Math.abs(n.z)>38)a.evade=Math.sign(n.z)||1
   // Some civilians use gallery exits. The rest descend and continue to street level.
   a.exitLevel=upper&&Math.abs(n.z)>32?1:0
   if(exposed)this.evacuate(a)
   else if((i===3||i===2||i%5===2)&&!this.space.clear(e,a,1.39,1.1)){
    a.state='hide';a.yaw=to(a,e);a.goal=n;a.hold=rand(2.5,6)
   }else if(i%3===1&&i>5){
    const path=this.routes.cover(a,e,this.actors)
    if(path){this.routes.assign(a,path);a.state='sheltering';a.hold=rand(1.8,4.5)}
    else this.evacuate(a)
   }else this.evacuate(a)
   if(a.path?.length>1)a.yaw=to(a,a.path[1])
   if(!a.react&&a.state==='flee')a.speed=a.pace
   a.animate(.04,true)
  }
  if(this.sandbox)this.sandbox.prepare(this)
  else this.radio('Dispatch','Shots reported in '+location(e)+'. Protect civilians.',4.6)
  for(const a of this.actors)a.root.updateMatrixWorld(true)
  if(!this.world.cpu)this.crowd=crowd(this.actors,this.scene,this.camera)
  this.shadows()
 }
 unsafe(a){
  const e=this.enemy
  if(!e||e.state==='down'||e.state==='safe')return false
  const r=Math.hypot(a.x-e.x,a.z-e.z,a.y-e.y)
  if(r<5)return true
  if(r>38)return false
  return this.space.clear(e,a,1.39-e.low*.53,a.height*(.81-a.low*.21))
 }
 evacuate(a){
  let exit=a.exitLevel*2+ +(a.evade>0)
  a.state='flee';a.hold=0
  this.routes.assign(a,this.routes.escape(a,exit,this.enemy))
  a.reroute=.65
 }
 roam(){
  const a=this.enemy
  const other=Math.random()<.33
  const dest=this.routes.random(other?1-floor(a):floor(a),n=>Math.abs(n.x)<15&&dist(a,n)>8&&dist(a,n)<35&&n.z<45)
  this.routes.assign(a,this.routes.path(a,dest))
  a.route='roam';a.timer=Math.min(30,a.path.length*.26+2);a.state='moving'
 }
 radio(from,text,length=3){
  this.message={from,text,until:this.timer+length}
  if(from==='Dispatch'||from==='Control')this.sound.radio()
 }
 look(dx,dy){
  const p=this.p,k=this.settings.sensitivity*.000022*(1-p.ads*.47)
  p.yaw=wrap(p.yaw-dx*k);p.pitch=clamp(p.pitch-dy*k*(this.settings.invert?-1:1),-1.35,1.35)
  p.swayX=clamp(p.swayX-dx*.000055,-.023,.023);p.swayY=clamp(p.swayY+dy*.00006,-.021,.021)
 }
 move(dt,input){
  const p=this.p,k=1-Math.exp(-dt*13)
  let forward=(+!!input.KeyW-!!input.KeyS)-(input.z||0),strafe=(+!!input.KeyD-!!input.KeyA)+(input.x||0)
  let len=Math.hypot(forward,strafe)
  const leaning=+!!input.KeyE-!!input.KeyQ
  const low=p.low||input.ControlLeft
  const sprint=(input.ShiftLeft||input.sprint)&&!low&&!input.aim&&len>.5&&!leaning
  p.ads=lerp(p.ads,input.aim&&p.loading<=0?1:0,k)
  p.run=lerp(p.run,+!!sprint,k);p.head=lerp(p.head,low?.99:1.63,k);p.motion=lerp(p.motion,Math.min(1,len),k)
  const speed=(sprint?5.65:low?1.72:input.aim?1.92:3.44)/Math.max(1,len)
  const sin=Math.sin(p.yaw),cos=Math.cos(p.yaw)
  p.vx=lerp(p.vx,(-sin*forward+cos*strafe)*speed,k)
  p.vz=lerp(p.vz,(-cos*forward-sin*strafe)*speed,k)
  let steps=Math.max(1,Math.ceil(dt*speed/.1)),prev=this.p.step
  for(let i=0;i<steps;i++)this.space.move(p,p.vx*dt/steps,p.vz*dt/steps)
  let stride=Math.hypot(p.vx,p.vz)*dt
  p.step+=stride*(sprint?2.77:3.76)
  if(Math.floor(prev/Math.PI)!==Math.floor(p.step/Math.PI))this.sound.step(p.y>0&&p.y<H?'Stairs':p.y>=H?'Metal':Math.abs(p.x)>15.6?'Wood':'Stone',low?.19:sprint?.64:.4)
  const lean=leaning*.46
  p.lean=lerp(p.lean,this.space.blocked(p.x+cos*lean,p.z-sin*lean,p.y,.16)?0:lean,k)
  p.swayX*=1-k;p.swayY*=1-k;p.kick*=Math.exp(-dt*13);p.damage=Math.max(0,p.damage-dt*.9)
  p.delay=Math.max(0,p.delay-dt)
  if(p.loading>0){
   p.loading=Math.max(0,p.loading-dt)
   if(!p.loading){let n=Math.min(CAPACITY-p.mag,p.reserve);p.mag+=n;p.reserve-=n}
  }
  const cam=this.camera
  cam.position.set(p.x+cos*p.lean,p.y+p.head+Math.cos(2*p.step)*.019*p.motion*(1-p.ads*.8),p.z-sin*p.lean)
  cam.rotation.set(p.pitch+p.kick*.034,p.yaw,-p.lean*.27,'YXZ')
  const fov=lerp(this.settings.fov,42,p.ads)+p.run*5
  if(Math.abs(cam.fov-fov)>.001){cam.fov=fov;cam.updateProjectionMatrix()}
  cam.updateMatrixWorld(true)
 }
 reload(){
  const p=this.p
  if(p.loading||p.mag===CAPACITY||!p.reserve)return
  p.loading=1.85;this.sound.click(.1);this.sound.click(.94);this.sound.click(1.48)
 }
 visible(a){
  const o=this.camera.position
  return this.space.clear(o,a,0,a.height*(.81-.32*a.low))
 }
 focus(){
  const o=this.camera.position,d=this.camera.getWorldDirection(V())
  let nearest=Infinity,who=null
  for(let a of this.actors){
   if(!a.root.visible||a.state==='down')continue
   const x=a.x-o.x,z=a.z-o.z
   if(x*x+z*z>(a===this.enemy?225:81))continue
   const y=a.y+a.height*(.69-a.low*.3)-o.y,l=Math.sqrt(x*x+y*y+z*z),v=(x*d.x+y*d.y+z*d.z)/(l||1)
   if(l>(a===this.enemy?15:9)||v<(l<3?.72:.956)||!this.visible(a))continue
   const score=(1-v)*120+l*.14+(a===this.enemy?-2:0)
   if(score<nearest){who=a;nearest=score}
  }
  return who
 }
 shoot(){
  if(this.finished||this.ending||this.transition)return
  const p=this.p
  if(p.delay>0||p.loading>0||p.run>.55)return
  if(!p.mag){this.sound.click();this.reload();return}
  p.mag--;p.shot++;p.delay=.16;p.kick=1
  const d=this.camera.getWorldDirection(V()),o=this.camera.position
  const spread=(1-p.ads)*(.002+p.motion*.01)
  d.x+=rand(-spread,spread);d.y+=rand(-spread,spread);d.normalize()
  this.sound.shot()
  if(this.lot)return
  const ray=this.raycaster;ray.set(o,d)
  let length=this.space.ray(o.x,o.y,o.z,d.x,d.y,d.z,160,true),hit,part
  for(const a of this.actors){
   if(!a.root.visible||a.state==='down')continue
   if(ray.ray.distanceSqToPoint(V(a.x,a.y+a.height*.5,a.z))>1.8)continue
   a.root.updateMatrixWorld(true)
   const face=ray.intersectObject(a.model,false)[0]
   if(face&&face.distance<length){hit=a;length=face.distance;part=face}
  }
  if(hit){
   if(hit!==this.enemy){
    this.losses++;hit.fall(this.space,d)
    this.ending=2;this.result='Friendly fire'
    this.radio('Control','Cease fire. A civilian was hit.',2);return
   }
   p.hits++;this.hit=.22;this.firedAtHead=isHeadHit(hit,part)
   hit.hp=this.firedAtHead?0:hit.hp-1;hit.cool=Math.max(hit.cool,.15)
   if(!hit.hp){this.resolve(false,d);return}
  }else if(length<130){
   const batch=this.impacts
   const at=V().copy(o).addScaledVector(d,length-.016)
   batch.setMatrixAt(this.impactIndex,this.impactMatrix.makeTranslation(at.x,at.y,at.z))
   this.impactIndex=(this.impactIndex+1)%batch.instanceMatrix.count
   batch.count=Math.min(batch.count+1,batch.instanceMatrix.count)
   batch.instanceMatrix.needsUpdate=true
  }
  this.enemy.alert=5
  if(hit||dist(p,this.enemy)<26)this.enemy.alarmed=true
 }
 resolve(surrender,d){
  const e=this.enemy
  e.flashTime=0;e.fireLight.intensity=0
  if(surrender){e.state='safe';e.speed=0;e.gun.visible=false}
  else e.fall(this.space,d)
  this.ending=2.65;this.result=surrender?'Suspect surrendered':'Threat stopped'
  this.radio('Control',surrender?'Weapon down. Suspect in custody.':'Threat stopped. Medical teams moving in.',2.7)
  // The dropped weapon shares geometry with the suspect's model.
  const gun=e.gun.clone()
  gun.visible=true
  e.gun.getWorldPosition(gun.position)
  const from=e.gun.getWorldQuaternion(gun.quaternion).clone()
  const to=new T.Quaternion().setFromEuler(new T.Euler(0,e.yaw+.29,Math.PI/2,'YXZ'))
  const offset=V(-Math.cos(e.yaw)*.46,0,Math.sin(e.yaw)*.46)
  const end=gun.position.clone().add(offset)
  if(this.space.blocked(end.x,end.z,e.y,.15))end.copy(gun.position)
  const y=this.space.ray(end.x,gun.position.y,end.z,0,-1,0,gun.position.y+1)
  end.y=Math.max(.035,gun.position.y-y+.036)
  this.drop={gun,from,to,end,origin:gun.position.clone(),elapsed:0}
  this.scene.add(gun);this.effects.push(gun)
 }
 end(reason){this.finished=true;this.result=reason;this.finish(this)}
 civilians(dt){
  const p=this.p
  for(const a of this.actors){
   if(!a.root.visible||a.role!=='civilian'||a.state==='down')continue
   a.scan-=dt;a.panic-=dt;a.reroute-=dt
   if(a.scan<=0){
    // Stagger sight checks across the crowd. A gunman approaching a
    // hiding place or an escape corridor invalidates the old plan.
    a.scan=rand(.12,.26)
    const e=this.enemy
    const distance=Math.hypot(a.x-e.x,a.z-e.z,a.y-e.y)
    if((a.state!=='flee'||distance<16)&&this.unsafe(a)){
     a.react=0;a.panic=2.4
     const next=a.path?.[Math.min(a.cursor+10,a.path.length-1)]
     const closing=next&&Math.hypot(next.x-e.x,next.z-e.z,next.y-e.y)<distance-.7
     if(a.state!=='flee'||a.reroute<=0&&(closing||distance<4))this.evacuate(a)
    }
   }
   if(a.state==='hide'){
    a.hold-=dt
    if(a.hold>0)continue
    this.evacuate(a);a.react=0
   }
   a.react-=dt
   if(a.react>0)continue
   const speed=a.panic>0?Math.max(a.pace,4.45):a.pace
   if(this.routes.follow(a,dt,speed,this.actors)){
    if(a.state==='sheltering'&&!this.unsafe(a)&&!this.space.clear(this.enemy,a,1.39,1.1)){
     a.state='hide';a.speed=0;continue
    }
    if(Math.abs(a.z)>56&&Math.abs(a.x)<4){a.root.visible=false;a.root.removeFromParent();a.model.skeleton.dispose();a.path=null;this.evacuated++;continue}
    this.evacuate(a);continue
   }
   a.foot-=dt
   if(a.foot<=0){
    a.foot=rand(.28,.38);let r=Math.hypot(dist(a,p),p.y-a.y)
    if(r<9)this.sound.step(a.y>0&&a.y<H?'Stairs':a.y===H?'Metal':'Stone',.17*(1-r/10),clamp((a.x-p.x)/7,-1,1))
   }
  }
 }
 seekCover(a){
  a.alarmed=false;a.exposed=0;a.coverCooldown=rand(4.8,7.8)
  if(a.y>0&&a.y<H){a.coverCooldown=.8;return false}
  const path=this.routes.cover(a,this.p,this.actors)
  if(!path){a.coverCooldown=1.1;return false}
  this.routes.assign(a,path);a.route='cover';a.timer=6;a.state='moving'
  return true
 }
 // Pick from visible, living actors only when a new contact is needed.
 nearbyCivilian(a){
  let closest=null,range=20
  for(const c of this.actors){
   if(c.role!=='civilian'||!c.root.visible||c.state==='down')continue
   const r=Math.hypot(a.x-c.x,a.y-c.y,a.z-c.z)
   if(r<range&&this.space.clear(a,c,1.39,c.low>.5?.81:1.3)){closest=c;range=r}
  }
  return closest
 }
 hostile(dt){
  const a=this.enemy,p=this.p,view=this.camera.position
  const r=Math.hypot(dist(view,a),a.y-view.y),bearing=to(a,view)
  a.late=a.cool>0?Math.max(0,dt-a.cool):0
  a.cool=Math.max(0,a.cool-dt);a.reloadTime=Math.max(0,a.reloadTime-dt)
  a.ambientWait-=dt;a.alert-=dt;a.timer-=dt;a.rest-=dt;a.coverCooldown-=dt
  a.flashTime=Math.max(0,a.flashTime-dt)
  const visible=r<38&&this.space.clear(a,view,1.39-a.low*.53,0)
  if(visible&&(Math.abs(wrap(a.yaw-bearing))<1.47||r<9||a.alert>0||p.run>.6&&r<20||this.command>0))a.alert=4
  const engaged=a.alert>0&&visible
  a.exposed=engaged?a.exposed+dt:Math.max(0,a.exposed-dt)
  let target=engaged?view:null
  // Only a real reload carries over from background gunfire into contact
  // with the officer. Recheck visibility during every burst.
  if(!engaged&&a.route!=='cover'&&a.state!=='cover'&&!this.command&&a.ambientWait<=0){
   const c=a.target
   if(c&&c!==view&&c.root.visible&&c.state!=='down'&&dist(a,c)<21&&this.space.clear(a,c,1.39,c.low>.5?.81:1.3))target=c
   else target=this.nearbyCivilian(a)
   if(!target)a.ambientWait=.32
  }
  if(a.target!==target){
   if(engaged)a.cool=Math.min(a.cool,Math.max(0,reaction-dt))
   // A new sighting interrupts a long dash to cover. Complete the
   // existing route after one trigger cycle or when sight is lost.
   a.interruptRun=engaged&&a.route==='cover'&&a.reloadTime===0
   a.target=target;a.see=0;a.burst=0;a.late=0
  }
  a.see=target?a.see+dt:0
  a.aimAngle=target?Math.atan2(a.y+1.39-target.y-(engaged?0:target.low>.5?.81:1.3),dist(a,target)):0
  if(a.state==='cover'){
   if(!engaged&&a.timer>0&&!this.command){face(a,bearing,dt);return}
   a.state='stand';a.route='';a.timer=.58
  }
  if(a.route!=='cover'&&a.coverCooldown<=0&&!this.command&&!a.burst&&
    (a.alarmed&&(!engaged||a.see>.87)||a.exposed>2.3))this.seekCover(a)
  if(a.route==='cover'&&!this.command&&!a.interruptRun){
   if(a.timer<=0||this.routes.follow(a,dt,3.96)){
    a.state='cover';a.route='';a.speed=0;a.timer=rand(.65,1.25);a.see=0
   }
   return
  }
  if(!target&&!this.command){
   if(a.rest<=0){
    if(a.timer<=0||!a.path)this.roam()
    if(this.routes.follow(a,dt,3.34)){a.timer=0;a.rest=.6}
   }else a.speed=0
   return
  }
  a.speed=0;a.state='stand'
  const aligned=face(a,engaged||!target?bearing:to(a,target),dt)
  if(!target||!aligned||a.see+1e-7<reaction||a.cool>1e-7||a.reloadTime>0||this.command>0)return
  const shot=nextShot(a)
  if(!a.burst)a.interruptRun=false
  const direction=wrap(Math.atan2(a.x-p.x,p.z-a.z)+p.yaw)
  this.sound.shot(r,Math.sin(direction));a.flashTime=.062
  this.heard={x:a.x,y:a.y,z:a.z,time:this.timer}
  this.eject(a)
  if(!engaged){
   if(!a.burst)a.ambientWait=rand(.85,1.65)
   if(this.timer<a.danger)return
   target.fall(this.space,V(target.x-a.x,target.y-a.y,target.z-a.z));this.losses++
   this.radio('Dispatch','Civilian down. Last shot in '+location(a)+'.')
   a.danger=this.timer+19;a.ambientWait=1
   if(this.losses>=3){this.ending=2;this.result='Civilians lost'}
   return
  }
  const chance=clamp(.86-r*.014-p.run*.13-(p.low?.1:0)-shot*.13,.1,.9)
  if(Math.random()<chance){
   const damage=profiles[a.gunId].damage*(this.settings.difficulty==='Tactical'?1:.6)
   p.hp=Math.max(0,p.hp-Math.round(damage));p.damage=1
   p.pitch+=.032
   if(!p.hp)this.end('Officer down')
  }else this.sound.sound('noise',.32,6500,1170,.29,Math.random()>.5?1:-1,.12)
 }
 eject(a){
  let m
  if(this.shells.length<8){
   m=casing(a.gun.userData.ammo);m.userData.shared=true
   this.scene.add(m);this.effects.push(m)
  }else m=this.shells.shift()
  m.position.set(a.x,a.y+1.31,a.z);m.userData.v=V(Math.cos(a.yaw)*1.46,.78,-Math.sin(a.yaw)*1.46)
  m.userData.ground=a.y+.014;this.shells.push(m)
 }
 canDirect(){
  return !this.lot&&(this.focus()===this.enemy||this.actors.some(c=>c.role==='civilian'&&c.state==='hide'&&dist(c,this.p)<11&&this.visible(c)))
 }
 action(dt,input){
  const a=this.focus(),p=this.p
  this.prompt=p.loading?'Reloading':!p.mag?'[R]  Reload':''
  const f=matchMedia('(pointer:coarse)').matches?'CALL':'F'
  if(a===this.enemy){
   this.prompt=this.command>0?'Compliance  '+Math.floor(100*this.command)+'%':'Hold ['+f+']  Order surrender'
   if(input.KeyF){
    if(!this.command)this.radio('Officer','Police! Drop the weapon!',1.6)
    this.command+=dt/(p.ads>.58?1.15:1.87)
    if(this.command>=1)this.resolve(true)
    return
   }
  }else if(a&&a.state==='hide')this.prompt='['+f+']  Direct to exit'
  this.command=0
  if(dist(p,{x:0,z:54})<2.6&&!p.loading&&p.reserve<RESERVE){
   this.prompt='[F]  Refill reserve'
   if(input.KeyF){p.reserve=RESERVE;this.sound.click();this.lastRadio=1.6;this.radio('Officer','Reserve replenished.',1.5)}
   return
  }
  if(input.KeyF&&this.lastRadio<=0){
   this.lastRadio=1.6
   let count=0
   for(let c of this.actors)if(c.state==='hide'&&dist(c,p)<11&&this.visible(c)){
    c.react=rand(.15,.52);c.evade=c.z>=this.enemy.z?1:-1;this.evacuate(c);if(!c.directed){count++;c.directed=true}
   }
   if(count){this.called+=count;this.radio('Officer','Move to the exits!  •  '+count+' directed to safety',2.1)}
   else if(this.command===0)this.radio('Officer','Police! Move to the exits!',1.35)
   this.enemy.alert=dist(this.enemy,p)<21?4:this.enemy.alert
  }
 }
 tick(dt,input){
  if(this.finished)return
  this.timer+=dt;this.lastRadio-=dt;this.hit-=dt
  if(this.lot){this.outside(dt,input);return}
  this.fade=Math.max(0,this.fade-dt*3.4)
  if(this.incoming&&!input.KeyF)this.incoming=false
  if(!this.sandbox&&this.timer-this.enteredAt>=5.2&&this.timer-this.enteredAt-dt<5.2&&!this.ending&&this.message.until<this.timer){
   const touch=matchMedia('(pointer:coarse)').matches
   this.radio('Control',touch?'Tap CALL near civilians. Hold CALL to demand surrender.':'F directs civilians. Hold F for surrender. M opens the map.',4.7)
  }
  this.move(dt,input)
  if(this.ending>0){
   this.prompt=''
   // Keep the result visible for inspection until a new feature is chosen.
   if(!this.sandbox)this.ending-=dt
   if(this.ending<=0){this.end(this.result);return}
  }else{
   if(!this.incoming)this.action(dt,input)
   if(!this.ending&&this.sandbox?.live!==false)this.hostile(dt)
  }
  this.sandbox?.update(this)
  this.civilians(dt)
  for(const a of this.actors){
   if(!a.root.visible)continue
   const r=dist(this.p,a)
   a.skip+=dt
   if(r>31&&a!==this.enemy&&!a.ragdoll&&a.skip<(r>57?.083:.041))continue
   a.animate(a.skip);a.skip=0
   a.root.updateMatrixWorld(true)
  }
  if(this.drop){
   const u=this.drop
   u.elapsed+=dt
   const t=clamp(u.elapsed/Math.sqrt(Math.max(.01,u.origin.y-u.end.y)/4.905))
   u.gun.position.lerpVectors(u.origin,u.end,t)
   u.gun.position.y=lerp(u.origin.y,u.end.y,t*t)
   u.gun.quaternion.slerpQuaternions(u.from,u.to,t)
   u.gun.updateMatrixWorld(true)
   if(t===1){this.drop=null;this.sound.click()}
  }
  for(const shell of this.shells){
   const u=shell.userData
   if(shell.position.y<=u.ground)continue
   u.v.y-=dt*9.81;shell.position.addScaledVector(u.v,dt);shell.rotation.x+=dt*18
   if(shell.position.y<u.ground){shell.position.y=u.ground;shell.rotation.x=Math.PI/2}
   shell.updateMatrixWorld(true)
  }
  this.shadows()
 }
}
