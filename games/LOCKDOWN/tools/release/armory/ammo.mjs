// Called only from the player's actions. Box magazines and the revolver
// complete in one operation. Firing only uses rounds already loaded.
export function startPlayerReload(session,kit) {
  const p=session.p
  if(p.loading||p.mag>=kit.mag||!p.reserve)return
  p.loading=kit.reload
}

export function feedPlayerAmmo(session,kit) {
  const p=session.p
  const count=Math.min(kit.mag-p.mag,p.reserve,kit.gun.shellTime?1:kit.mag)
  p.mag+=count
  p.reserve-=count
  if(kit.gun.shellTime)startPlayerReload(session,kit)
}

export function readyToFire(p) {
  if(p.delay>0)return false
  if(p.loading&&p.mag)p.loading=0
  return !p.loading
}

// The initial press still fires immediately. Carry the unused fraction of
// a frame into the next round, even on a 100 ms frame at 900 rpm.
export function advanceFire(session,kit,held,dt) {
  const p=session.p
  let remaining=p.delay>0?p.delay-dt:0
  p.delay=Math.max(0,remaining)
  if(!kit.gun.automatic||!held||p.loading||p.aid.active||(!p.mag&&!p.reserve))return
  while(remaining<=1e-9){
    p.delay=0
    session.shoot()
    // A dry trigger can start a reload. Never accumulate shots while gated.
    if(!p.delay)return
    remaining+=p.delay
    p.delay=Math.max(0,remaining)
  }
}
