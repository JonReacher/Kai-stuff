// The session owns the offset. Moving the mouse changes the direction of
// aim immediately. Only motion beyond the chosen radius turns the player.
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
  return settings
}

export function newAim() {
  return {yaw:0,pitch:0,x:0,y:0,recoil:0}
}

// Store yaw and pitch in radians so zoom, resolution and pixel density have
// no effect on the point of aim. When a limit shrinks, give the excess to
// the camera. In hip-only mode this brings the target under the sights.
export function constrainAim(session, dx=0, dy=0) {
  const {p,settings:s,freeAim:a,camera}=session
  const yaw=a.yaw+dx
  const pitch=Math.max(-1.35,Math.min(1.35,p.pitch+a.pitch+dy))-p.pitch
  let radius=0
  if(s.deadzoneAim!=='off'){
    const ads=p.ads
    const zoom=s.fov+(42-s.fov)*ads
    const safe=Math.atan(.78*Math.min(1,camera.aspect)*Math.tan(zoom*Math.PI/360))
    radius=Math.min(s.deadzoneRadius*Math.PI/180,safe)
    if(s.deadzoneAim==='hip')radius*=ads>.995?0:1-ads*ads*(3-2*ads)
  }
  const length=Math.hypot(yaw,pitch)
  if(length<=radius){
    a.yaw=yaw
    a.pitch=pitch
    return
  }
  const fraction=radius/length
  a.yaw=yaw*fraction
  a.pitch=pitch*fraction
  const turn=p.yaw+(yaw-a.yaw)
  p.yaw=Math.atan2(Math.sin(turn),Math.cos(turn))
  p.pitch+=pitch-a.pitch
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
  }else if(x||y)constrainAim(session,x,y)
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
