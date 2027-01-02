import {readFileSync} from 'node:fs'
import {edit} from '../laptop/edit.mjs'
import {startPlayerReload,feedPlayerAmmo,readyToFire,advanceFire} from './ammo.mjs'
import {createCareer} from './career.mjs'
import {credits} from './credits.mjs'
import {catalog,loadout,previewLayers} from './catalog.mjs'
import {armoryMenu,armoryBrief,armoryCounter} from './menu.mjs'
import {sandboxLoadout,deploymentKit} from './sandbox.mjs'

export function patchArmory(source) {
  const {replace,finish}=edit(source)
  const read=file=>readFileSync(new URL(file,import.meta.url))
  const previews={}
  for(const gun of catalog.guns){
    for(const layer of previewLayers(gun)){
      const name=gun.id+layer
      previews[name]='data:image/webp;base64,'+read('art/'+name+'.webp').toString('base64')
    }
  }
  const start='const Ye=A=>document.getElementById(A)'
  replace(start,[startPlayerReload,feedPlayerAmmo,readyToFire,advanceFire,createCareer,loadout,armoryMenu,armoryBrief,armoryCounter,
    sandboxLoadout,deploymentKit,'const sandboxGear={selected:null,builds:new Map()};',
    'const armoryCatalog='+JSON.stringify(catalog)+',armoryArt='+JSON.stringify(previews)+';',
    'const career=createCareer(armoryCatalog);let playerKit=loadout(armoryCatalog,career.state);',
    'armoryCounter('+JSON.stringify(read('menu.css').toString('utf8').replaceAll('\r\n','\n'))+');',
    start].join('\n'))

  // Route through the existing menu so back, controller detection, language
  // changes and duplicate-click filtering still use the release's handlers.
  replace('deploy:"Deploy",','deploy:"Deploy",armory:"Armory",')
  replace('deploy:"Iniciar",','deploy:"Iniciar",armory:"Armería",')
  replace('function J(B,j,fe=!1){I=null,','function J(B,j,fe=!1){if(B===l)armoryCounter();I=null,')
  replace('function Y(B,j){I=null,','function Y(B,j){if(B==="armory"){v=B;l.hidden=true;h.hidden=false;armoryMenu(h,C,()=>se(true));return}I=null,')
  replace('function Ge(B){if(!B)return;', 'function Ge(B){if(!B)return;if(v==="armory"&&!h.hidden){h.firstElementChild.navigate(B);return}')
  replace('if(!n())return;const j=x===a&&B.code===r.keys.pause;',
    `if(!n())return;if(v==="armory"&&!h.hidden){
      if(B.ctrlKey||B.metaKey||B.altKey)return
      const key={Escape:"back",Backspace:"back",ArrowLeft:"left",ArrowRight:"right",ArrowUp:"up",ArrowDown:"down",Enter:"select",Space:"select"}[B.code]
      if(key){B.preventDefault();B.stopImmediatePropagation();if(!B.repeat||!["select","back"].includes(key))Ge(key)}
      return
    }const j=x===a&&B.code===r.keys.pause;`)
  replace('["range","Glock 17","Aim, fire and reload","Glock 17",',
    '["range","Firing range","Aim, fire and reload","Campo de tiro",')
  replace('Tutorial.bind(h,S,s);','sandboxLoadout(h,C);Tutorial.bind(h,S,s);')
  // Left/right already edits the focused selection. Visit each loadout
  // field in order with up/down, then resume grid navigation for scenes.
  replace('(v==="controls"||v==="sandbox")&&B!=="select"&&!we',
    '(v==="controls"||v==="sandbox"&&!Me.closest("#sandboxLoadout")&&!(Me.id==="startTutorial"&&B==="up"))&&B!=="select"&&!we')

  const libraries='[C("Game libraries","Bibliotecas"),"Three.js / fflate"]'
  replace(libraries+'])',libraries+','+JSON.stringify(credits).slice(1,-1)+
    '])+ie(C("Supplied models adapted for play with optimized geometry and textures, animated parts, new sight alignment, glass and doors.",'+
    '"Modelos adaptados con geometría y texturas optimizadas, piezas animadas, miras ajustadas, cristales y puertas."))')

  // Hook only the player session. Suspect profiles, equipment, drops and
  // random selection remain on their own original paths.
  replace('async function Qh(A,e,lesson,plan){','async function Qh(A,e,lesson,plan,trial){')
  replace('We="loading",Xt.hidden=!0,an.show()', 'playerKit=deploymentKit(armoryCatalog,career.state,sandboxGear,A,trial);We="loading",Xt.hidden=!0,an.show()')
  replace('if(De.begin(n,plan),et.renderLists',`RA.reset(playerKit)
    fn("weaponName",playerKit.gun.name+(playerKit.gun.automatic?"   /   AUTO":playerKit.gun.id==="revolver"?"   /   DA":"   /   SEMI"))
    if(De.begin(n,plan),et.renderLists`)
  replace(',io=17,so=68;function oE(A,e)', ';function oE(A,e)')
  replace('mag:io,reserve:so,loading:0','mag:playerKit.mag,reserve:playerKit.reserve,loading:0')
  replace('let E=Math.min(io-n.mag,n.reserve);n.mag+=E,n.reserve-=E','feedPlayerAmmo(this,playerKit)')
  replace('reload(){if(this.post)return;const e=this.p;e.loading||e.mag===io||!e.reserve||(e.loading=1.85,this.sound.click(.1),this.sound.click(.94),this.sound.click(1.48))}',
    'reload(){startPlayerReload(this,playerKit)}')
  replace('if(e.delay>0||e.loading>0||e.run>.55)return;', 'if(!readyToFire(e,playerKit))return;')
  replace('e.shot++,e.delay=.16,e.kick=1','e.shot++,e.delay=playerKit.delay,e.kick=1')
  replace('this.sound.shot(),this.lot','this.sound.shot(0,0,shotIndoors(this,e),playerKit.barrel,undefined,playerKit.gun.id),this.lot')
  replace('n.pitch+n.kick*.034','n.pitch+n.kick*playerKit.recoil')
  replace('n.ads=Gt(n.ads,t.aim&&n.loading<=0?1:0,i)', 'n.ads=Gt(n.ads,t.aim&&n.loading<=0?1:0,playerKit.ads===1?i:1-Math.exp(-e*playerKit.aimRate))')
  // Preserve the click-to-fire / drag-to-look fallback without pointer lock.
  // A stationary hold starts a burst, and release must not fire a second tap.
  replace('Un={button:A.button,moved:0}', 'Un={button:A.button,moved:0,start:De.timer}')
  replace('Un.moved<5&&We==="play"', '!Un.firing&&Un.moved<5&&We==="play"')
  replace('const n=ot.tapF', `if(playerKit.gun.automatic&&Un&&!Un.firing&&Un.moved<5&&De.timer-Un.start>=.15){
      Un.firing=true
      ur("Mouse"+Un.button,true)
    }
    const n=ot.tapF`)
  replace('aim:"aim",use:"KeyF"', 'fire:"fire",aim:"aim",use:"KeyF"')
  replace('e==="fire"?De.shoot()', 'e==="fire"?(ot.fire=true,De.shoot())')
  // Held input schedules automatic rounds. Don't also queue a pad tap
  // during cooldown, which could fire after the trigger is released.
  replace('this.fireBuffer=.22', 'this.fireBuffer=playerKit.gun.automatic&&e.p.delay>0?0:.22')
  replace('sprint:this.running,KeyF:', 'sprint:this.running,fire:this.held("fire"),KeyF:')
  replace('n.delay=Math.max(0,n.delay-e)', 'advanceFire(this,playerKit,t.fire,e)')
  return finish()
}
