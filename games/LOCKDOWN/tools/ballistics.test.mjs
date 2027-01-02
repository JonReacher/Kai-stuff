import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3,Mesh,Group} from 'three'
import {catalog} from './release/armory/catalog.mjs'
import {shotPattern,trackSuspect,playerVolley,suspectVolley,nearPass} from './release/incident/ballistics.mjs'
import {shotIndoors,gunshot,incomingSound} from './release/incident/audio.mjs'
import {muzzlePulse,muzzleBloom} from './release/incident/flash.mjs'

function seeded(){
  let n=1234
  return ()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296)
}

test('A newly spotted target gets a reaction delay, a bounded turn and smooth vertical tracking',()=>{
  for(const fps of [20,60,144]){
    const actor={x:0,y:0,z:0,yaw:Math.PI-.05,low:0,aimAngle:0}
    const target={x:-12,y:5,z:1}
    let aligned=false
    for(let i=1;i<=2*fps;i++){
      const previous=actor.yaw
      actor.see=i/fps
      aligned=trackSuspect(actor,target,{head:1.63},1/fps)
      const delta=actor.yaw-previous
      assert.ok(delta>=-1e-9&&delta<=2.3/fps+1e-9)
      if(actor.see<=.16)assert.equal(delta,0)
      if(actor.see<.8)assert.equal(aligned,false)
    }
    assert.ok(aligned&&actor.yaw>Math.PI&&actor.aimAngle<-.2)
  }
})

test('Only shotguns spread, with eight unit rays around the actual aim at any heading',()=>{
  for(const aim of [new Vector3(0,0,-1),new Vector3(-1,.4,.1).normalize(),new Vector3(0,1,0)]){
    assert.deepEqual(shotPattern(aim,false),[aim])
    const rays=shotPattern(aim,true,seeded())
    assert.equal(rays.length,8)
    for(const dir of rays){
      assert.ok(Math.abs(dir.length()-1)<1e-10)
      assert.ok(dir.angleTo(aim)<.015)
    }
    assert.ok(rays[7].angleTo(aim)>.014)
    assert.ok(rays.some(r=>r.angleTo(rays[7])>.02))
  }
})

test('A head hit is lethal and a neck hit scales damage, including single pellets and armor',()=>{
  function fire(id,contacts,critical,health=100,neck=false){
    const enemy={hp:health,x:0,y:0,z:0,height:1.83,root:{visible:true,updateMatrixWorld(){}},cool:0}
    let casts=0,resolutions=0
    const s={p:{x:0,z:6,hits:0},actors:[enemy],enemy,
      space:{ray:()=>160},
      raycaster:{set(){},ray:{distanceSqToPoint:()=>0},intersectObject:()=>++casts<=contacts?[{distance:6}]:[]},
      resolve(){resolutions++}}
    playerVolley(s,{gun:catalog.guns.find(g=>g.id===id)},new Vector3(0,1.3,6),new Vector3(0,0,-1),()=>critical,()=>neck,()=>.5)
    return [casts,enemy.hp,s.p.hits,resolutions]
  }
  for(const [gun,hp] of Object.entries({g17:60,g19:65,fn509:56,custom9:62,mp7:79,ar15:43,ak74:37,m1911:40,deagle:10,revolver:25})){
    assert.deepEqual(fire(gun,1,false),[1,hp,1,+(hp<=27)],gun)
    assert.deepEqual(fire(gun,1,true),[1,0,1,1],gun)
  }
  assert.deepEqual(fire('benelli',1,false),[8,80,1,0])
  assert.deepEqual(fire('benelli',1,true),[8,0,1,1])
  assert.deepEqual(fire('benelli',3,false),[8,40,1,0])
  assert.deepEqual(fire('benelli',4,false),[8,20,1,1])
  assert.deepEqual(fire('benelli',2,true),[8,0,1,1])
  for(const id of ['g17','ar15','benelli']){
    assert.deepEqual(fire(id,1,true,120),[id==='benelli'?8:1,0,1,1])
    const hp=120-Math.round(catalog.guns.find(g=>g.id===id).damage*1.75)
    assert.deepEqual(fire(id,1,false,120,true),[id==='benelli'?8:1,hp,1,+(hp<=27)])
  }
  assert.deepEqual(fire('g17',1,false,120),[1,80,1,0])
  assert.deepEqual(fire('benelli',8,false),[8,0,1,1])
})

test('A shell traces each impact against cover and credits one hit on paper',()=>{
  let casts=0,poses=0
  const marks=[],impacts=[]
  const enemy={hp:100,x:0,y:0,z:-6,height:1.8,root:{visible:true,updateMatrixWorld(){poses++}},cool:0}
  const s={p:{x:0,z:0,hits:0,yaw:0},actors:[enemy],enemy,sound:{impact:(...args)=>impacts.push(args)},
    space:{ray(){casts++;return 5}},
    raycaster:{set(){},ray:{distanceSqToPoint:()=>0},intersectObject:()=>[{distance:6}]},
    impacts:{count:0,instanceMatrix:{count:12},setMatrixAt(i,xyz){marks[i]=xyz}},
    impactMatrix:{makeTranslation:(...xyz)=>xyz},impactIndex:0,
    sandbox:{targets:{positions:[[0,-5]]},hits:0}}
  playerVolley(s,{gun:catalog.guns.find(g=>g.id==='benelli')},new Vector3(0,1.48,0),new Vector3(0,0,-1),()=>false,()=>false)
  assert.deepEqual([casts,poses,enemy.hp,s.p.hits,s.sandbox.hits],[8,1,100,0,1])
  assert.equal(impacts.length,1)
  assert.equal(impacts[0][0],5)
  assert.ok(Math.abs(impacts[0][1])<.016)
  assert.equal(marks.length,8)
  assert.equal(new Set(marks.map(xyz=>xyz.join(','))).size,8)
})

function encounter(metres,gunId='usp'){
  const eye=new Vector3(0,1.63,metres),heard=[]
  const enemy={x:0,y:0,z:0,gunId,aimAngle:0,low:0,see:2,yaw:0}
  const p={x:0,y:0,z:metres,head:1.63,run:0,hp:100,yaw:0,pitch:0}
  for(let i=0;i<30;i++)trackSuspect(enemy,eye,p,.04)
  return {camera:{position:eye},end(result){this.result=result},p,enemy,heard,timer:1,settings:{difficulty:'Tactical'},
    sound:{weapon:(...args)=>heard.push(args),ring:()=>heard.push(['ring'])},space:{ray:()=>160}}
}

test('Actual dispersed shots can miss, including first shots, and cover stops damage and close-pass audio',()=>{
  const sample=(range,burst)=>{
    const s=encounter(range),random=seeded()
    let hits=0
    for(let i=0;i<1000;i++){
      s.p.hp=100
      hits+=suspectVolley(s,s.camera.position,true,burst,23,random)
    }
    return hits
  }
  const close=sample(4,0),far=sample(20,0)
  assert.ok(close<850&&close>450&&far>50&&far<close)
  assert.ok(sample(20,3)<far)
  const s=encounter(10)
  s.space.ray=()=>5
  for(let i=0;i<10;i++)assert.equal(suspectVolley(s,s.camera.position,true,0,23,seeded()),0)
  assert.equal(s.p.hp,100)
  assert.ok(!s.p.bleed)
  assert.deepEqual(s.heard,[])
})

test('A burst leaves one mist effect per actual civilian injury and none during the grace period',()=>{
  const s=encounter(4)
  const target={x:0,y:0,z:4,height:1.8,low:0}
  s.enemy.danger=2
  const impacts=[]
  s.blood={hit:(...args)=>impacts.push(args)}
  for(const time of [1,3]){
    s.timer=time
    assert.equal(suspectVolley(s,target,false,1,23,()=>0),1)
  }
  assert.equal(target.hp,78)
  assert.equal(impacts.length,1)
  assert.equal(impacts[0][0],target)
  assert.ok(impacts[0][1].z<4&&impacts[0][1].z>3.8)
})

test('Incoming fire carries the connecting shot direction through the officer',()=>{
  const s=encounter(4),contacts=[]
  s.blood={hit:(...args)=>contacts.push(args)}
  assert.equal(suspectVolley(s,s.camera.position,true,0,23,()=>.05),1)
  const [[actor,point,dir]]=contacts
  assert.equal(actor,s.p)
  assert.ok(point.x>0&&point.z>3.8&&point.z<4)
  const fromMuzzle=point.clone().sub(new Vector3(0,1.39,0)).normalize()
  assert.ok(fromMuzzle.distanceTo(dir)<1e-8)
})

test('Incoming shotgun damage scales with pellet contacts, cover and difficulty',()=>{
  for(const [mode,loss] of [['Tactical',20],['Assisted',12]]){
    const s=encounter(2,'m1897')
    s.settings.difficulty=mode
    let wounds=0
    s.blood={hit:()=>wounds++}
    let casts=0
    s.space.ray=()=>++casts<=3?160:1
    assert.equal(suspectVolley(s,s.camera.position,true,0,56,()=>0),3)
    assert.equal(casts,8)
    assert.equal(s.p.hp,100-loss)
    assert.equal(wounds,1)
    assert.ok(s.p.bleed>0)
    assert.equal(s.heard.length,0)
  }
})

test('An unobstructed M1897 shell is survivable at full health on either difficulty',()=>{
  for(const [mode,hp] of [['Tactical',47],['Assisted',68]]){
    const s=encounter(2,'m1897')
    s.settings.difficulty=mode
    assert.equal(suspectVolley(s,s.camera.position,true,0,56,()=>0),8)
    assert.equal(s.p.hp,hp)
  }
})

test('Muzzle light and flare appear only on the shot frame at any frame rate',()=>{
  const mesh={scale:new Vector3(),rotation:{},material:{}},light={}
  muzzlePulse(mesh,light,0,.4,3,1)
  assert.ok(mesh.visible&&mesh.material.opacity===1&&light.intensity===3)
  assert.equal(mesh.rotation.z,1)
  for(const hz of [240,144,60,30,15]){
    muzzlePulse(mesh,light,1/hz,.4,3,1)
    assert.equal(light.intensity,0)
    assert.equal(mesh.visible,false)
  }
  assert.equal(mesh.visible,false)
  assert.equal(light.intensity,0)
})

test('Warm spill stays centred on the lifted muzzle and disappears with suppression or fade',()=>{
  const rig=new Group(),flare=new Mesh(),bloom=new Mesh()
  rig.add(flare)
  rig.position.set(.11,-.12,-.3)
  rig.rotation.set(.16,.2,-.05)
  flare.position.set(0,.04,-.17)
  muzzlePulse(flare,{},0,.68,26,1,new Vector3())
  muzzleBloom(bloom,flare,false)
  const point=flare.getWorldPosition(new Vector3())
  assert.ok(bloom.visible&&bloom.position.z>point.z&&bloom.position.z<-.008)
  assert.ok(bloom.position.clone().normalize().distanceTo(point.normalize())<1e-6)
  assert.ok(bloom.material.opacity>0&&bloom.material.opacity<flare.material.opacity)
  muzzleBloom(bloom,flare,true)
  assert.ok(!bloom.visible)
  muzzlePulse(flare,{},.09,.68,26,1)
  muzzleBloom(bloom,flare,false)
  assert.ok(!bloom.visible)
})

test('The closest pass determines stereo direction and rapid fire rings without stacking',()=>{
  const s=encounter(8)
  const origin=new Vector3(.5,1.6,0),dir=new Vector3(0,0,1),ear=s.camera.position
  const pass=nearPass(origin,dir,10,ear,0)
  assert.equal(pass.pan,1)
  assert.equal(nearPass(origin,dir,10,ear,Math.PI).pan,-1)
  assert.equal(nearPass(origin,dir,7,ear,0),null)
  assert.equal(nearPass(new Vector3(3,1.6,0),dir,10,ear,0),null)
  const rings=()=>s.heard.filter(([type])=>type==='ring')
  incomingSound(s,pass,false)
  assert.equal(rings().length,0)
  assert.ok(s.heard.some(([type,,,pan])=>type.startsWith('pass')&&pan===1))
  s.timer+=1
  incomingSound(s,pass,false)
  assert.equal(rings().length,0)
  for(let i=0;i<7;i++){s.timer+=.12;incomingSound(s,pass,false)}
  assert.equal(rings().length,1)
})

test('Gunfire changes for all four barrels and for indoor and outdoor sources',()=>{
  assert.equal(shotIndoors({lot:null},{}),true)
  assert.equal(shotIndoors({lot:{}},{}),false)
  const location={lot:{restaurant:true},space:{indoors:p=>p.x>0}}
  assert.equal(shotIndoors(location,{x:-3}),false)
  assert.equal(shotIndoors(location,{x:3}),true)
  const variants=new Set()
  for(const barrel of [undefined,'comp','shortcan','longcan','shroud']){
    for(const inside of [true,false]){
      const events=[]
      gunshot({casing(){},weapon:(...args)=>events.push(args)},0,.6,inside,barrel)
      const [clip,gain,rate,pan,cutoff,send,delay]=events[0]
      const suppressed=barrel&&barrel!=='comp'
      assert.match(clip,suppressed?/^pistolCan2?$/:/^pistol[23]?$/)
      assert.equal(pan,.6)
      assert.equal(send>.2,inside)
      assert.equal(delay,0)
      assert.ok(rate>.97&&rate<1.03)
      assert.ok(events.slice(1).every(e=>e[0]===clip&&e[1]<gain&&e[6]>0))
      if(!suppressed)assert.ok(gain>1.6&&cutoff>16000)
      else assert.ok(gain>1&&gain<1.4&&cutoff>=10000)
      variants.add([gain,cutoff,send].join('/'))
    }
  }
  assert.equal(variants.size,10)
})

test('Across a window, early reflections follow the gun and reverb follows the listener',()=>{
  for(const inside of [false,true]){
    for(const listener of [false,true]){
      const events=[]
      gunshot({casing(){},weapon:(...args)=>events.push(args)},8,.5,inside,undefined,listener)
      assert.equal(events.length,inside?3:2)
      assert.equal(events[0][6],8/343)
      assert.equal(events[0][5]>.3,listener)
    }
  }
})

test('Player and suspect shots use their weapon family and lose level and treble over distance',()=>{
  for(const [clip,ids] of Object.entries({
    pistol:['g17','g19','fn509','custom9','usp','usp_v2','mac10'],
    heavy:['m1911','deagle','revolver'],
    rifle:['ar15','ak74','akm','m4a1','aug','scar','xm8'],
    shotgun:['benelli','m1897']
  })){
    for(const id of ids){
      const first=range=>{
        const events=[]
        gunshot({casing(){},weapon:(...args)=>events.push(args)},range,0,true,undefined,true,id)
        return events[0]
      }
      const near=first(0),far=first(25)
      assert.equal(near[0].replace(/[23]$/,''),clip,id)
      assert.ok(far[1]<near[1]/2&&far[4]<near[4]/2)
    }
  }
})

test('Follow-up shots hit the fallen pose and leave the same weapon and handoff in place',()=>{
  const hips=new Vector3(0,.2,-4)
  const enemy={state:'down',hp:25,downed:true,bleed:2.5,root:{visible:true,updateMatrixWorld(){}},
    ragdoll:{points:{Hips:{p:hips}}}}
  const post={time:14,weapon:{},needsAid:true,downed:true,secured:true}
  const s={p:{hits:1},actors:[enemy],enemy,post,ending:2.65,result:'Suspect downed',space:{ray:()=>12},
    raycaster:{set(){},ray:{distanceSqToPoint:p=>p.distanceToSquared(hips)},
      intersectObject:()=>[{distance:4,point:hips}]}}
  playerVolley(s,{gun:catalog.guns[0]},new Vector3(0,1.6,0),new Vector3(0,-.35,-1),()=>false,()=>false)
  assert.equal(s.post,post)
  assert.deepEqual([post.downed,post.secured,s.p.hits,enemy.hp,enemy.bleed,s.result],[false,true,2,0,0,'Threat stopped'])
})

test('Shooting a civilian during handoff fails the mission and cannot count them twice',()=>{
  const actor={x:0,y:0,z:-4,height:1.6,root:{visible:true,updateMatrixWorld(){}},fall(){this.state='down'}}
  const s={p:{hits:0},actors:[actor],post:{},ending:2.65,losses:0,radio(){},space:{ray:()=>10},
    raycaster:{set(){},ray:{distanceSqToPoint:()=>0},intersectObject:()=>[{distance:4}]}}
  for(let i=0;i<2;i++)playerVolley(s,{gun:catalog.guns[0]},new Vector3(),new Vector3(0,0,-1),()=>false,()=>false)
  assert.deepEqual([s.post,s.losses,s.result],[null,1,'Friendly fire'])
})

test('Suppressors shrink only the shotgun pattern by 5% at the same range',()=>{
  const aim=new Vector3(0,0,-1)
  const stock=shotPattern(aim,true,seeded())
  const quiet=shotPattern(aim,true,seeded(),true)
  for(let i=0;i<stock.length;i++){
    const radius=dir=>Math.hypot(dir.x,dir.y)/-dir.z
    assert.ok(Math.abs(radius(quiet[i])/radius(stock[i])-.95)<1e-10)
  }
  assert.deepEqual(shotPattern(aim,false,seeded(),true),[aim])
})

test('Incoming shots use the same nine zones when standing, crouched and downed',()=>{
  for(const height of [1.77,1.13,.68]){
    for(const [fraction,offset,scale] of [
      [.95,0,Infinity],[.86,0,1.65],[.7,0,.95],
      [.7,.2,.7],[.55,.2,.55],[.43,.2,.35],
      [.4,0,.7],[.18,0,.55],[.03,0,.35]
    ]){
      const s=encounter(4)
      s.camera.position.set(offset,height-.14,4)
      s.enemy.aimAngle=Math.atan2(1.39-height*fraction,4)
      assert.equal(suspectVolley(s,s.camera.position,true,0,40,()=>0),1)
      assert.equal(s.p.hp,Math.max(0,100-Math.round(40*scale)))
      assert.equal(s.result==='Officer down',scale===Infinity)
    }
  }
})

test('The skinned hit follows the dominant limb and its multiplier on either side',()=>{
  for(const side of ['Left','Right']){
    for(const [bone,scale] of Object.entries({Arm:.8,ForeArm:.65,HandIndex1:.45,UpLeg:.8,Leg:.65,ToeBase:.45})){
      const attributes={
        skinIndex:{getComponent:i=>i},
        skinWeight:{getComponent:(i,j)=>j===0?1:0}
      }
      const bones=[{name:'Spine'},{name:side+bone},{name:side+bone}]
      const enemy={x:0,y:0,z:0,hp:100,cool:0,height:1.8,root:new Group(),model:{geometry:{attributes},skeleton:{bones}}}
      const hit={distance:4,barycoord:new Vector3(.4,.3,.3),face:{a:0,b:1,c:2}}
      const s={p:{x:0,z:4,hits:0},actors:[enemy],enemy,space:{ray:()=>160},
        raycaster:{set(){},ray:{distanceSqToPoint:()=>0},intersectObject:()=>[hit]}}
      playerVolley(s,{gun:{damage:40}},new Vector3(0,1,4),new Vector3(0,0,-1),()=>false,()=>false,()=>1)
      assert.equal(enemy.hp,100-40*scale,side+bone)
    }
  }
})

test('Shots stop on a dead NPC without creating a new injury or crediting another hit',()=>{
  const body={hp:0,state:'down',x:0,y:0,z:-3,height:1.8,root:new Group()}
  const behind={...body,hp:100,state:'stand',z:-5}
  let marks=0
  const s={actors:[behind,body],enemy:behind,p:{hits:0,x:0,z:0},space:{ray:()=>12},
    blood:{hit:()=>marks++},raycaster:{set(){},ray:{distanceSqToPoint:()=>0},
      intersectObject:obj=>[{distance:obj===body.model?3:5}]}}
  body.model=new Mesh()
  behind.model=new Mesh()
  for(let i=0;i<12;i++)
    playerVolley(s,{gun:catalog.guns[0]},new Vector3(),new Vector3(0,0,-1),()=>false,()=>false)
  assert.deepEqual([marks,s.p.hits,body.hp,behind.hp],[0,0,0,100])
})

test('Each MP7 A1 torso hit rolls independently against armor and deals 21 HP on penetration',()=>{
  const gun=catalog.guns.find(g=>g.id==='mp7')
  const enemy={armored:true,hp:120,root:{visible:true,updateMatrixWorld(){}},cool:0}
  const s={p:{hits:0},enemy,actors:[enemy],space:{ray:()=>160},
    raycaster:{set(){},ray:{distanceSqToPoint:()=>0},intersectObject:()=>[{distance:6}]}}
  const rolls=[.2,.19999,.85,0]
  const fire=()=>playerVolley(s,{gun},new Vector3(),new Vector3(0,0,-1),
    ()=>false,()=>false,()=>rolls.shift())
  fire()
  assert.equal(enemy.hp,120)
  assert.equal(enemy.bleed,undefined)
  fire()
  assert.equal(enemy.hp,99)
  fire()
  assert.equal(enemy.hp,99)
  fire()
  assert.equal(enemy.hp,78)
  assert.equal(rolls.length,0)
  enemy.armored=false
  fire()
  assert.equal(enemy.hp,57)
})
