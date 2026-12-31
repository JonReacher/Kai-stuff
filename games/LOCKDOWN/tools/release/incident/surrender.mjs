import {edit} from '../laptop/edit.mjs'

// Injected as a Session method. The actor owns the decision, so letting go of
// the button cannot reroll it. The Surrender practice scene is always genuine.
export function surrender(focus, pressed, key, seconds) {
  const suspect = this.enemy
  if (!suspect || suspect.state === 'safe' || suspect.state === 'down') return false
  const aimed = focus === suspect
  const now = this.timer
  const assisted = this.settings.difficulty === 'Assisted'
  const smooth = x => x <= 0 ? 0 : x >= 1 ? 1 : x*x*(3-2*x)

  if (suspect.reversing) {
    // Finish the motion even when the player releases the button or moves
    // away. The normal AI still has to see the player and turn to face them.
    const phase = (now - suspect.feintedAt) / (suspect.raiseUntil - suspect.feintedAt)
    suspect.lower = 1 - smooth((phase - .22) / .46)
    if (!pressed) suspect.waitForRelease = false
    if (phase < 1) {
      this.prompt = 'Weapon coming up!'
      return true
    }
    if (now < suspect.raiseUntil + .85 || suspect.waitForRelease) {
      if (aimed || suspect.waitForRelease) {
        this.prompt = now < suspect.raiseUntil + .85
          ? 'Order refused' : 'Release [' + key + '] to retry'
        return true
      }
      return false
    }
    suspect.reversing = false
  }
  if (!aimed || !pressed) {
    suspect.lower = 0
    this.command = 0
    if (aimed) this.prompt = 'Hold [' + key + ']  Order surrender'
    return aimed
  }

  if (!this.command) {
    suspect.feint ??= (!this.sandbox || this.sandbox.id === 'free') &&
      Math.random() < (assisted ? .10 : .20)
    this.radio('Officer', 'Police! Drop the weapon!', 1.6)
    this.sound.say?.('drop')
  }
  const before = this.command
  this.command = Math.min(1, before + seconds / (this.p.ads > .58 ? 1.15 : 1.87))
  if (before < .53 && this.command >= .53) {
    this.radio('Suspect', 'Okay!', 1)
    this.sound.say?.('okay')
  }
  suspect.lower = smooth((this.command - .09) / .63)
  this.prompt = (this.command < .3 ? 'Ordering surrender' : 'Lowering weapon') +
    '  ' + Math.floor(this.command * 100) + '%'
  if (suspect.feint && this.command >= .86) {
    // No second feint. A fresh order after the player has reacted is genuine.
    // Cancel the command itself so another held frame cannot freeze the AI.
    this.command = 0
    suspect.feint = false
    suspect.reversing = suspect.waitForRelease = true
    suspect.feintedAt = now
    suspect.raiseUntil = now + (assisted ? .90 : .55)
    suspect.exposed = 0
    suspect.alarmed = false
    suspect.coverCooldown = 2
    suspect.route = ''
    suspect.timer = 0
    suspect.alert = 4
    this.prompt = 'Weapon coming up!'
    this.radio('Officer', 'Still armed!', 1.3)
  } else if (this.command === 1) {
    this.resolve(true)
    suspect.lower = 0
  }
  return true
}

export function patchSurrender(source) {
  const {replace, block, finish} = edit(source)
  const action = 'action(e,t){const n=this.focus(),i=this.p;'
  replace(action, surrender.toString().slice('function '.length) + '\n' + action)
  block('if(n===this.enemy){if(this.prompt=this.command>0?', 'n&&n.state==="hide"',
    'if(this.surrender(n,t.KeyF,s,e))return;')

  // Keep the existing burst, cooldown, reload, occlusion and damage rules.
  // Even when the player lets go mid-animation, wait for the muzzle to rise.
  replace('t.reloadTime>0||this.command>0)return;',
    't.reloadTime>0||this.command>0||this.timer<t.raiseUntil||t.dip>.10)return;')

  // Find the actual lowest point once after the weapon's scale and hand
  // anchor have been applied. The different models have very different grips.
  replace('return o.rotation.y=A==="aug"?0:Math.PI,', 'o.rotation.y=A==="aug"?0:Math.PI,')
  replace('stock:-l.min.z},r}', `stock:-l.min.z};
    const pose = r.userData
    pose.pitch = pose.short ? 1.02 : Math.asin(Math.min(.93, .34/pose.tip))
    r.rotation.x = pose.pitch
    pose.restY = .022 - l.setFromObject(r,true).min.y
    r.rotation.x = 0
    return r}`)

  // Blend into the actual crouched leg and pelvis animation. The bent torso
  // brings the shoulder forward so the existing hand solver can reach the
  // weapon as it descends. Use the same bones for both renderers and hit tests.
  replace('Pi.copy(h.root).lerp(f.root,c);const g=this.gender===',
    `Pi.copy(h.root).lerp(f.root,c);
     const lower=s?this.lower||0:0, crouch=lower?Mh[this.gender+'low'].poses[0]:null
     if(crouch)Pi.lerp(crouch.root,lower)
     const g=this.gender===`)
  replace('if(Ds.copy(h.p[C]).slerp(f.p[C],c),this.hands>.001',
    `Ds.copy(h.p[C]).slerp(f.p[C],c);
       if(crouch){
         if(C==='Spine')Ds.slerp(TA(qi,this.gender==='m'?1.42:1.18),lower)
         else if(C==='Neck')Ds.slerp(TA(qi,-.5),lower)
         else if(!C.endsWith('Arm'))Ds.slerp(crouch.p[C],lower)
       }
       if(this.hands>.001`)
  replace('if(s){const C=n.Spine2.matrixWorld.elements,',
    'if(s){const dip=this.dip=Gt(this.dip||0,lower,d);const C=n.Spine2.matrixWorld.elements,')
  replace('this.weaponAngle=Gt(this.weaponAngle,this.aimAngle+(E?.47:0)-(this.flashTime>0?.108:0),d);',
    'this.weaponAngle=Gt(this.weaponAngle,Gt(this.aimAngle+(E?.47:0)-(this.flashTime>0?.108:0),this.gun.userData.pitch,lower),d);')
  // Adjust the anchor before both arms reach for the grips. Subtract the
  // actor's foot placement correction to keep the contact above the ground.
  replace('}gc(n,"Right",-1,Te(L-.035,',
    `}if(dip>0){
       S=Gt(S,(this.gun.userData.restY-dt(-u*a,-.1,.14))/a,dip)
       v=Gt(v,C[14]+.245/a,dip)
       L=Gt(L,C[12]-.08/a,dip)
     }
     gc(n,"Right",-1,Te(L-.035,`)
  return finish()
}
