// UI functions are embedded with the game. Use the menu's own translation
// callback and navigation events for keyboard, mouse, touch and controller.
export function armoryCounter(css) {
  const get=id=>document.getElementById(id)
  if(css){
    const style=document.createElement('style')
    style.textContent=css
    document.head.append(style)
    get('sandbox').insertAdjacentHTML('afterend','<button id="armory" data-item="armory">Armory</button>')
    get('menu').insertAdjacentHTML('beforeend','<div id="funds"></div>')
    window.addEventListener('storage',event=>{
      if(event.key===career.key || !event.key){
        armoryCounter()
        get('bench')?.refresh()
      }
    })
  }
  get('funds').textContent='USD  $'+career.state.balance.toLocaleString('en-US')
}

export function armoryBrief(tr,restaurant=false) {
  const kit=loadout(armoryCatalog,career.state)
  const text=restaurant?tr('Contain the threat within 30 seconds of deployment for full time points.',
    'Controla la situación en los 30 segundos posteriores al despliegue para obtener todos los puntos de tiempo.'):
    tr('Contain the threat within 30 seconds of entry for full time points.',
    'Controla la situación en 30 segundos desde la entrada para obtener todos los puntos de tiempo.')
  return `<div class="mrow"><span>${kit.gun.name} · ${kit.mag} / ${kit.reserve}</span>
    <strong>${tr('Mission pay','Pago')} · $${scoreMissionPay('D')} – $${scoreMissionPay('S')}</strong></div><p>${text}</p>`
}

export function armoryMenu(detail,tr,back) {
  const {guns,attachments,medkit}=armoryCatalog
  const title=item=>tr(item.name,item.es||item.name)
  const money=price=>'$'+price.toLocaleString('en-US')
  const items=[...guns,...attachments]
  const find=id=>items.find(item=>item.id===id)
  let selected=career.state.equipped, viewed=selected, showingSave=false, justRemoved=false
  const owns=(state,item)=>(item.slot?state.attachments[viewed]:state.guns)?.includes(item.id)
  const root=document.createElement('div')
  root.id='bench'
  root.setAttribute('role','region')
  root.setAttribute('aria-label',tr('Armory','Armería'))
  detail.replaceChildren(root)
  const get=id=>root.querySelector('#'+id)
  const control=()=>root.querySelector('[data-pick="'+selected+'"]')
  const focus=element=>{
    element.focus({preventScroll:true})
    element.scrollIntoView({block:'nearest'})
  }
  const status=text=>get('benchStatus').textContent=text
  const slotName={
    magazine:tr('Magazine','Cargador'),sight:tr('Sight','Mira'),laser:tr('Laser','Láser'),
    flashlight:tr('Flashlight','Linterna'),barrel:tr('Barrel','Cañón')
  }
  const glyph={
    medkit:'<rect x="2" y="6" width="20" height="15" rx="3"/><path d="M8 6V3h8v3m-4 4v7m-3.5-3.5h7"/>',
    flashlight:'<path d="M3 9h7l4-3v12l-4-3H3zM18 8l3-2m-3 6h4m-4 4 3 2"/>',
    laser:'<path d="M2 9h10v6H2zM12 12h6"/><circle cx="20" cy="12" r="1.5"/>',
    sight:'<circle cx="12" cy="12" r="7"/><path d="M12 2v4m10 6h-4m-6 10v-4M2 12h4"/><circle cx="12" cy="12" r="1"/>',
    barrel:'<path d="m4 9 12-4 4 2v9l-12 4-4-2zm4 11v-9m-4-2 4 2 12-4m-9 6v3m3-4v3m3-4v3"/>',
    magazine:'<path d="m11 3 7 1-4 15 1 2H5l1-3zm-5 15 8 1m-1-12h.5m-1.5 4h.5m-1.5 4h.5"/>'
  }

  function inventory(state) {
    const row=item=>{
      const part=!!item.slot
      const owned=owns(state,item)
      const active=part?state.builds[viewed]?.includes(item.id):item.id===state.equipped
      const label=active?(part?tr('Fitted','Montado'):tr('Equipped','Equipada')):
        owned?tr('Owned','En propiedad'):money(item.price)
      const image=part?`<svg viewBox="0 0 24 24" aria-hidden="true">${glyph[item.slot]}</svg>`:
        `<img alt="" src="${armoryArt[item.id]}">`
      return `<button data-pick="${item.id}" aria-pressed="${item.id===selected}">
         <i>${image}</i>${title(item)}<span class="${active?'fitted':''}">${label}</span></button>`
    }
    return `<div class="rack" style="--guns:${guns.length}">
      <h3>${tr('Supplies','Suministros')}</h3>
      <button data-pick="medkit" aria-pressed="${selected==='medkit'}">
        <i><svg viewBox="0 0 24 24" aria-hidden="true">${glyph.medkit}</svg></i>
        ${tr('Medkit','Botiquín')} ×${state.medkits}<span>${money(medkit.price)}</span></button>
      <h3>${tr('Weapons','Armas')}</h3>${guns.map(row).join('')}
      <h3>${tr('Attachments','Accesorios')}<span id="partsFor"></span></h3>
      ${attachments.map(row).join('')}
      <p id="fixedGear">${tr('No compatible attachments.','Sin accesorios compatibles.')}</p>
      </div><div id="inspect"></div>`
  }

  // Browse a gun and all of its fitted or available preview layers before
  // buying. Only an equipped gun can be modified or charged for an item.
  function showParts(state){
    const weapon=find(viewed), allowed=weapon.compatible
    get('partsFor').textContent=weapon.name
    for(const item of attachments){
      const button=root.querySelector('[data-pick="'+item.id+'"]')
      button.hidden=!!allowed&&!allowed.includes(item.id)
      const fitted=state.builds[viewed]?.includes(item.id)
      const label=button.querySelector('span')
      label.classList.toggle('fitted',!!fitted)
      label.textContent=fitted?tr('Fitted','Montado'):owns(state,item)?
        tr('Owned','En propiedad'):money(item.price)
    }
    const count=allowed?.length??attachments.length
    root.querySelector('.rack').style.setProperty('--parts',Math.max(1,count))
    get('fixedGear').hidden=count>0
  }

  const stat=(label,value)=>`<div>${label}<b>${value}</b></div>`
  function inspectMedkit(state) {
    const shortage=medkit.price-state.balance
    const price=money(medkit.price)
    get('inspect').innerHTML=`
      <div class="displayCase">
        <div class="caseLabel">${tr('First aid','Primeros auxilios')}<span>${tr('Single use','Un solo uso')}</span></div>
        <svg class="kitArt" viewBox="0 0 240 180" aria-hidden="true">
          <defs><linearGradient id="fabric" x2="0" y2="1">
            <stop stop-color="#ad4941"/><stop offset="1" stop-color="#652220"/>
          </linearGradient></defs>
          <path d="M81 34V20Q81 12 89 12H151Q159 12 159 20V34" stroke="#1a2228" stroke-width="13"/>
          <rect x="12" y="31" width="216" height="139" rx="24" fill="url(#fabric)" stroke="#491b1a" stroke-width="4"/>
          <path d="M14 75V56Q14 40 33 40H207Q226 40 226 56V75" stroke="#271d22" stroke-width="6"/>
          <path d="M15 75V56Q15 40 33 40H207Q225 40 225 56V75" stroke="#927476" stroke-dasharray="1 3"/>
          <path d="M178 40h14l6 17h-7l-5-12h-8z" fill="#bcb4a8" stroke="#393a3a"/>
          <path d="M48 31v138m144 0V31" stroke="#312e31" stroke-width="22" stroke-linecap="butt"/>
          <path d="M41 36v128m14 0V36m130 0v128m14 0V36" stroke="#70605c" stroke-width="1" stroke-dasharray="3 3"/>
          <rect x="76" y="63" width="88" height="82" rx="5" stroke="#e29c85" stroke-dasharray="3 3"/>
          <path d="M109 74h22v19h19v22h-19v19h-22v-19H90V93h19z" fill="#f2e9db" stroke="none"/>
        </svg>
      </div>
      <div class="itemInfo">
        <div class="itemTitle"><h2>${tr('Medkit','Botiquín')}</h2><span>${price}</span></div>
        <p>${tr('Stops bleeding and restores health. You carry unused kits into your next mission.',
          'Detiene la hemorragia y recupera salud. Conservas los botiquines sin usar para la próxima misión.')}</p>
        <div class="specs kitStats">
          ${stat(tr('Healing','Curación'),'+'+medkit.heal+' HP')}
          ${stat(tr('Hold','Mantener'),medkit.seconds+' s')}
          ${stat(tr('Carried','En tu equipo'),state.medkits)}
        </div>
        <button id="buy" ${shortage>0?'disabled':''}>${shortage>0?tr('Need '+money(shortage)+' more','Faltan '+money(shortage)):
          tr('Buy medkit','Comprar botiquín')+' · '+price}</button>
      </div>`
    get('buy').onclick=()=>render(career.buyMedkit()?tr('Medkit purchased','Botiquín comprado'):
      tr('Check your balance.','Revisa el saldo.'))
  }

  function inspect(state) {
    if(selected==='medkit')return inspectMedkit(state)
    const item=find(selected),part=!!item.slot
    const needsSwitch=part&&viewed!==state.equipped
    const gun=viewed
    const owned=owns(state,item)
    let mods=[...(state.builds[gun]||[])]
    const fitted=part?mods.includes(selected):state.equipped===gun
    const preview=part&&!fitted&&!justRemoved
    if(preview)mods=mods.filter(id=>find(id).slot!==item.slot).concat(selected)
    const kit=loadout(armoryCatalog,state,gun,mods)
    // Draw layers back-to-front regardless of the order of purchases.
    const art=['']
    for(const slot of ['magazine','barrel','sight','flashlight','laser']){
      const id=mods.find(id=>find(id).slot===slot)
      if(!id)continue
      const rail=mods.includes('shroud')&&!kit.gun.long?'lower-':gun==='custom9'&&mods.includes('bridge')?'bridge-':''
      art.push(slot==='flashlight'?rail+id:id)
    }
    const cost=owned?0:item.price
    const shortage=cost-state.balance
    const label=cost?(part?tr('Buy & fit','Comprar y montar'):tr('Buy & equip','Comprar y equipar')):
      part?(fitted?tr('Remove','Desmontar'):tr('Fit','Montar')):fitted?tr('Equipped','Equipada'):tr('Equip','Equipar')
    const sight=mods.find(id=>find(id).slot==='sight')
    const info=part?kit.gun.name+' / '+slotName[item.slot]:
      tr(...item.type)+' / '+(sight?title(find(sight)):tr('Iron sights','Miras abiertas'))
    get('inspect').innerHTML=`
      <div class="displayCase">
        <div class="caseLabel">${info}<span>${preview?tr('Preview','Vista previa'):mods.length?tr('Custom','Modificada'):tr('Stock','De serie')}</span></div>
        <div class="gunArt ${!kit.gun.long&&!kit.suppressed?'closeup':''}">${art.map(layer=>`<img alt="" draggable="false" src="${armoryArt[gun+layer]}">`).join('')}</div>
      </div>
      <div class="itemInfo">
        <div class="itemTitle"><h2>${title(item)}</h2>
          <span>${owned?(item===guns[0]?tr('Issued','Reglamentaria'):tr('Owned','En propiedad')):money(cost)+(part?tr(' / gun',' / arma'):'')}</span></div>
        <p>${tr(...item.note)}</p>
        <div class="specs">
          ${stat(tr('Caliber','Calibre'),kit.gun.caliber)}
          ${stat(tr('Mag / reserve','Carga / reserva'),kit.mag+' / '+kit.reserve)}
          ${stat(tr('Damage','Daño'),kit.gun.damage+(gun==='benelli'?' × 8':''))}
          ${stat(tr('Max rate','Cadencia'),Math.round(60/kit.delay)+' rpm')}
          ${stat(kit.gun.shellTime?tr('Per shell','Por cartucho'):tr('Reload','Recarga'),kit.reload.toFixed(2)+' s')}
          ${stat(tr('Aim to 95%','Mira al 95%'),Math.round(-Math.log(.05)/kit.aimRate*1000)+' ms')}
          ${stat(tr('Recoil','Retroceso'),(kit.recoil*180/Math.PI).toFixed(2)+'°')}
        </div>
        <div class="gearActions"><button id="buy" ${needsSwitch||shortage>0||(!part&&fitted)?'disabled':''}>
          ${needsSwitch?tr('Equip this gun first','Equipa esta arma primero'):shortage>0?tr('Need '+money(shortage)+' more','Faltan '+money(shortage)):label+(cost?' · '+money(cost):'')}
        </button><button id="tryGear">${tr('Try at range','Probar arma')}</button></div>
      </div>`
    // A range trial never writes to the career. A subsequent deployment
    // always snapshots the player's actual equipped weapon again.
    get('tryGear').onclick=()=>Qh('range',undefined,undefined,undefined,kit)
    get('buy').onclick=()=>{
      const updated=career.state
      if(updated.equipped!==state.equipped || updated.balance!==state.balance ||
         owns(updated,item)!==owned || (part && updated.builds[gun]?.includes(selected)!==fitted)){
        render(tr('Loadout updated in another tab.','Equipo actualizado en otra pestaña.'))
        return
      }
      const ok=owned?(part?career.toggle(selected):career.equip(gun)):
        (part?career.buyAttachment(selected):career.buyGun(gun))
      justRemoved=ok&&part&&fitted
      const action=part?(fitted?tr('Removed','Desmontado'):tr('Fitted','Montado')):tr('Equipped','Equipada')
      render(ok?action+' · '+title(item):tr('Check your balance and selection.','Revisa el saldo y la selección.'))
    }
  }

  function records(state) {
    return `<div class="service">
       <h2>${tr('Career','Historial')}</h2>
       <h3>${tr('Mission record','Registro de misiones')}</h3>
       <div class="recordStats">${tr('Missions complete','Misiones cumplidas')} <b>${state.completed}</b>
       ${tr('Best rank','Mejor rango')} <b>${state.bestGrade||'—'}</b></div>
       <div class="payScale">${['S','A','B','C','D','F'].map(grade=>
         `<div>${grade}<b>${money(scoreMissionPay(grade))}</b></div>`).join('')}</div>
       <p>${tr('Earn up to 20 time points. The clock starts at mall entry or restaurant deployment. After 30 seconds, lose a point every three seconds until containment. Pauses and handoff do not count.',
        'Gana hasta 20 puntos de tiempo. El reloj empieza al entrar al centro comercial o al desplegarte en el restaurante. Tras 30 segundos, pierdes un punto cada tres segundos hasta controlar la situación. Las pausas y la entrega no cuentan.')}</p>
       <h3>${tr('Save data','Datos guardados')}</h3>
       <p>${tr('Your balance, gear and mission record save in this browser. Export a copy before moving the HTML file, changing devices or clearing site data.',
        'Este navegador guarda el saldo, el equipo y el historial. Exporta una copia antes de mover el HTML, cambiar de dispositivo o borrar datos.')}</p>
       <div class="fileButtons"><button id="saveCopy">${tr('Export save','Exportar')}</button>
       <button id="loadCopy">${tr('Import save','Importar')}</button></div></div>`
  }
  function exportSave() {
    const url=URL.createObjectURL(new Blob([career.backup()],{type:'application/json'}))
    const link=document.createElement('a')
    link.download='Lockdown-save.json'
    link.href=url
    link.click()
    setTimeout(()=>URL.revokeObjectURL(url),30000)
  }
  function importSave() {
    const file=document.createElement('input')
    file.type='file'
    file.accept='.json,application/json'
    file.onchange=async()=>{
      if(!file.files.length)return
      const chosen=file.files[0]
      let text
      try{if(chosen.size<=65536)text=await chosen.text()}catch{}
      if(!root.isConnected||!showingSave)return
      if(text && !confirm(tr('Replace this browser’s career with the selected save?',
        '¿Reemplazar el historial del navegador con la copia seleccionada?')))return
      if(text&&career.restore(text)){
        viewed=selected=career.state.equipped
        render(tr('Save restored','Partida restaurada'))
      }else status(tr('Invalid save. Your career is unchanged.','Archivo no válido. El historial no cambió.'))
    }
    file.click()
  }

  function select(id) {
    if(selected===id)return
    justRemoved=false
    control().setAttribute('aria-pressed','false')
    selected=id
    control().setAttribute('aria-pressed','true')
    const state=career.state
    if(id!=='medkit'&&!find(id).slot){viewed=id;showParts(state)}
    inspect(state)
    status('')
  }
  function close() {
    if(showingSave){showingSave=false;render()}
    else back()
  }

  function render(message='') {
    const state=career.state
    armoryCounter()
    root.innerHTML=`<header><i class="stripes"></i><h1>${tr('Armory','Armería')}</h1>
      <div class="wallet">USD <b>${money(state.balance)}</b></div>
      <button id="returnArmory">← ${tr('Back','Volver')}</button></header>
      <div class="benchMain">${showingSave?records(state):inventory(state)}</div>
      <footer><button id="careerFile">${showingSave?tr('Loadout','Equipo'):tr('Career & saves','Historial y datos')}</button>
      <span id="benchStatus" role="status"></span><span class="storage" data-saved="${career.saved}">
      ${career.saved?tr('Autosave on','Guardado automático'):tr('Temporary · export before closing','Temporal · exporta antes de cerrar')}</span></footer>`
    get('returnArmory').onclick=close
    get('careerFile').onclick=()=>{showingSave=!showingSave;render()}
    if(showingSave){
      get('saveCopy').onclick=exportSave
      get('loadCopy').onclick=importSave
      get('saveCopy').focus({preventScroll:true})
    }else{
      for(const button of root.querySelectorAll('[data-pick]')){
        button.onfocus=button.onclick=()=>select(button.dataset.pick)
      }
      showParts(state)
      inspect(state)
      focus(control())
    }
    status(message)
  }
  root.refresh=()=>render()
  root.navigate=dir=>{
    if(dir==='back'){close();return}
    const active=document.activeElement,action=get('buy'),trial=get('tryGear'),row=active.dataset.pick
    if(row&&(dir==='select'||dir==='right')){
      if(!action.disabled)focus(action)
      else if(trial)focus(trial)
      return
    }
    if(dir==='select'){
      if(root.contains(active))active.click()
      return
    }
    if(!showingSave){
      if(active===action&&dir==='right'&&trial){focus(trial);return}
      if(active===trial){focus(dir==='left'&&!action.disabled?action:control());return}
      if(active===action||row&&dir==='left'){focus(control());return}
    }
    const all=[...root.querySelectorAll('button:not(:disabled,[hidden],#buy,#tryGear)')]
    const step=dir==='down'||dir==='right'?1:-1
    focus(all[(all.indexOf(active)+step+all.length)%all.length])
  }
  render()
}
