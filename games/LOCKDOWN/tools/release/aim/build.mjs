import {readFileSync} from 'node:fs'
import {edit} from '../laptop/edit.mjs'
import {aimSettings,newAim,constrainAim,lookInput,aimDirection,projectAim} from './input.mjs'
import {aimFields,bindAim} from './menu.mjs'

// Individual CSS translation preserves the rotation on the hit indicator.
// Both renderers feed this overlay in display pixels, even during Auto.
function placeReticle(aim) {
  const shift=aim.x||aim.y?(aim.x*innerHeight/2)+'px '+(-aim.y*innerHeight/2)+'px':''
  if(shift===placeReticle.last)return
  placeReticle.last=shift
  for(const id of ['reticle','dot','hit'])Ye(id).style.translate=shift
}

export function patchAim(source) {
  const {replace,block,finish}=edit(source)
  const style=readFileSync(new URL('menu.css',import.meta.url),'utf8').replaceAll('\r\n','\n')
  const init='const resolution=(function resolutionControl()'
  replace(init,[
    aimSettings,newAim,constrainAim,lookInput,aimDirection,projectAim,placeReticle,aimFields,bindAim,
    'aimSettings(It);',
    'document.head.appendChild(document.createElement("style")).textContent='+JSON.stringify(style)+';',
    init
  ].join('\n'))
  // Keep the Gameplay location, input events, and pause/back stack.
  block('pe("sensitivity",C("Mouse sensitivity"', ';case"credits":', 'aimFields(C,Se,pe,ce)')
  replace('h.hidden=!1,o("done").onclick=Je=>se(!Je.detail)',
    'h.hidden=!1,B==="gameplay"&&bindAim(h,e,C,t,$e),o("done").onclick=Je=>se(!Je.detail)')
  replace('Me.valueAsNumber+=Je;', 'Me.valueAsNumber+=Je*(Number(Me.step)||1);')
  replace('function Sh(){try{localStorage.lockdownSettings',
    'function Sh(){if(De?.freeAim)constrainAim(De);try{localStorage.lockdownSettings')

  // Stick drift filtering stays independent of weapon travel, look rates,
  // left-stick movement, and the original nonlinear radial response.
  replace('Za(m.axes,u?3:2,.135,1.55)','Za(m.axes,u?3:2,It.stickDeadzone/100,1.55)')
  replace('const r=n*(e.settings?.padSensitivity||100)/100*95/(e.settings?.sensitivity||95);e.look(this.rx*r*1430,this.ry*r*980)',
    'e.look(this.rx*n*1430,this.ry*n*980,"pad")')
  replace('(e.clientY-Zn.clientY)*2.25),Zn=e','(e.clientY-Zn.clientY)*2.25,"touch"),Zn=e')
  block('look(e,t){const n=this.p,i=this.settings.sensitivity', 'move(e,t){const n=this.p',
    'look(x,y,device){lookInput(this,x,y,device)}')
  replace('this.sandbox=e,this.p={x:0,z:6.5','this.sandbox=e,this.freeAim=newAim(),this.p={x:0,z:6.5')
  replace('this.leaveLot(),Object.assign(this.p,','this.leaveLot(),this.freeAim=newAim(),Object.assign(this.p,')
  replace('const h=(c?5.65:a?1.72:t.aim?1.92:3.44)',
    'if(this.freeAim.yaw||this.freeAim.pitch)constrainAim(this);const h=(c?5.65:a?1.72:t.aim?1.92:3.44)')
  replace('focus(){const e=this.camera.position,t=this.camera.getWorldDirection(Te())',
    'focus(){const e=this.camera.position,t=aimDirection(this,Te())')
  replace('const t=this.camera.getWorldDirection(Te()),n=this.camera.position',
    'const t=aimDirection(this,Te()),n=this.camera.position')
  replace('function dr(){if(RA.update(De.p,De.timer,uA.aspect),et.cpu)',
    'const aimVector=Te();function dr(){const offset=projectAim(De,aimVector);placeReticle(offset);if(RA.update(De.p,De.timer,uA.aspect,offset),et.cpu)')
  replace('RA.optic&&!A.loading&&A.kick<.21?Math.max(0,(A.ads-.87)/.13):0',
    'RA.optic&&!A.loading&&A.kick<.21?Math.max(playerKit.mods.includes("bridge")?1-Math.max(A.ads,A.run):0,(A.ads-.87)/.13):0')
  return finish()
}
