import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {aimSettings,newAim,lookInput,constrainAim,aimDirection,projectAim} from './release/aim/input.mjs'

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
    fov:84,difficulty:'Assisted'})
})

test('Malformed or out-of-range settings never turn the camera into NaN',()=>{
  const s=player({sensitivity:'bad',padSensitivity:0,touchSensitivity:Infinity,invert:1,
    adsSensitivity:-28,verticalSensitivity:219,stickDeadzone:99,deadzoneAim:'yes',deadzoneRadius:32,fov:null})
  assert.deepEqual(s.settings,{sensitivity:95,padSensitivity:25,touchSensitivity:95,invert:false,
    adsSensitivity:10,verticalSensitivity:180,stickDeadzone:40,deadzoneAim:'off',deadzoneRadius:12,fov:72})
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

test('The reticle responds immediately and only excess motion rotates the view',()=>{
  const s=player({deadzoneAim:'always'})
  lookInput(s,5,-4)
  assert.equal(s.p.yaw,0)
  assert.equal(s.p.pitch,0)
  close(s.freeAim.yaw,-5*95*.000022)
  close(s.freeAim.pitch,4*95*.000022)
  lookInput(s,95,-76)
  const {yaw,pitch}=s.freeAim
  close(Math.hypot(yaw,pitch),6*rad)
  close(yaw/pitch,-100/80)
  close(s.p.yaw+yaw,-100*95*.000022)
  close(s.p.pitch+pitch,80*95*.000022)
  const turn=s.p.yaw
  lookInput(s,-1,1)
  assert.equal(s.p.yaw,turn)
})

test('Hip only transfers aim to the camera without pulling the sight off target',()=>{
  const s=player({deadzoneAim:'hip',deadzoneRadius:9})
  s.p.yaw=Math.PI-.01
  lookInput(s,-68,44)
  const initial=aimDirection(s,new Vector3())
  for(let step=1;step<=100;step++){
    s.p.ads=step/100
    constrainAim(s)
    s.camera.rotation.set(s.p.pitch,s.p.yaw,0,'YXZ')
    close(aimDirection(s,new Vector3()).distanceTo(initial),0)
  }
  assert.equal(Math.abs(s.freeAim.yaw)+Math.abs(s.freeAim.pitch),0)
  assert.ok(s.p.yaw<0)
  s.p.ads=0
  constrainAim(s)
  assert.equal(Math.abs(s.freeAim.yaw)+Math.abs(s.freeAim.pitch),0)
})

test('Switching mode or reducing radius while paused preserves the aim ray',()=>{
  const s=player({deadzoneAim:'always',deadzoneRadius:12})
  lookInput(s,1000,-1368)
  const dir=aimDirection(s,new Vector3())
  s.settings.deadzoneRadius=2
  constrainAim(s)
  close(Math.hypot(s.freeAim.yaw,s.freeAim.pitch),2*rad)
  close(dir.distanceTo(aimDirection(s,new Vector3())),0)
  s.settings.deadzoneAim='off'
  constrainAim(s)
  s.camera.rotation.set(s.p.pitch,s.p.yaw,0,'YXZ')
  close(dir.distanceTo(aimDirection(s,new Vector3())),0)
  close(s.p.pitch,1.35)
  lookInput(s,0,3000)
  close(s.p.pitch,-1.35)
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
