import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3,Raycaster,Mesh,BoxGeometry} from 'three'
import {laserTrace} from './release/aim/laser.mjs'
import {aimSettings,newAim,recoverRecoil,lookInput,constrainAim,aimDirection,projectAim} from './release/aim/input.mjs'

const rad=Math.PI/180
const close=(x,y,tolerance=1e-10)=>assert.ok(Math.abs(x-y)<tolerance,x+' vs '+y)
function player(settings={}){
  const camera=new PerspectiveCamera(72,16/9,.035,155)
  return {camera,settings:aimSettings(settings),freeAim:newAim(),
    p:{yaw:0,pitch:0,swayX:0,swayY:0,ads:0}}
}

test('Old sensitivities migrate once and reset leaves other settings alone',()=>{
  const settings=aimSettings({sensitivity:133,padSensitivity:47,fov:84,difficulty:'Assisted',invert:true})
  assert.equal(settings.deadzoneAim,'off')
  assert.equal(settings.touchSensitivity,133)
  assert.equal(settings.padSensitivity,47)
  assert.equal(settings.invert,true)
  settings.sensitivity=162
  aimSettings(settings)
  assert.equal(settings.touchSensitivity,133)
  aimSettings(settings,true)
  assert.deepEqual(settings,{sensitivity:95,padSensitivity:100,touchSensitivity:95,adsSensitivity:53,
    verticalSensitivity:100,invert:false,deadzoneAim:'off',deadzoneRadius:6,stickDeadzone:13.5,
    fov:84,difficulty:'Assisted',tinyDot:false})
})

test('Malformed or out-of-range settings never turn the camera into NaN',()=>{
  const s=player({sensitivity:'bad',padSensitivity:0,touchSensitivity:Infinity,invert:1,
    adsSensitivity:-28,verticalSensitivity:219,stickDeadzone:99,deadzoneAim:'yes',deadzoneRadius:32,fov:null})
  assert.deepEqual(s.settings,{sensitivity:95,padSensitivity:25,touchSensitivity:95,invert:false,
    adsSensitivity:10,verticalSensitivity:180,stickDeadzone:40,deadzoneAim:'off',deadzoneRadius:12,fov:72,tinyDot:false})
  for(const device of ['mouse','touch','pad'])lookInput(s,-13,7,device)
  assert.ok(Number.isFinite(s.p.pitch)&&Number.isFinite(s.p.yaw))
})

test('Off reproduces the original mouse response through aim transitions and yaw wrapping',()=>{
  const s=player()
  let pitch=0,yaw=0
  for(let i=0;i<500;i++){
    s.p.ads=Math.sin(i*.12)**2
    const dx=i%17?i*.08:-910,dy=140*Math.cos(i*.19)
    const gain=95*22e-6*(1-s.p.ads*.47)
    yaw=Math.atan2(Math.sin(yaw-dx*gain),Math.cos(yaw-dx*gain))
    pitch=Math.max(-1.35,Math.min(1.35,pitch-dy*gain))
    lookInput(s,dx,dy)
    assert.equal(s.p.yaw,yaw)
    assert.equal(s.p.pitch,pitch)
  }
  assert.deepEqual(s.freeAim,newAim())
})

test('Mouse, stick and touch have independent rates, ADS gain, vertical scale and inversion',()=>{
  for(const [device,gain] of [['mouse',146],['touch',38],['pad',95*.65]]){
    const s=player({sensitivity:146,touchSensitivity:38,padSensitivity:65,verticalSensitivity:75,invert:true,adsSensitivity:120})
    s.p.ads=1
    lookInput(s,51,24,device)
    close(s.p.yaw,-51*gain*.000022*1.2)
    close(s.p.pitch,24*gain*.000022*1.2*.75)
  }
})

test('Free aim has weight and recenters onto the intended target on every input device',()=>{
  for(const mode of ['hip','always'])for(const device of ['mouse','pad','touch']){
    const s=player({deadzoneAim:mode})
    s.p.ads=mode==='always'?1:0
    const {p,freeAim:a}=s
    lookInput(s,22,-14,device)
    const yaw=a.pendingYaw,pitch=a.pendingPitch
    assert.ok(yaw<0&&pitch>0)
    assert.equal(p.yaw+a.yaw,0)
    constrainAim(s,1/60)
    assert.ok(yaw<p.yaw+a.yaw&&p.yaw+a.yaw<0)
    assert.ok(p.pitch+a.pitch>0&&p.pitch+a.pitch<pitch)
    assert.ok(Math.abs(a.yaw)>Math.abs(p.yaw))
    for(let i=0;i<90;i++)constrainAim(s,1/60)
    assert.equal(Math.hypot(a.yaw,a.pitch,a.pendingYaw,a.pendingPitch),0)
    close(p.yaw,yaw)
    close(p.pitch,pitch)
  }
})

test('A flick follows the same trajectory at 30, 60 and 144 Hz and cannot exceed the chosen radius',()=>{
  const samples=[]
  for(const hz of [30,60,144]){
    const s=player({deadzoneAim:'always'})
    lookInput(s,22,-14)
    for(let i=0;i<hz/6;i++)constrainAim(s,1/hz)
    const a=s.freeAim
    samples.push([s.p.yaw,s.p.pitch,a.yaw,a.pitch])
    lookInput(s,200,-125)
    constrainAim(s,1/30)
    close(Math.hypot(a.yaw,a.pitch),6*rad)
    for(let i=0;i<2*hz;i++){
      constrainAim(s,1/hz)
      assert.ok(Math.hypot(a.yaw,a.pitch)<=6*rad+1e-10)
    }
    close(s.p.yaw,-222*95*.000022)
    close(s.p.pitch,139*95*.000022)
  }
  for(const sample of samples)sample.forEach((x,i)=>close(x,samples[0][i]))
})

test('Hip only transfers aim to the camera without pulling the sight off target',()=>{
  const s=player({deadzoneAim:'hip',deadzoneRadius:9})
  s.p.yaw=Math.PI-.01
  lookInput(s,-68,44)
  constrainAim(s,.03)
  const goal=s.p.yaw+s.freeAim.yaw+s.freeAim.pendingYaw
  const elevation=s.p.pitch+s.freeAim.pitch+s.freeAim.pendingPitch
  for(let step=1;step<=30;step++)constrainAim(s,.02)
  const initial=aimDirection(s,new Vector3())
  for(let step=1;step<=100;step++){
    s.p.ads=step/100
    constrainAim(s)
    s.camera.rotation.set(s.p.pitch,s.p.yaw,0,'YXZ')
    close(aimDirection(s,new Vector3()).distanceTo(initial),0)
  }
  assert.equal(Math.abs(s.freeAim.yaw)+Math.abs(s.freeAim.pitch),0)
  assert.ok(s.p.yaw<0)
  close(s.p.yaw,goal-2*Math.PI)
  close(s.p.pitch,elevation)
  s.p.ads=0
  constrainAim(s)
  assert.equal(Math.abs(s.freeAim.yaw)+Math.abs(s.freeAim.pitch),0)
})

test('A smaller radius preserves the ray and disabling free aim completes any pending turn',()=>{
  const s=player({deadzoneAim:'always',deadzoneRadius:12})
  lookInput(s,1000,-1368)
  constrainAim(s,.03)
  const dir=aimDirection(s,new Vector3())
  s.settings.deadzoneRadius=2
  constrainAim(s)
  close(Math.hypot(s.freeAim.yaw,s.freeAim.pitch),2*rad)
  close(dir.distanceTo(aimDirection(s,new Vector3())),0)
  s.settings.deadzoneAim='off'
  constrainAim(s)
  s.camera.rotation.set(s.p.pitch,s.p.yaw,0,'YXZ')
  close(s.p.yaw,-1000*95*.000022)
  assert.deepEqual(s.freeAim,newAim())
  close(s.p.pitch,1.35)
  lookInput(s,0,3000)
  close(s.p.pitch,-1.35)
})

test('Recoil retains the same kick and leaves a different camera offset per shot at any frame rate',()=>{
  const recoil=.034*1.35
  function fire(shot,hz) {
    const {p,camera}=player()
    p.shot=shot
    p.kick=1
    for(let i=0;i<=hz;i++){
      recoverRecoil(p,i?1/hz:0,recoil)
      camera.rotation.set(p.pitch+p.kick*recoil,p.yaw,0,'YXZ')
      close(p.kick,Math.exp(-13*i/hz))
      if(!i)close(camera.rotation.x,recoil)
    }
    assert.ok(camera.rotation.x>0&&camera.rotation.x<recoil*.2)
    return camera.rotation
  }
  const first=fire(1,30),second=fire(2,30)
  assert.ok(first.y*second.y<0)
  assert.notEqual(first.x,second.x)
  for(const hz of [60,144]){
    const view=fire(1,hz)
    close(view.x,first.x)
    close(view.y,first.y)
  }
})

test('Screen projection agrees with the shot through zoom, lean, recoil and narrow viewports',()=>{
  for(const aspect of [16/9,1,.46,.28])for(const ads of [0,.45,1]){
    const s=player({deadzoneAim:'always',deadzoneRadius:12})
    const {p,camera}=s
    p.ads=ads
    camera.aspect=aspect
    camera.fov=72-30*ads
    camera.updateProjectionMatrix()
    camera.position.set(3,1.6,7)
    for(let i=0;i<40;i++){
      lookInput(s,110*Math.sin(i*.27),60*Math.cos(i*.19))
      constrainAim(s,.016)
      camera.rotation.set(p.pitch+.034,p.yaw,-.07,'YXZ')
      camera.updateMatrixWorld()
      const a=projectAim(s,new Vector3())
      const point=aimDirection(s,new Vector3()).multiplyScalar(15).add(camera.position).project(camera)
      close(a.x/aspect,point.x)
      close(a.y,point.y)
      assert.ok(Math.abs(point.x)<1&&Math.abs(point.y)<1)
      assert.ok(p.pitch+a.pitch<=1.35+1e-10&&p.pitch+a.pitch>=-1.35-1e-10)
    }
  }
})

test('The rail laser stops at the first visible surface along the actual sight line',()=>{
  const s=player()
  const model=new Mesh(new BoxGeometry(1,2,1))
  model.position.z=-6
  model.updateMatrixWorld()
  const actor={x:0,y:-1,z:-6,height:2,root:model,model}
  let wall=11
  Object.assign(s,{raycaster:new Raycaster(),actors:[actor],space:{ray:()=>wall}})
  const trace=()=>laserTrace(s,aimDirection(s,new Vector3()),new Vector3())
  assert.equal(trace(),5.5)
  wall=4
  assert.equal(trace(),4)
  wall=160
  model.visible=false
  assert.equal(trace(),160)
  model.visible=true
  s.freeAim.yaw=.26
  assert.equal(trace(),160)
})
