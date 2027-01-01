// Called only from the player's actions. Box magazines and the revolver
// complete in one operation. Firing only uses rounds already loaded.
export function startPlayerReload(session,kit) {
  const p=session.p
  if(p.loading||p.mag>=kit.mag||!p.reserve)return
  p.loading=kit.reload
  if(kit.gun.shellTime)session.sound.click(.46)
  else for(const t of [.1,.94,1.48])session.sound.click(t)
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
