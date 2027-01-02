import {edit} from '../laptop/edit.mjs'
import {catalog as armoryCatalog} from '../armory/catalog.mjs'
import {bloodEffects,bloodTexture,bloodCanvas,bloodSurfaces,fitBloodMark} from './blood.mjs'
import {bindAid} from './aid.mjs'

export const downHP=27
export const aidTimes={bandage:2.2,tourniquet:.4,medkit:armoryCatalog.medkit.seconds}

// Only the issued supplies refill each deployment. A spent tourniquet stays on.
export function firstAid(medkit=0) {
  return {bandage:2,tourniquet:1,medkit,active:'',progress:0,lower:0,wait:false}
}

// The same transition handles direct hits and accumulated blood loss.
// A living casualty stays incapacitated until the evacuation team takes over.
function incapacitate(s,enemy,direction) {
  enemy.downed=enemy.hp>0
  if(!enemy.hp)enemy.bleed=0
  if(s.barricade?.stop)return s.barricade.stop(s,enemy,direction)
  if(!s.ending&&!s.post&&enemy.state!=='safe'&&enemy.state!=='down'){
    s.resolve(false,direction)
    return
  }
  // A resolution already dropped the weapon. Keep the original response
  // time, task progress and weapon reference, even if the suspect dies.
  if(enemy.state!=='down')enemy.fall(s.space,direction??enemy.root.position.clone().setScalar(0))
  if(!s.post&&(!s.sandbox||s.result==='Friendly fire'))return
  if(s.post){
    s.post.downed=enemy.downed
    s.post.surrendered=false
  }
  s.result=enemy.downed?'Suspect downed':'Threat stopped'
}

// Called once per connected shot, after combining all pellets. Keep the
// sandbox's automatic recovery and its count of incoming hits intact.
export function wound(s,actor,damage,point,direction) {
  if(actor.hp<=0)return
  actor.hp=Math.max(0,actor.hp-damage)
  s.blood?.hit(actor,point,direction)
  if(actor===s.p){
    if(!actor.hp){actor.bleed=0;actor.downed=false;return}
    if(!s.sandbox){
      actor.bleed=Math.min(3,(actor.bleed||0)+Math.max(.5,damage/20))
      actor.downed=actor.hp<=downHP
    }
    return
  }
  if(s.post?.wasSurrendered)s.post.shotAfterSurrender=true
  if(s.post&&!s.post.needsAid){
    s.post.needsAid=true
    s.post.reported=false
  }
  actor.bleed=(actor.bleed||0)+damage/30
  if(actor.hp<=downHP)incapacitate(s,actor,direction)
}

export function woundTick(s,dt,input,career) {
  if(s.finished)return
  const {p,enemy}=s,aid=p.aid
  const held=input.bandage||input.tourniquet||input.medkit
  if(!held)aid.wait=false
  const action=aid.wait?'':p.bleed&&input.bandage&&aid.bandage?'bandage':
    p.bleed&&input.tourniquet&&aid.tourniquet?'tourniquet':
    input.medkit&&aid.medkit&&p.hp>0&&p.hp<100?'medkit':''
  if(action!==aid.active){
    aid.active=action
    aid.progress=0
    if(action)p.loading=0
  }
  if(held&&!action&&!p.bleed)aid.wait=true
  const duration=aidTimes[action]
  const elapsed=action?Math.min(dt,duration*(1-aid.progress)):dt
  if(p.bleed){
    // Take damage only until the exact completion time. Retain fractional
    // loss between frames, so the health meter stays in whole points.
    p.bloodLoss+=elapsed*p.bleed
    const loss=Math.floor(p.bloodLoss+1e-9)
    p.bloodLoss=Math.max(0,p.bloodLoss-loss)
    p.hp=Math.max(0,p.hp-loss)
    p.downed=p.hp>0&&p.hp<=downHP
    if(!p.hp){s.end('Officer down');return}
  }
  if(action&&(aid.progress+=elapsed/duration)>=1-1e-9){
    aid.active=''
    aid.progress=0
    aid.wait=true
    // Recheck the save at completion in case another tab used the last kit.
    if(action==='medkit'&&!career.useMedkit())aid.medkit=0
    else{
      aid[action]--
      if(action==='medkit')p.hp=Math.min(100,p.hp+armoryCatalog.medkit.heal)
      p.bleed=p.bloodLoss=0
      p.downed=false
    }
  }

  for(const suspect of s.barricade?.threats||[enemy])if(suspect?.bleed){
    suspect.hp=Math.max(0,suspect.hp-suspect.bleed*dt)
    if(suspect.hp<1e-9)suspect.hp=0
    if(!suspect.hp||(!suspect.downed&&suspect.hp<=downHP+1e-9)){
      incapacitate(s,suspect)
    }
  }
}

export function patchWounds(source) {
  const {replace,finish}=edit(source)
  const session='class lE{constructor('
  replace(session,['const downHP='+downHP+',aidTimes='+JSON.stringify(aidTimes)+';',firstAid,incapacitate,wound,woundTick,
    bloodSurfaces,fitBloodMark,bloodCanvas,bloodTexture,bloodEffects,session].join('\n'))
  replace('e.cpu||Ch(A,Y),i.finalize()', 'i.bloodRay=bloodSurfaces(A.children),e.cpu||Ch(A,Y),i.finalize()')
  replace('lot.space=restaurantSpace(lot,Su,room)', `lot.space=restaurantSpace(lot,Su,room)
  lot.space.bloodRay=bloodSurfaces([...lot.scene.children,...lot.doors.flatMap(door=>door.children)])`)
  bindAid({replace})
  replace('hp:100,ads:0','hp:100,downed:false,bleed:0,bloodLoss:0,aid:firstAid(this.sandbox?0:career.state.medkits),ads:0')
  replace('this.release(),this.sandbox=e,','this.release(),this.blood=bloodEffects(this),this.sandbox=e,')
  replace('release(){this.sandbox?.dispose()', 'release(){this.blood?.dispose();this.blood=null;this.sandbox?.dispose()')
  replace('this.move(e,t)\n      if(this.barricade)',
    'woundTick(this,e,t,career);if(this.finished)return\n      this.move(e,t)\n      if(this.barricade)')
  replace('this.sandbox?.update(this),this.civilians(e);',
    'this.blood.update();this.sandbox?.update(this),this.civilians(e);')
  replace('this.result=e?"Suspect surrendered":"Threat stopped"',
    'this.result=e?"Suspect surrendered":n.downed?"Suspect downed":"Threat stopped"')
  replace('n.fall(this.space,t),this.ending', 'n.fall(this.space,t??Te()),this.ending')
  replace('e.enemy.hp===1?"Hit registered. A second hit triggers the fall."',
    'e.enemy.bleed?"Suspect bleeding · "+Math.ceil(e.enemy.hp)+" HP · Down at "+downHP+" HP"')

  // Hold to treat. Interrupting a reload credits no unfinished rounds.
  replace('reload(){startPlayerReload(this,playerKit)}',
    'reload(){if(!this.p.aid.active)startPlayerReload(this,playerKit)}')
  replace('if(!readyToFire(e,playerKit))return;', 'if(e.aid.active||!readyToFire(e,playerKit))return;')
  // A conscious officer can still fire, crawl to cover and treat wounds.
  replace('a=n.low||t.ControlLeft','a=n.downed||n.low||t.ControlLeft')
  replace('a?.99:1.63','n.downed?.54:a?.99:1.63')
  replace('const u=l*.46;', 'const u=n.downed?0:l*.46;')
  replace('c=(t.ShiftLeft||t.sprint)&&!a',
    'c=(t.ShiftLeft||t.sprint)&&!n.aid.active&&!a')
  replace('t.aim&&n.loading<=0?1:0', 't.aim&&n.loading<=0&&!n.aid.active?1:0')
  replace('n.run=Gt(n.run,+!!c,i)', 'n.aid.lower=Gt(n.aid.lower,+!!n.aid.active,i),n.run=Gt(n.run,+!!c,i)')
  replace('e.shot++,e.delay=playerKit.delay','e.shot++,e.aid.lower=0,e.delay=playerKit.delay')
  replace('t.aim?1.92:3.44)/Math.max(1,o)', 't.aim?1.92:3.44)*(n.downed?.32:1)*(n.aid.tourniquet?1:.85)/Math.max(1,o)')
  return finish()
}
