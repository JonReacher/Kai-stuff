import {edit} from '../laptop/edit.mjs'

// Called on an evacuee's existing staggered sight check, not on every frame.
// A hint describes where that particular witness saw the suspect.
export function witnessReport(s, person) {
  if ((s.sandbox && s.sandbox.id !== 'free') || s.ending || s.post || s.finished ||
      person.spoke || s.witnessCount >= 3 || !person.root.visible) return
  const suspect=s.enemy, p=s.p
  if (Math.hypot(person.x-suspect.x,person.z-suspect.z,person.y-suspect.y) < 38 &&
      s.space.clear(person,suspect,person.height*(.87-.28*person.low),1.32-.5*suspect.low)) {
    person.sighting={x:suspect.x,y:suspect.y,z:suspect.z,time:s.timer}
  }
  const seen=person.sighting
  if (!seen || s.timer-seen.time>12 || s.command || suspect.reversing ||
      s.timer<s.nextWitness || s.lastRadio>0 || person.state!=='flee' || person.speed<2 ||
      Math.abs(person.y-p.y)>1.6 || Math.hypot(person.x-p.x,person.z-p.z)>6.5 ||
      !s.visible(person)) return

  const floor=seen.y>2.8 ? ['up','Upstairs!'] : ['ground','Ground floor!']
  const area=seen.z<-15 ? ['north','North end!'] : seen.z>15 ? ['south','South end!'] : ['bridge','By the bridge!']
  const [key,line]=s.hints.has(area[0]) ? floor : area
  if (s.hints.has(key)) return
  person.spoke=true
  s.hints.add(key)
  s.witnessCount++
  s.nextWitness=s.timer+6
  s.witness={text:line,until:s.timer+1.65,seen}
  s.sound.say(key+(person.gender==='f'?'F':'M'),s.panTo(person))
}

// Start at mall entry or restaurant deployment and stop at containment.
function responseSeconds(s) {
  return Math.max(0,Math.floor((s.post?.time ?? s.timer)-(s.enteredAt ?? 0)))
}

function responsePoints(seconds) {
  return Math.max(0,20-Math.ceil(Math.max(0,seconds-30)/3))
}

export function scoreMissionPay(grade) {
  // Calculate from S and round once so rounding never accumulates across tiers.
  const steps=['S','A','B','C','D'].indexOf(grade)
  return steps<0 ? 0 : Math.round(300 / 1.3**steps)
}

export function scoreMission(s) {
  const peaceful=s.result==='Suspect surrendered'
  const success=s.result==='Gym secured' || peaceful || s.result==='Suspect downed' || s.result==='Threat stopped'
  const seconds=responseSeconds(s)
  // The full gym sweep has an eight-minute par, including the five reports.
  const speed=success ? responsePoints(s.barricade?.gym?seconds/16:seconds) : 0
  const safety=Math.max(0,40-15*s.losses)
  const resolution=success ? 20 : 0
  // Only an observed reversal counts. A planned feint is still hidden.
  const restrained=s.barricade?.gym || s.barricade?.rescued || peaceful || s.post?.wasSurrendered || Number.isFinite(s.enemy?.feintedAt)
  const restraint=success && restrained && !s.post?.shotAfterSurrender ? 10 : 0
  const care=(s.post?.secured ? 5 : 0)+(s.post?.reported ? 5 : 0)
  const total=resolution+safety+restraint+care+speed
  const grade=!success ? 'F' : total===100 ? 'S' : total>=90 ? 'A' : total>=75 ? 'B' : total>=60 ? 'C' : 'D'
  const payout=s.sandbox ? 0 : scoreMissionPay(grade)
  return {total,grade,safety,resolution,restraint,care,success,seconds,speed,payout}
}

function beginHandoff(s, surrendered, weapon) {
  s.post={
    time:s.timer, surrendered, wasSurrendered:surrendered, downed:!!s.enemy.downed, weapon, secured:false, reported:false, medical:false,
    needsAid:!surrendered || s.losses>0 || s.enemy.hp<100 || s.p.hp<100,
    waiting:true, held:0, pending:'', objective:'Scene contained'
  }
  s.command=0
  s.prompt=''
  s.witness=null
  s.radio('Control',surrendered ? 'Weapon down. Confirm custody and report in.' :
    s.post.downed ? 'Suspect down, still alive. Secure the weapon and call medical.' :
    'Threat stopped. Secure the weapon and call medical.',2.6)
}

// Tap to act, hold to hand off at any time. The initial release prevents the
// completed surrender order from also completing the post-incident phase.
export function handoffTick(s,dt,input) {
  const post=s.post, p=s.p, a=s.enemy
  const dx=a.x-p.x, dz=a.z-p.z
  const range=Math.hypot(dx,dz,p.y-a.y)
  const bearing=Math.atan2(dx,-dz)+p.yaw
  const arrow=['↑','↗','→','↘','↓','↙','←','↖'][(Math.round(bearing*4/Math.PI)+16)%8]
  const floor=Math.abs(p.y-a.y)>2.5 ? (a.y>p.y ? ' · Upstairs' : ' · Downstairs') : ''
  const near=range<2.8 && Math.abs(p.y-a.y)<1.3 &&
    s.space.ray(p.x,p.y+p.head,p.z,dx,a.y+.8-p.y-p.head,dz,1,false)>=.999
  const secure=post.surrendered ? 'Confirm custody' : 'Secure weapon'
  const report=post.needsAid ? 'Request medical' : 'Report all clear'
  const action=!post.secured && near ? 'secure' : !post.reported && (post.needsAid || post.secured) ? 'report' : ''
  post.objective=!post.secured ? secure+' '+arrow+' '+Math.ceil(range)+' m'+floor : !post.reported ? report : 'Ready for handoff'
  const key=matchMedia('(pointer:coarse)').matches&&!s.barricade ? '[CALL]' : '[F]'
  if (post.waiting) {
    if (input.KeyF) { s.prompt='Release '+key+' to continue'; return }
    post.waiting=false
  }

  if (input.KeyF) {
    if (!post.held) post.pending=action
    post.held+=dt
    if (post.held>=1.2) {
      s.end(s.result)
      return
    }
  } else if (post.held) {
    // Don't accidentally call a different action after moving away mid-tap.
    if (post.pending==='secure' && near) {
      post.secured=true
      post.weapon.visible=false
      s.sound.click()
      if (post.surrendered) s.sound.say('hold')
      s.radio('Officer',post.surrendered ? 'Suspect in custody.' : 'Weapon secured.',1.5)
    } else if (post.pending==='report') {
      post.reported=true
      post.medical=post.needsAid
      if (post.medical) s.sound.say('medical')
      else s.sound.radio()
      s.radio('Officer',post.medical ? 'Send medical in.' : s.barricade?'Restaurant clear.':'All clear. Evacuation team can enter.',1.7)
    }
    post.held=0
    post.pending=''
    return handoffTick(s,0,input)
  }
  s.prompt=post.held>.2 ? 'Handing over  '+Math.floor(post.held/1.2*100)+'%' :
    (action ? 'Tap '+key+'  '+(action==='secure'?secure:report)+'   ·   ' : '')+'Hold '+key+'  Hand over'
}

function debrief(s) {
  const score=scoreMission(s)
  const balance=career.settle(s,score)
  const p=s.p
  const remaining=Math.max(0,37-s.evacuated-s.losses)
  const report=s.post?.medical ? 'Medical requested' : s.post?.reported ? 'All clear reported' : 'Report pending'
  const secured=s.post?.secured ? (s.post.surrendered?'Custody confirmed':'Weapon secured') : 'Team to secure scene'
  const gym=s.barricade?.gym?s.barricade:null
  const summary=gym?(score.success?'All threats stopped. Dispatch received every casualty report.':
    'Use cover between rooms. Keep your distance from the suspect in the red vest.'):score.success ? (s.barricade?.house?'Hostage rescued · ':'')+secured+' · '+report :
    s.barricade?.house ? (s.losses?'The hostage did not survive.':'The hostage rescue was not completed.') :
    s.result==='Friendly fire' ? 'A civilian was hit by your shot.' :
    s.result==='Civilians lost' ? 'Three civilians were lost.' :
    !p.hp&&p.bleed ? (p.aid.bandage||p.aid.tourniquet||p.aid.medkit ?
      'You bled out. Get behind cover and stop the bleeding.' : 'You bled out with no medical supplies left.') :
    'Use cover to break sightlines. Hold <span id="surrenderButton">'+Zt.name('use',$e.using)+'</span> within 15 m to request surrender.'
  const part=(label,value,max)=>'<div>'+label+'<b>'+value+' / '+max+'</b></div>'
  const stats=gym?[
    ['Location','Westbridge Gym'],['Suspects stopped',gym.threats.filter(a=>a.ragdoll).length+' / '+gym.threats.length],
    ['Reports to dispatch',gym.reports+' / '+gym.casualties.length],
    ['Total time',hE(s.timer)],['Shots fired',p.shot],['Officer health',p.hp+'%']
  ]:s.barricade?.house?[
    ['Location','Maple Lantern House'],['Incident','Hostage rescue'],
    ['Suspects stopped',s.barricade.threats.filter(a=>a.ragdoll).length+' / 3'],
    ['Total time',hE(s.timer)],['Shots fired',p.shot],['Officer health',p.hp+'%']
  ]:s.barricade?[
    ['Location','McDonald’s'],['Incident','Barricaded suspect'],['Total time',hE(s.timer)],
    ['Shots fired',p.shot],['Officer health',p.hp+'%']
  ]:[
    ['Civilians evacuated',s.evacuated+' / 37'],
    [score.success?'With the evacuation team':'Still inside',remaining],
    ['Directed to safety',s.called],['Civilian casualties',s.losses],
    ['Total time',hE(s.timer)],['Shots fired',p.shot],['Officer health',p.hp+'%']
  ]
  return '<div id="incidentResult"><div>'+Hs(score.success?'Mission complete':'Mission failed',s.result)+
    '<div id="scoreLine"><strong>'+score.grade+'</strong><div><span>Mission score</span><b>'+score.total+' / 100</b></div>'+
    '<div class="ledger">'+part('Resolved',score.resolution,20)+part(s.barricade?'Scene safety':'Civilian safety',score.safety,40)+
    part('Response '+hE(score.seconds),score.speed,20)+
    part(gym?'Sweep':s.barricade?.house?'Rescue':'Restraint',score.restraint,10)+part('Aftercare',score.care,10)+'</div></div>'+
    '<div id="missionPay"><span>Earned <b>$'+score.payout+'</b></span><span>Balance <b>$'+
    balance.toLocaleString('en-US')+'</b></span></div>'+
    (career.saved===false ? '<div class="saveWarning">Browser storage unavailable. Progress lasts only in this tab.</div>' : '')+
    '<p>'+summary+'</p></div><div class="incidentStats">'+cE(stats)+'</div>'+ks('retry','Redeploy',true)+
    '<div class="reportActions">'+ks('replay','Replay · 5×')+ks('quit','Main menu')+'</div></div>'
}

function incidentInterface() {
  const style=document.createElement('style')
  style.textContent=`
  #witness{position:absolute;top:23%;left:50%;transform:translateX(-50%);background:#0a1018e0;border-left:2px solid var(--accent);padding:.5em .9em;font:600 clamp(16px,1.5vw,23px) Barlow;white-space:nowrap}
  #witness:before{content:'WITNESS';font:12px Mono;letter-spacing:.11em;color:var(--accent-light);margin-right:12px}
  #witness:empty,#gymStatus:empty{display:none}
  #gymStatus{position:absolute;top:4vh;left:3vw;padding:9px 13px;border-left:3px solid var(--accent);background:#101922d9;font:clamp(10px,1.62vh,14px) Mono;letter-spacing:.05em;color:#e2f2ff}
  #hud.ordering #prompt{top:26%;font-size:clamp(13px,2vh,17px)}
  #hud.aftercare #prompt{white-space:normal;width:max-content;max-width:88vw}
  #panel article:has(#incidentResult){width:min(520px,94vw);padding:clamp(16px,3vh,30px);touch-action:pan-y}
  #incidentResult h2{font-size:clamp(26px,4.8vh,40px);margin:9px 0 15px}
  #incidentResult .row{min-height:clamp(24px,4vh,38px);font-size:clamp(14px,2vh,17px)}
  #incidentResult p{font-size:15px;margin:10px 0}
  #incidentResult .primary,#incidentResult .sub{margin-top:10px;height:clamp(40px,6vh,52px)}
  #scoreLine{display:flex;align-items:center;gap:4%;padding:12px;background:#1a2935;border-left:3px solid var(--accent)}
  #scoreLine strong{font:clamp(42px,7vh,60px)/1 Anton;color:var(--accent-light)}
  #scoreLine span{font:11px Mono;text-transform:uppercase;letter-spacing:.06em}
  #scoreLine b{display:block;font:700 clamp(20px,3vh,28px) Cond}
  #scoreLine .ledger{margin-left:auto;width:48%;color:#ccd5dd;font:14px Barlow}
  #scoreLine .ledger div{display:flex;justify-content:space-between;align-items:center;gap:4px}
  #scoreLine .ledger b{font:12px Mono;color:white;white-space:nowrap}
  #missionPay{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:9px 12px;background:#101f2c;border-left:3px solid var(--accent);text-transform:uppercase;color:#ccd5dd;font:clamp(10px,1.6vh,13px) Mono}
  #missionPay b{color:var(--accent-light);font:700 1.45em Cond;margin-left:3px}
  #incidentResult .saveWarning{margin:8px 0;font-size:14px;color:#ffd29b}
  .reportActions{display:flex;gap:8px}.reportActions .sub{padding:0 4px;letter-spacing:.04em;font-size:clamp(13px,2.2vh,16px)}
  #incidentResult #replay{color:var(--accent-light);border-color:#54adff94}
  @media(max-width:390px),(max-height:620px) and (min-width:640px){#scoreLine{gap:7px;padding:8px}#scoreLine span{font-size:9px}#scoreLine .ledger{font-size:12px;width:52%}#scoreLine .ledger b{font-size:10px}}
  @media(max-width:340px){#panel article:has(#incidentResult){padding:10px}#incidentResult h2{margin:6px 0 9px}}
  @media(max-height:620px) and (min-width:640px){
    #panel article:has(#incidentResult){width:min(820px,94vw);padding:12px}
    #incidentResult{display:grid;grid-template-columns:1fr 1fr;column-gap:18px}
    #incidentResult h2{margin:6px 0 9px}
    #incidentResult p{margin:7px 0 0;font-size:14px}
    #incidentResult .incidentStats{display:grid;grid-template-rows:repeat(7,1fr)}
  }
  @media(max-height:540px){#hud.aftercare #prompt{font-size:13px;max-width:54vw}#witness{top:25%}}
  `
  document.head.append(style)
  const msg=document.createElement('div')
  msg.id='witness'
  const gym=document.createElement('div')
  gym.id='gymStatus'
  document.getElementById('hud').append(msg,gym)
}

export function patchMission(source) {
  const {replace,block,finish}=edit(source)
  const helpers=[scoreMissionPay,witnessReport,responseSeconds,responsePoints,scoreMission,beginHandoff,handoffTick,debrief,incidentInterface]
  replace('const Ye=A=>document.getElementById(A)',helpers.join('\n')+'\nincidentInterface();\nconst Ye=A=>document.getElementById(A)')

  // Keep the desk and collision footprint. Remove only the supply boxes,
  // interaction and hints. Reloading from the initial reserve still works.
  block('const re=ri("Ammo"),Pe=h.clone()', 'for(let D=0;D<172;D++)', '')
  block('if(this.command=0,ut(i,{x:0,z:54})', 'if(t.KeyF&&this.lastRadio<=0)', 'this.command=0;')
  replace('Aim, fire, reload and resupply','Aim, fire and reload')
  replace('o.reserve<68?"Back up to the supply desk and press "+r+" to refill.":',
    '!o.reserve&&!o.mag?"Out of ammunition. Restart this exercise.":')
  replace('i.mag?"":"[R]  Reload"','i.mag?"":i.reserve?"[R]  Reload":"Out of ammunition"')

  replace('begin(e=null){if(this.release(),','begin(e=null){this.post=null;this.witness=null;this.hints=new Set();this.nextWitness=0;this.witnessCount=0;this.paPlayed=false;if(this.release(),')
  replace('this.move(.01,{})}outside(e,t)', 'this.move(.01,{});incidentReplay.reset(this)}outside(e,t)')
  replace('this.outside(e,t);return','this.outside(e,t);if(this.lot)incidentReplay.record(this);return')
  replace('this.shadows()}unsafe(e)', 'this.shadows();incidentReplay.record(this)}unsafe(e)')
  replace('n.scan=Nt(.12,.26);','n.scan=Nt(.12,.26);witnessReport(this,n);')
  replace('this.shadows()}}}', 'this.shadows();incidentReplay.record(this)}}}')
  replace('this.finished=!0,this.result=e,this.finish(this)', 'this.finished=!0,this.result=e,incidentReplay.record(this),this.finish(this)')
  replace('this.scene.add(i),this.effects.push(i)}end(e)', 'this.scene.add(i),this.effects.push(i);if(!this.sandbox)beginHandoff(this,e,i)}end(e)')
  replace('this.radio("Control",e?"Weapon down. Suspect in custody.":"Threat stopped. Medical teams moving in.",2.7)',
    'this.sandbox&&this.radio("Control",e?"Weapon down. Suspect in custody.":n.downed?"Suspect downed. Medical teams moving in.":"Threat stopped. Medical teams moving in.",2.7)')
  replace('if(this.move(e,t),this.ending>0){',`if(!this.sandbox&&!this.paPlayed&&!this.ending&&this.timer-this.enteredAt>=1.2){
        this.paPlayed=true;this.sound.say("pa")
      }
      this.move(e,t)
      if(this.post){handoffTick(this,e,t);if(this.finished)return}
      else if(this.ending>0){`)
  replace('canDirect(){return!this.lot&&','panTo(person){return incidentPan(this.p,person)}canDirect(){return !!this.post||!this.lot&&')
  replace('reload(){const e=this.p;', 'reload(){if(this.post)return;const e=this.p;')
  replace('fn("use",De.lot?"OPEN":"CALL")','fn("use",De.lot?"OPEN":"CALL"),jn.classList.toggle("aftercare",!!De.post),jn.classList.toggle("ordering",!De.ending&&!!(De.command||De.enemy?.reversing)),fn("witness",De.witness?.until>De.timer&&!De.command&&!De.enemy?.reversing&&!De.ending?De.witness.text:"")')
  block('const i=["Suspect surrendered","Threat stopped"].includes(t.result);QA.innerHTML=Hs(', '}else A==="loading"', 'QA.innerHTML=debrief(t);Ye("replay").onclick=()=>incidentReplay.open(t)')
  return finish()
}
