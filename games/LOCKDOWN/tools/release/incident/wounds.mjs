import {edit} from '../laptop/edit.mjs'
import {bloodEffects} from './blood.mjs'
import {bindAid} from './aid.mjs'

export const aidTimes={bandage:2.2,tourniquet:.4}

// This kit belongs to one deployment. A spent tourniquet stays on the
// officer, but neither treatment changes how a later hit is processed.
export function firstAid() {
  return {bandage:2,tourniquet:1,active:'',progress:0,lower:0,wait:false}
}

// Called once per connected shot, after combining all pellets. Keep the
// sandbox's automatic recovery and its count of incoming hits intact.
export function wound(s,actor,damage,point,direction) {
  actor.hp=Math.max(0,actor.hp-damage)
  s.blood?.hit(actor,point,direction)
  if(!actor.hp){actor.bleed=0;return}
  if(actor===s.p){
    if(!s.sandbox)actor.bleed=Math.min(3,(actor.bleed||0)+Math.max(.5,damage/20))
  }else{
    // Suspects have two health units. One body hit leaves 24 seconds.
    actor.bleed=(actor.bleed||0)+damage/24
  }
}

export function woundTick(s,dt,input) {
  if(s.finished||s.ending&&!s.post)return
  const {p,enemy}=s,aid=p.aid
  if(!input.bandage&&!input.tourniquet)aid.wait=false
  if(p.bleed){
    const action=aid.wait?'':input.bandage&&aid.bandage?'bandage':
      input.tourniquet&&aid.tourniquet?'tourniquet':''
    if(action!==aid.active){
      aid.active=action
      aid.progress=0
      if(action)p.loading=0
    }
    const duration=aidTimes[action]
    // Take damage only until the exact completion time. Retain fractional
    // loss between frames, so the health meter stays in whole points.
    const elapsed=action?Math.min(dt,duration*(1-aid.progress)):dt
    p.bloodLoss+=elapsed*p.bleed
    const loss=Math.floor(p.bloodLoss+1e-9)
    p.bloodLoss=Math.max(0,p.bloodLoss-loss)
    p.hp=Math.max(0,p.hp-loss)
    if(!p.hp){s.end('Officer down');return}
    if(action&&(aid.progress+=elapsed/duration)>=1-1e-9){
      aid[action]--
      aid.active=''
      aid.progress=p.bleed=p.bloodLoss=0
      aid.wait=true
    }
  }else if(input.bandage||input.tourniquet)aid.wait=true

  if(!s.post&&enemy?.bleed&&enemy.state!=='safe'&&enemy.state!=='down'){
    enemy.hp-=enemy.bleed*dt
    if(enemy.hp<=1e-9){
      enemy.hp=enemy.bleed=0
      // Reuse the normal fall, weapon drop and handoff with no second impact.
      s.resolve(false)
    }
  }
}

export function patchWounds(source) {
  const {replace,finish}=edit(source)
  const session='class lE{constructor('
  replace(session,['const aidTimes='+JSON.stringify(aidTimes)+';',firstAid,wound,woundTick,bloodEffects,session].join('\n'))
  bindAid({replace})
  replace('hp:100,ads:0','hp:100,bleed:0,bloodLoss:0,aid:firstAid(),ads:0')
  replace('this.release(),this.sandbox=e,','this.release(),this.blood=bloodEffects(this),this.sandbox=e,')
  replace('release(){this.sandbox?.dispose()', 'release(){this.blood?.dispose();this.blood=null;this.sandbox?.dispose()')
  replace('this.move(e,t)\n      if(this.barricade)',
    'woundTick(this,e,t);if(this.finished)return\n      this.move(e,t)\n      if(this.barricade)')
  replace('this.sandbox?.update(this),this.civilians(e);',
    'this.blood.update();this.sandbox?.update(this),this.civilians(e);')
  replace('resolve(e,t){const n=this.enemy;', 'resolve(e,t){const n=this.enemy;n.bleed=0;')
  replace('n.fall(this.space,t),this.ending', 'n.fall(this.space,t??Te()),this.ending')
  replace('e.enemy.hp===1?"Hit registered. A second hit triggers the fall."',
    'e.enemy.bleed?"Hit registered. The suspect is bleeding."')

  // Hold to treat. Interrupting a reload credits no unfinished rounds.
  replace('reload(){startPlayerReload(this,playerKit)}',
    'reload(){if(!this.p.aid.active)startPlayerReload(this,playerKit)}')
  replace('if(!readyToFire(e,playerKit))return;', 'if(e.aid.active||!readyToFire(e,playerKit))return;')
  replace('c=(t.ShiftLeft||t.sprint)&&!a',
    'c=(t.ShiftLeft||t.sprint)&&n.aid.tourniquet>0&&!n.aid.active&&!a')
  replace('t.aim&&n.loading<=0?1:0', 't.aim&&n.loading<=0&&!n.aid.active?1:0')
  replace('n.run=Gt(n.run,+!!c,i)', 'n.aid.lower=Gt(n.aid.lower,+!!n.aid.active,i),n.run=Gt(n.run,+!!c,i)')
  replace('e.shot++,e.delay=playerKit.delay','e.shot++,e.aid.lower=0,e.delay=playerKit.delay')
  replace('t.aim?1.92:3.44)/Math.max(1,o)', 't.aim?1.92:3.44)*(n.aid.tourniquet?1:.28)/Math.max(1,o)')
  return finish()
}
