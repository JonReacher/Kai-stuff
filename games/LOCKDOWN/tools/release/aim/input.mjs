// Each session and the settings preview own their own aim state.
export function aimSettings(settings, reset=false) {
  function number(key, fallback, min, max, step=1) {
    const v=settings[key]
    settings[key]=reset||!Number.isFinite(v)?fallback:
      Math.max(min,Math.min(max,Math.round(v/step)*step))
  }
  number('sensitivity',95,25,180)
  number('padSensitivity',100,25,180)
  // Swipes previously used mouse sensitivity. Migrate that preference once.
  number('touchSensitivity',settings.sensitivity,25,180)
  number('adsSensitivity',53,10,150)
  number('verticalSensitivity',100,25,180)
  number('deadzoneRadius',6,1,12)
  number('stickDeadzone',13.5,0,40,.5)
  if(!reset)number('fov',72,60,95)
  if(reset||!['off','hip','always'].includes(settings.deadzoneAim))settings.deadzoneAim='off'
  if(reset||typeof settings.invert!=='boolean')settings.invert=false
  if(reset||typeof settings.tinyDot!=='boolean')settings.tinyDot=false
  return settings
}

export function newAim() {
  return {yaw:0,pitch:0,pendingYaw:0,pendingPitch:0,x:0,y:0,recoil:0}
}

// Keep the full initial kick. As it decays, leave a small part of the
// recovered angle in the camera so the next shot follows the new aim.
export function recoverRecoil(p,dt,recoil,rate=13) {
  const previous=p.kick
  p.kick*=Math.exp(-dt*rate)
  if(previous<1e-8)return
  const recovered=(previous-p.kick)*recoil
  // Rotate the offset once per shot without consuming spread or AI randomness.
  const phase=p.shot*2.39996
  if(p.pitch<1.35)p.pitch=Math.min(1.35,p.pitch+recovered*(.12+.06*Math.sin(phase)))
  const yaw=p.yaw+recovered*.09*Math.cos(phase)
  p.yaw=Math.atan2(Math.sin(yaw),Math.cos(yaw))
}

// Integrate two exponential responses in radians. The gun follows input
// first, then the view catches the gun. Transferring the offset to the view
// as it settles keeps the last target under the sights at any frame rate.
export function constrainAim(session, dt=0) {
  const {p,settings:s,freeAim:a,camera}=session
  if(!a.yaw&&!a.pitch&&!a.pendingYaw&&!a.pendingPitch)return
  let radius=0
  if(s.deadzoneAim!=='off'){
    const ads=p.ads
    const zoom=s.fov+(42-s.fov)*ads
    const safe=Math.atan(.78*Math.min(1,camera.aspect)*Math.tan(zoom*Math.PI/360))
    radius=Math.min(s.deadzoneRadius*Math.PI/180,safe)
    if(s.deadzoneAim==='hip')radius*=ads>.995?0:1-ads*ads*(3-2*ads)
  }
  const gunRate=24, viewRate=8
  const lag=radius?Math.exp(-gunRate*dt):0
  const center=radius?Math.exp(-viewRate*dt):0
  const travel=(center-lag)*gunRate/(gunRate-viewRate)
  const yaw=a.yaw*center+a.pendingYaw*travel
  const pitch=a.pitch*center+a.pendingPitch*travel
  const targetYaw=p.yaw+a.yaw+a.pendingYaw
  const targetPitch=Math.max(-1.35,Math.min(1.35,p.pitch+a.pitch+a.pendingPitch))
  const length=Math.hypot(yaw,pitch)
  const fraction=length>radius?radius/length:1
  a.yaw=yaw*fraction
  a.pitch=pitch*fraction
  a.pendingYaw*=lag
  a.pendingPitch*=lag
  if(Math.hypot(a.pendingYaw,a.pendingPitch)<1e-6)a.pendingYaw=a.pendingPitch=0
  if(!a.pendingYaw&&!a.pendingPitch&&length<.00003)a.yaw=a.pitch=0
  const turn=targetYaw-a.pendingYaw-a.yaw
  p.yaw=Math.atan2(Math.sin(turn),Math.cos(turn))
  p.pitch=targetPitch-a.pendingPitch-a.pitch
}

export function lookInput(session, dx, dy, device='mouse') {
  const {p,settings:s}=session
  const speed=device==='pad'?95*s.padSensitivity/100:
    device==='touch'?s.touchSensitivity:s.sensitivity
  // Keep the original 0.47 slowdown calculation at the default 53% ADS.
  const gain=speed*.000022*(1-p.ads*((100-s.adsSensitivity)/100))
  const x=-dx*gain, y=-dy*gain*(s.invert?-1:1)*(s.verticalSensitivity/100)
  if(s.deadzoneAim==='off'){
    const angle=p.yaw+x
    p.yaw=Math.atan2(Math.sin(angle),Math.cos(angle))
    p.pitch=Math.max(-1.35,Math.min(1.35,p.pitch+y))
  }else if(x||y){
    const a=session.freeAim
    a.pendingYaw+=x
    const pitch=p.pitch+a.pitch
    a.pendingPitch=Math.max(-1.35,Math.min(1.35,pitch+a.pendingPitch+y))-pitch
  }
  p.swayX=Math.max(-.023,Math.min(.023,p.swayX-dx*.000055))
  p.swayY=Math.max(-.021,Math.min(.021,p.swayY+dy*.00006))
}

export function aimDirection(session, dir) {
  const {camera,p,freeAim:a}=session
  if(!a.yaw&&!a.pitch)return camera.getWorldDirection(dir)
  const yaw=p.yaw+a.yaw, pitch=p.pitch+a.pitch+a.recoil
  const c=Math.cos(pitch)
  return dir.set(-Math.sin(yaw)*c,Math.sin(pitch),-Math.cos(yaw)*c)
}

// Use the actual camera matrix (including lean, zoom and kick). Coordinates
// are fractions of the half-height of the viewport, up and right positive.
export function projectAim(session, dir) {
  const {freeAim:a,camera,p}=session
  a.recoil=camera.rotation.x-p.pitch
  if(!a.yaw&&!a.pitch){
    a.x=a.y=0
    return a
  }
  aimDirection(session,dir).transformDirection(camera.matrixWorldInverse)
  const scale=-camera.projectionMatrix.elements[5]/dir.z
  a.x=dir.x*scale
  a.y=dir.y*scale
  return a
}
