import {readFileSync} from 'node:fs'
import {edit} from '../laptop/edit.mjs'
import {aimSettings,newAim,recoverRecoil,constrainAim,lookInput,aimDirection,projectAim} from './input.mjs'
import {laserTrace,railLaser} from './laser.mjs'
import {aimFields,bindAim} from './menu.mjs'

// Individual CSS translation preserves the rotation on the hit indicator.
// Both renderers feed this overlay in display pixels, even during Auto.
function placeReticle(aim) {
  const shift=aim.x||aim.y?(aim.x*innerHeight/2)+'px '+(-aim.y*innerHeight/2)+'px':''
  if(shift===placeReticle.last)return
  placeReticle.last=shift
  for(const id of ['aimDot','dot','hit'])Ye(id).style.translate=shift
}

function aimMarkers(p) {
  const ready=!p.loading&&!p.aid.active&&p.kick<.21
  const laser=playerKit.mods.includes('laser')&&p.run<.55
  const sight=RA.optic?(p.ads-.87)/.13:0
  Ye('dot').style.opacity=ready?Math.max(0,sight):0
  Ye('aimDot').hidden=!It.tinyDot||laser||sight>.1||p.run>.55||!!p.loading||!!p.aid.active
}

export function patchAim(source) {
  const {replace,block,finish}=edit(source)
  const style=readFileSync(new URL('menu.css',import.meta.url),'utf8').replaceAll('\r\n','\n')
  const chart=readFileSync(new URL('../incident/damage-map.svg',import.meta.url),'utf8').trim()
  const init='const resolution=(function resolutionControl()'
  replace(init,[
    aimSettings,newAim,recoverRecoil,constrainAim,lookInput,aimDirection,projectAim,laserTrace,railLaser,placeReticle,aimMarkers,aimFields,bindAim,
    'const damageMap='+JSON.stringify(chart)+',bloodLevels=[0,.5,1,2];',
    'aimSettings(It);',
    'if(!bloodLevels.includes(It.bloodLevel))It.bloodLevel=2;',
    'document.head.appendChild(document.createElement("style")).textContent='+JSON.stringify(style)+';',
    init
  ].join('\n'))
  // Keep the Gameplay location, input events, and pause/back stack.
  block('pe("sensitivity",C("Mouse sensitivity"', ';case"credits":', 'aimFields(C,Se,pe,ce)')
  replace('h.hidden=!1,o("done").onclick=Je=>se(!Je.detail)',
    'h.hidden=!1,B==="gameplay"&&bindAim(h,e,C,t,$e),o("done").onclick=Je=>se(!Je.detail)')
  replace('Me.valueAsNumber+=Je;', 'Me.valueAsNumber+=Je*(Number(Me.step)||1);')
  replace('Array.from(h.querySelectorAll("input,select,a,button"))',
    'Array.from(h.querySelectorAll("input,select,a,button,summary"))')
  // Keep the old saved values 0/1/2 while exposing four evenly spaced stops.
  replace('j.type==="range"?Number(j.value):j.value',
    'fe==="bloodLevel"?bloodLevels[j.valueAsNumber]:j.type==="range"?Number(j.value):j.value')
  // Native range events can run the field's refresh before bubbling up
  // here. Let bindAim own the text of labelled outputs.
  replace('j.type==="range"&&(j.nextElementSibling.textContent=j.value)',
    'j.type==="range"&&!j.hasAttribute("aria-valuetext")&&(j.nextElementSibling.textContent=j.value)')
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
    'constrainAim(this,e);const h=(c?5.65:a?1.72:t.aim?1.92:3.44)')
  replace('n.kick*=Math.exp(-e*13)','recoverRecoil(n,e,playerKit.recoil,playerKit.gun.recovery)')
  replace('focus(){const e=this.camera.position,t=this.camera.getWorldDirection(Te())',
    'focus(){const e=this.camera.position,t=aimDirection(this,Te())')
  replace('const t=this.camera.getWorldDirection(Te()),n=this.camera.position',
    'const t=aimDirection(this,Te()),n=this.camera.position')
  replace('function dr(){if(RA.update(De.p,De.timer,uA.aspect),et.cpu)',
    'const aimVector=Te();function dr(){const offset=projectAim(De,aimVector);placeReticle(offset);if(RA.update(De.p,De.timer,uA.aspect,offset),et.cpu)')
  // Keep the last shot on the map, with no compass or position readout.
  block('for(let A=-12;A<=24;A++){','function fn(A,e){','')
  replace('const A=De.p,e=De.heard,t=De.message,n=De.sandbox','const A=De.p,t=De.message,n=De.sandbox')
  block('fn("area","Sandbox / "+','const c=$e.using?Uh()?','')
  block('}else fn("area",De.lot?', 'fn("mag",String(A.mag)', '}')
  block('fn("stance",A.low||ot.ControlLeft?', 'Ye("health").firstElementChild','')
  block('Ye("reticle").style.opacity=', 'const s=De.lot?.restaurant&&dA', 'aimMarkers(A);')
  return finish()
}
