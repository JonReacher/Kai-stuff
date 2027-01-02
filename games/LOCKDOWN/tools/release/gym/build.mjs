import {edit} from '../laptop/edit.mjs'
import {gymLayout} from './layout.mjs'
import {gymSpace,gymRoster} from './space.mjs'
import {gymFinish,gymSigns,gymDoorFinish,buildGym} from './scene.mjs'
import {gymMission,gymBlastDamage,gymReportTarget,gymVest} from './mission.mjs'

function gymBrief(tr,use){
  const kit=loadout(armoryCatalog,career.state)
  return '<div class="mrow"><span>'+kit.gun.name+' · '+tr('Extra reserve','Reserva adicional')+
    '</span><strong>'+tr('Extreme','Extremo')+'</strong></div><p>'+
    tr('Clear all wings. Up to four suspects per room, some in armor. One suspect on the court wears an explosive vest that detonates when hit or at close range.',
      'Despeja cada ala. Hasta cuatro sospechosos por sala, algunos con blindaje. En la cancha hay un chaleco explosivo que se activa al recibir un disparo o al acercarte.')+
    '</p><p>'+tr('Press '+use+' to open doors and report each deceased civilian to dispatch. Amber dots on the map mark outstanding reports.',
      'Pulsa '+use+' para abrir puertas y avisar a central de cada civil fallecido. Los puntos ámbar del mapa indican los avisos pendientes.')+'</p>'
}

export function patchGym(source){
  const {replace,finish}=edit(source)
  const start='function houseBrief('
  replace(start,[gymBrief,gymLayout,gymSpace,gymRoster,gymFinish,gymSigns,gymDoorFinish,buildGym,gymVest,
    gymBlastDamage,gymReportTarget,gymMission,start].join('\n'))
  replace('Maple Lantern House</option></select>',`Maple Lantern House</option><option value="gym" '+
      (missionMap==="gym"?"selected":"")+'>Westbridge Gym</option></select>`)
  replace('+armoryBrief(C,missionMap!=="mall")',
    '+(missionMap==="gym"?gymBrief(C,!M&&dA?"USE":j):armoryBrief(C,missionMap!=="mall"))\n     if(missionMap==="gym")return site')
  replace('s.start(missionMap==="house"', 's.start(missionMap==="gym"?"gym":missionMap==="house"')
  replace('Pt("loading",A==="house"', 'Pt("loading",A==="gym"||A==="house"')
  replace('Hs(e==="house"', 'Hs(e==="gym"?"Westbridge Gym":e==="house"')
  replace('De.barricade=A==="house"','De.barricade=A==="gym"?gymMission():A==="house"')
  replace('De?.barricade?.house?"house"','De?.barricade?.gym?"gym":De?.barricade?.house?"house"')
  replace('Ye("loadText").textContent=De.barricade?.house','Ye("loadText").textContent=De.barricade?.gym?"Westbridge Gym…":De.barricade?.house')
  replace('Hs(De.barricade?.house','Hs(De.barricade?.gym?"Westbridge Gym":De.barricade?.house')
  replace('QA.querySelector(".hint").textContent=De.lot?.restaurant?',
    'QA.querySelector(".hint").textContent=De.barricade?.gym?"▲ Officer    •    Amber dots need reports. Green rooms are clear.":De.lot?.restaurant?')
  replace('&&De.radio("Controls",Th(),5)','&&!De.barricade?.gym&&De.radio("Controls",Th(),5)')

  replace('if(room&&!room.house){','if(room&&!room.house&&!room.gym){')
  replace('lot.space=room?.house?', 'lot.space=room?.gym?gymSpace(lot.plan,lot.doors):room?.house?')
  replace('if(room?.house)room.start(session)','if(room?.gym||room?.house)room.start(session)')
  replace('if(this.barricade.house)this.barricade.tick','if(this.barricade.gym||this.barricade.house)this.barricade.tick')
  replace('if(!this.barricade?.house)this.civilians','if(!this.barricade?.gym&&!this.barricade?.house)this.civilians')
  replace('canDirect(){if(this.lot?.restaurant)', 'canDirect(){if(this.barricade?.gym)return !!(this.post||this.space.near(this.p)||gymReportTarget(this.space,this.p));if(this.lot?.restaurant)')
  // The carrier uses the unarmed running cycle so both arms swing.
  replace('s=this.role==="subject",r=this.state', 's=this.role==="subject"&&!this.vest,r=this.state')
  replace('new Rn(1.55,1.18),o,38','new Rn(1.55,1.18),o,144')
  replace('fn("prompt",o);',`fn("prompt",o);
    const gym=De.barricade?.gym&&De.barricade
    fn("gymStatus",gym?gym.remaining+" THREATS   /   "+gym.reports+" OF "+gym.casualties.length+" REPORTED":"");`)
  replace('if(this.enemy?.root.visible)incidentStep', 'if(!this.barricade?.gym&&this.enemy?.root.visible)incidentStep')
  replace('n.animate(n.skip),n.skip=0,n.root.updateMatrixWorld(!0)',
    'n.animate(n.skip),n.skip=0,n.root.updateMatrixWorld(!0),n.syncGear?.()')
  replace('if(enemy?.flash.visible)muzzlePulse','if(De.barricade?.gym)De.barricade.draw(De);else if(enemy?.flash.visible)muzzlePulse')
  return finish()
}
