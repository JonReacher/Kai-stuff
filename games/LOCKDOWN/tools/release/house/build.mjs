import {edit} from '../laptop/edit.mjs'
import {houseSpace} from './space.mjs'
import {houseMission,houseKnife,houseGrip} from './mission.mjs'

function houseBrief(tr,use){
  return '<p>'+tr('Three suspects inside. Two have pistols, one has a knife. A gunman is holding a hostage in the upstairs bedroom.',
    'Hay tres sospechosos. Dos llevan pistola y uno lleva cuchillo. Un hombre armado retiene a un rehén en el dormitorio de arriba.')+
    '</p><p>'+tr('Use '+use+' at doors. Shoot the captor without hitting the hostage and stop all three threats.',
    'Usa '+use+' en las puertas. Dispara al captor sin herir al rehén y neutraliza las tres amenazas.')+'</p>'+
    '<small>Maple Lantern House · Amirchyk · Sketchfab · CC BY 4.0</small>'
}

export function patchHouse(source){
  const {replace,finish}=edit(source)
  const start='function restaurantBrief('
  replace(start,[houseBrief,houseSpace,houseKnife,houseGrip,houseMission,start].join('\n'))
  replace("McDonald’s</option></select>',\"missionMap\")+armoryBrief(C,missionMap===\"restaurant\")",
    `McDonald’s</option><option value="house" '+
      (missionMap==="house"?"selected":"")+'>Maple Lantern House</option></select>',"missionMap")+armoryBrief(C,missionMap!=="mall")
     if(missionMap==="house")return site+houseBrief(C,!M&&dA?"USE":j)`)
  replace('s.start(missionMap==="restaurant"', 's.start(missionMap==="house"?"house":missionMap==="restaurant"')
  replace("scene==='barricade'||!sandbox.selected","scene==='house'||scene==='barricade'||!sandbox.selected")
  replace('Pt("loading",A==="barricade")','Pt("loading",A==="house"?A:A==="barricade")')
  replace('Hs(e?"McDonald’s"', 'Hs(e==="house"?"Maple Lantern House":e?"McDonald’s"')
  replace('De.barricade=A==="barricade"', 'De.barricade=A==="house"?houseMission():A==="barricade"')
  replace('De?.barricade?"barricade"', 'De?.barricade?.house?"house":De?.barricade?"barricade"')
  replace('Ye("loadText").textContent="McDonald’s…"', 'Ye("loadText").textContent=De.barricade?.house?"Maple Lantern House…":"McDonald’s…"')
  replace('Hs(De.lot?.restaurant?"McDonald’s"', 'Hs(De.barricade?.house?"Maple Lantern House":De.lot?.restaurant?"McDonald’s"')
  // Share the restaurant's standalone character textures, door rendering,
  // blood projection, input prompts and release/recovery lifecycle.
  replace('A===t.id||A==="eq_"+t.gun','t.ids?.includes(A)||A===t.id||A==="eq_"+t.gun')
  replace('if(room){\n    room.id=', 'if(room&&!room.house){\n    room.id=')
  replace('lot.space=restaurantSpace(lot,Su,room)','lot.space=room?.house?houseSpace(lot):restaurantSpace(lot,Su,room)')
  replace('if(room)startBarricade(session)','if(room?.house)room.start(session);else if(room)startBarricade(session)')
  replace('barricadeTick(this,e,t);','if(this.barricade.house)this.barricade.tick(this,e,t);else barricadeTick(this,e,t);')
  replace('this.sandbox?.update(this),this.civilians(e);','this.sandbox?.update(this);if(!this.barricade?.house)this.civilians(e);')
  replace('this.gun=b0(r)','this.gun=r==="knife"?houseKnife():b0(r)')
  replace('this.gun.visible=this.state!=="safe"}this.root.position',
    'this.gun.visible=this.state!=="safe";if(this.holding||this.gunId==="knife")houseGrip(this,a)}this.root.position')
  replace('this.gun.children[0].children[0].material.dispose()', 'if(this.gunId==="knife")this.gun.children[0].children[1].material.dispose();this.gun.children[0].children[0].material.dispose()')
  replace('if(!this.sandbox)beginHandoff(this,e,i)',
    'if(!this.sandbox&&(!this.barricade?.house||this.barricade.threats.every(a=>a.ragdoll)))beginHandoff(this,e,i)')
  return finish()
}
