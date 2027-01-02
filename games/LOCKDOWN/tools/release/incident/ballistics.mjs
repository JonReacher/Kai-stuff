import {edit} from '../laptop/edit.mjs'
import {incomingSound,incidentPan} from './audio.mjs'
import {wound} from './wounds.mjs'

// Scatter in a plane perpendicular to the barrel, including when aiming
// up or sideways. Rotate and jitter the pattern for every shell. One pellet
// in each equal-area ring, within a 30 cm pattern at 10 m.
export function shotPattern(aim,shotgun,random=Math.random,suppressed=false) {
  if(!shotgun)return [aim]
  const right=aim.clone().set(-aim.z,0,aim.x)
  if(right.lengthSq()<1e-8)right.set(1,0,0)
  else right.normalize()
  const up=right.clone().cross(aim)
  const phase=random()*2*Math.PI
  return Array.from({length:8},(_,i)=>{
    const radius=.015*(suppressed?.95:1)*Math.sqrt((i+random())/8)
    const angle=phase+i*2.39996+(random()-.5)*.7
    return aim.clone().addScaledVector(right,radius*Math.cos(angle))
      .addScaledVector(up,radius*Math.sin(angle)).normalize()
  })
}

// Every pellet stops at the first solid surface or skinned character.
// Count hits, trigger ragdolls and settle the incident only after the
// entire shell has been traced against the same world pose.
export function playerVolley(s,kit,origin,aim,headHit=oE,neckHit=aE) {
  const shotgun=kit.gun.id==='benelli'
  const rays=shotPattern(aim,shotgun,Math.random,kit.suppressed)
  const caster=s.raycaster
  const center=origin.clone(),posed=shotgun?new Set():null
  let head=false,targetHit=false,nearest=Infinity,impact
  const casualties=new Map(),hits=new Map()
  for(const dir of rays){
    caster.set(origin,dir)
    let range=s.space.ray(origin.x,origin.y,origin.z,dir.x,dir.y,dir.z,160,true)
    let victim,contact
    for(const actor of s.actors){
      if(!actor.root.visible)continue
      const hips=actor.ragdoll?.points?.Hips.p
      if(!hips)center.set(actor.x,actor.y+actor.height*.5,actor.z)
      if(caster.ray.distanceSqToPoint(hips??center)>(hips?3.24:1.8))continue
      if(!posed?.has(actor)){
        actor.root.updateMatrixWorld(true)
        posed?.add(actor)
      }
      // Equipment extends slightly past the skinned torso. Retain bone
      // classification for a head or neck hit, including a single pellet.
      const body=caster.intersectObject(actor.model,false)[0]
      const gear=actor.gear?.visible?caster.intersectObjects(actor.gear.children,false)[0]:null
      const hit=gear&&(!body||gear.distance<body.distance)?gear:body
      if(hit&&hit.distance<range){
        victim=actor
        contact=hit
        range=hit.distance
      }
    }
    if(victim){
      if(victim!==s.enemy&&!s.barricade?.threats?.includes(victim)){
        casualties.set(victim,{point:contact.point,dir})
        continue
      }
      const armor=!!victim.gear&&contact.object?.parent===victim.gear
      const skull=!armor&&headHit(victim,contact)
      head||=skull
      const critical=skull||!armor&&neckHit(victim,contact)
      const hit=hits.get(victim)||{damage:0,point:contact.point,dir}
      hit.damage=critical?victim.hp:hit.damage+kit.gun.damage
      hits.set(victim,hit)
    }else if(range<130){
      // Eight pellets can leave eight marks, but the ear hears one strike.
      if(range<nearest){
        nearest=range
        impact=origin.clone().addScaledVector(dir,range)
      }
      if(s.lot?.restaurant&&s.space.hitDoor)continue
      const mark=origin.clone().addScaledVector(dir,range-.016)
      const pool=s.impacts
      pool.setMatrixAt(s.impactIndex,s.impactMatrix.makeTranslation(mark.x,mark.y,mark.z))
      s.impactIndex=(s.impactIndex+1)%pool.instanceMatrix.count
      pool.count=Math.min(pool.count+1,pool.instanceMatrix.count)
      pool.instanceMatrix.needsUpdate=true
      if(s.sandbox?.targets&&Math.abs(mark.y-1.48)<.51){
        targetHit||=s.sandbox.targets.positions.some(([x,z])=>Math.abs(mark.x-x)<.51&&Math.abs(mark.z-z)<.51)
      }
    }
  }
  if(impact)s.sound.impact(nearest,incidentPan(s.p,impact))
  if(targetHit){s.sandbox.hits++;s.hit=.16}
  let losses=0
  for(const [actor,{point,dir}] of casualties){
    s.blood?.hit(actor,point,dir)
    if(actor.state==='down')continue
    actor.fall(s.space,dir)
    losses++
  }
  if(losses){
    s.losses+=losses
    s.post=null
    s.ending=2
    s.result='Friendly fire'
    s.radio('Control','Cease fire. A civilian was hit.',2)
    return
  }
  const enemy=s.enemy
  if(!enemy)return
  if(hits.size){
    s.p.hits++
    s.hit=.22
    s.firedAtHead=head
    for(const [actor,hit] of hits){
      if(actor.vest)s.barricade.detonate(s,actor)
      else wound(s,actor,hit.damage,hit.point,hit.dir)
      if(actor.hp&&!actor.downed)actor.cool=Math.max(actor.cool,.15)
    }
    if(s.finished)return
    if(!s.barricade?.gym&&(enemy.downed||!enemy.hp))return
  }
  if(s.ending||s.post)return
  if(s.barricade?.gym){
    for(const a of s.barricade.threats)if(!a.ragdoll&&(hits.has(a)||Math.hypot(s.p.x-a.x,s.p.z-a.z)<27)){
      a.alert=5
      a.alarmed=true
    }
    return
  }
  enemy.alert=5
  if(hits.size||Math.hypot(s.p.x-enemy.x,s.p.z-enemy.z)<26)enemy.alarmed=true
}

// Allow time to notice a new target before moving. Ease both axes and
// take the shorter arc across the yaw seam. Do not fire during a turn.
export function trackSuspect(actor,target,player,dt) {
  if(!target||actor.see<=.16)return false
  const step=Math.min(dt,actor.see-.16,.1)
  const approach=(delta,rate)=>{
    const limit=rate*step
    return Math.max(-limit,Math.min(limit,delta*(1-Math.exp(-8*step))))
  }
  const x=target.x-actor.x,z=target.z-actor.z
  const height=player?target.y-player.head*.22:target.y+(target.low>.5 ? .81 : 1.3)
  const pitch=Math.atan2(actor.y+1.39-actor.low*.53-height,Math.hypot(x,z))
  const angle=Math.atan2(x,z)-actor.yaw
  const yaw=Math.atan2(Math.sin(angle),Math.cos(angle))
  const turn=approach(yaw,2.3)
  actor.yaw+=turn
  actor.aimAngle+=approach(pitch-actor.aimAngle,1.7)
  return Math.abs(yaw-turn)<.075&&Math.abs(pitch-actor.aimAngle)<.06
}

// The officer has no third-person mesh. Test against a vertical body at
// the current crouch/lean position, clipped by the first level surface.
export function bodyHit(origin,dir,limit,x,z,bottom,top) {
  const flat=dir.x*dir.x+dir.z*dir.z
  if(flat<1e-8)return false
  const along=((x-origin.x)*dir.x+(z-origin.z)*dir.z)/flat
  if(along<0||along>limit)return false
  const y=origin.y+dir.y*along
  if(y<bottom||y>top)return false
  const radius=y>top-.25 ? .15 : .245
  return (origin.x+dir.x*along-x)**2+(origin.z+dir.z*along-z)**2<radius*radius
}

export function nearPass(origin,dir,limit,ear,yaw) {
  const dx=ear.x-origin.x,dy=ear.y-origin.y,dz=ear.z-origin.z
  const along=dx*dir.x+dy*dir.y+dz*dir.z
  if(along<=0||along>limit)return null
  const x=dir.x*along-dx,z=dir.z*along-dz
  const distance=Math.hypot(x,dir.y*along-dy,z)
  if(distance>1.35)return null
  const pan=(x*Math.cos(yaw)-z*Math.sin(yaw))/Math.max(.15,Math.hypot(x,z))
  return {distance,pan}
}

export function suspectVolley(s,target,engaged,burst,damage,random=Math.random) {
  const {enemy,p}=s,eye=s.camera.position
  const origin=eye.clone().set(enemy.x,enemy.y+1.39-enemy.low*.53,enemy.z)
  const distance=Math.max(2,Math.hypot(target.x-origin.x,target.z-origin.z))
  // Start from the tracked muzzle orientation, not a perfect ray to the
  // camera. Movement, distance and successive rounds all increase misses.
  const spread=.034+(.29+(engaged?p.run*.23:0))/distance+burst*.009
  const angle=random()*Math.PI*2,radius=Math.sqrt(random())*spread
  const yaw=enemy.yaw+Math.cos(angle)*radius
  const pitch=enemy.aimAngle+Math.sin(angle)*radius-burst*.012
  const c=Math.cos(pitch)
  const aim=eye.clone().set(Math.sin(yaw)*c,-Math.sin(pitch),Math.cos(yaw)*c)
  const rays=shotPattern(aim,enemy.gunId==='m1897',random)
  let hits=0,closest=null,impact
  for(const dir of rays){
    const limit=s.space.ray(origin.x,origin.y,origin.z,dir.x,dir.y,dir.z,160,true)
    const hit=engaged?bodyHit(origin,dir,limit,eye.x,eye.z,p.y,eye.y+.14):
      bodyHit(origin,dir,limit,target.x,target.z,target.y,target.y+target.height*(1-.32*target.low))
    if(hit){hits++;impact??=dir}
    if(hit&&engaged)continue
    const end=hit?Math.min(limit,Math.hypot(target.x-origin.x,target.y+1-origin.y,target.z-origin.z)):limit
    const pass=nearPass(origin,dir,end,eye,p.yaw)
    if(pass&&(!closest||pass.distance<closest.distance))closest=pass
  }
  incomingSound(s,closest,engaged&&hits>0)
  if(!impact)return 0
  // Keep the actual dispersed ray for both the civilian and officer.
  const center=engaged?eye:target
  const along=((center.x-origin.x)*impact.x+(center.z-origin.z)*impact.z)/(impact.x**2+impact.z**2)
  const point=origin.clone().addScaledVector(impact,Math.max(0,along-.15))
  if(!engaged&&s.timer>=enemy.danger)s.blood?.hit(target,point,impact)
  if(engaged){
    const scale=s.settings.difficulty==='Tactical'?1:.6
    wound(s,p,Math.round(damage*scale*hits/rays.length),point,impact)
    p.damage=1
    p.pitch+=.032
    if(!p.hp)s.end('Officer down')
  }
  return hits
}

export function patchBallistics(source) {
  const {block,replace,finish}=edit(source)
  const session='class lE{constructor('
  replace(session,[shotPattern,playerVolley,trackSuspect,bodyHit,nearPass,suspectVolley,session].join('\n'))

  // The report closes the simulation. Containment alone does not.
  replace('shoot(){if(this.finished||this.ending||this.transition)return;', 'shoot(){if(this.finished)return;')
  replace('e.p.run>.55||e.p.delay>0?', 'e.p.delay>0?')
  replace('&&!t.aim&&o>.5&&!l;', '&&!t.aim&&o>.5&&!l&&n.delay<=0;')
  replace('e.mag--,e.shot++','e.run=0,e.mag--,e.shot++')
  block('const s=this.raycaster;s.set(n,t);let r=this.space.ray(', 'resolve(e,t){const n=this.enemy;',
    'playerVolley(this,playerKit,n,t)}')
  replace('this.hits=0,this.marks=0,this.incoming=0','this.hits=0,this.incoming=0')
  block('update(e){if(e.p.hp<100', 'guide(e,t,n,i){',
    'update(e){if(e.p.hp<100){e.p.hp=100;this.incoming++}}')

  // Retain burst lengths, rate, capacity, pauses and reload timers. Clear
  // line of sight and the surrender animation still gate every round.
  // The M1897 profile stores the total shell damage. Each hit deals 7.
  replace('capacity:6,reload:1.85,damage:32','capacity:6,reload:1.85,damage:56')
  block('Bc=.23;function Cc(', 'function tE(A){', 'Bc=.45;')
  replace('e.role==="subject"?4.8:8','e.role==="subject"?2.3:8')
  replace('this.flashTime>0?.108:0','this.flashTime>0?.146:0')
  block('t.aimAngle=a?Math.atan2(t.y+1.39-a.y-', 't.state==="cover"){',
    '!a&&(t.aimAngle*=Math.exp(-8*e)),')
  replace('Cc(t,r,e);return','return')
  replace('const c=Cc(t,l||!a?r:bs(t,a),e);', 'const c=trackSuspect(t,a,l?n:null,e);')
  replace('if(this.sound.shot(s,Math.sin(f)),',
    'this.sound.shot(s,Math.sin(f),shotIndoors(this,t),undefined,shotIndoors(this,n),t.gunId),')
  replace('this.eject(t),!l){if(t.burst||',`this.eject(t);
    const hits=suspectVolley(this,a,l,h,sa[t.gunId].damage)
    if(!l){if(t.burst||`)
  replace('this.timer<t.danger)return;a.fall','this.timer<t.danger||!hits)return;a.fall')
  block('const d=dt(.86-s*.014-', 'eject(e){let t;', '}')
  return finish()
}
