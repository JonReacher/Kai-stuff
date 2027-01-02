import {loadout} from './catalog.mjs'

// These choices live only in this tab. Until the player changes a field,
// Sandbox follows the equipped career build just as it did before.
export function sandboxLoadout(root,tr) {
  const tutorial=root.querySelector('#startTutorial')
  if(!tutorial)return
  const {guns,attachments}=armoryCatalog
  const state=career.state
  const fields=document.createElement('div')
  fields.id='sandboxLoadout'
  tutorial.before(fields)
  const slots={
    sight:tr('Sight','Mira'),barrel:tr('Barrel','Cañón'),magazine:tr('Magazine','Cargador'),
    laser:tr('Laser','Láser'),flashlight:tr('Flashlight','Linterna')
  }
  const field=(id,label,items,value,empty)=>{
    const row=document.createElement('label'),select=document.createElement('select')
    row.textContent=label
    select.id=id
    if(empty)select.add(new Option(empty,''))
    for(const item of items)select.add(new Option(tr(item.name,item.es||item.name),item.id))
    select.value=value||''
    row.append(select)
    fields.append(row)
    return select
  }
  const weapon=field('sandboxWeapon',tr('Your weapon','Tu arma'),guns,sandboxGear.selected??state.equipped)
  function parts(){
    // Leave the weapon selector focused when using a keyboard or gamepad.
    while(fields.childElementCount>1)fields.lastElementChild.remove()
    const id=weapon.value
    const gun=guns.find(g=>g.id===id)
    const mods=sandboxGear.builds.get(id)??state.builds[id]??[]
    for(const [slot,name] of Object.entries(slots)){
      const choices=attachments.filter(a=>a.slot===slot&&(!gun.compatible||gun.compatible.includes(a.id)))
      if(!choices.length)continue
      const active=choices.find(a=>mods.includes(a.id))
      const empty=slot==='sight'?tr('Iron sights','Miras abiertas'):tr('None','Ninguno')
      const select=field('sandbox-'+slot,name,choices,active?.id,empty)
      select.oninput=()=>{
        sandboxGear.selected=id
        sandboxGear.builds.set(id,Array.from(fields.querySelectorAll('select')).slice(1).map(s=>s.value).filter(Boolean))
      }
    }
  }
  weapon.oninput=()=>{
    sandboxGear.selected=weapon.value
    parts()
  }
  parts()
}

export function deploymentKit(catalog,state,sandbox,scene,trial) {
  if(scene==='range'&&trial)return trial
  if(!scene||scene==='gym'||scene==='barricade'||!sandbox.selected)return loadout(catalog,state)
  return loadout(catalog,state,sandbox.selected,sandbox.builds.get(sandbox.selected))
}
