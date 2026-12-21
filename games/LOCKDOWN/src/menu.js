import {demoSheet} from './sandbox.js'
import {controlsSheet} from './bindings.js'
import {ink,barcode,marker} from './lettering.js'

// The title and pause screens share a single menu and the same settings.
export function createMenu(root,options,apply,active,coarse,actions,binds){
 const find=id=>root.querySelector('#'+id)
 const home=find('actions'),pause=find('pauseList'),settings=find('categories'),detail=find('details'),tag=find('ticket')
 const pages=['video','sound','language','gameplay','back']
 const en={home:'Lockdown',deploy:'Deploy',brief:'Briefing',start:'Start mission',sandbox:'Sandbox mode',controls:'Controls',settings:'Settings',sound:'Sound',full:'Fullscreen',exit:'Exit fullscreen',pause:'Paused',resume:'Resume',tacmap:'Tactical map',retry:'Restart mission',quit:'Main menu',credits:'Credits',video:'Video',language:'Language',gameplay:'Gameplay',back:'Back'}
 const es={home:'Lockdown',deploy:'Iniciar',brief:'Informe',start:'Iniciar misión',sandbox:'Modo libre',controls:'Controles',settings:'Ajustes',sound:'Sonido',full:'Pantalla completa',exit:'Salir de pantalla completa',pause:'Pausa',resume:'Continuar',tacmap:'Mapa',retry:'Reiniciar misión',quit:'Menú principal',credits:'Créditos',video:'Vídeo',language:'Idioma',gameplay:'Juego',back:'Volver'}
 let spanish=false
 try{spanish=localStorage.lockdownMenuLanguage==='es'}catch{}
 let l=spanish?es:en
 const tr=(a,b)=>spanish?b:a
 let editing=null,device='keys',activeDemo=null
 let current='home',parent=home,list=home,base=home,usingPad=false
 const stack=()=>Array.from(list.querySelectorAll('button'))
 function select(button,focus=false){
  for(const b of stack())b.classList.toggle('current',b===button)
  if(focus)button.focus({preventScroll:true})
 }
 function label(b,name){
  if(b.getAttribute('aria-label')===name)return
  b.setAttribute('aria-label',name)
  b.innerHTML=ink(name)+(usingPad?marker:'')
 }
 function sync(){
  const full=find('full')
  label(full,document.fullscreenElement?l.exit:l.full)
  full.setAttribute('aria-pressed',String(!!document.fullscreenElement))
 }
 document.addEventListener('fullscreenchange',sync)
 settings.innerHTML=pages.map(id=>'<button data-item="'+id+'"></button>').join('')
 function translate(){
  l=spanish?es:en;root.lang=spanish?'es':'en'
  home.setAttribute('aria-label',tr('Main menu','Menú principal'))
  settings.setAttribute('aria-label',l.settings)
  pause.setAttribute('aria-label',l.pause)
  for(const b of root.querySelectorAll('[data-item]')){
   b.className='strip'
   label(b,activeDemo&&b.dataset.item==='retry'?l.sandbox:l[b.dataset.item])
  }
  sync()
 }
 function openList(next,selected,focus=false){
  editing=null;detail.hidden=true;detail.replaceChildren()
  list=parent=next;home.hidden=next!==home;pause.hidden=next!==pause;settings.hidden=next!==settings
  current=next===home?'home':next===pause?'pause':'settings'
  tag.innerHTML=barcode(l[current])
  select(next.querySelector('[data-item="'+selected+'"]')||next.firstElementChild,focus)
 }
 function goBack(byKey){
  if(!detail.hidden){
   const from=parent===pause&&(current==='brief'||current==='sandbox')?'retry':current==='brief'?'deploy':current
   openList(parent,from,byKey)
  }
  else if(!settings.hidden)openList(base,'settings',byKey)
  else if(base===pause)actions.resume()
 }
 function row(title,field,id){
  return '<label class="mrow" for="'+id+'"><span>'+title+'</span>'+field+'</label>'
 }
 function check(id,title){
  return row(title,'<input type="checkbox" id="'+id+'" '+(options[id]?'checked':'')+'>',id)
 }
 function range(id,title,min,max){
  return row(title,'<span class="adjust"><input type="range" id="'+id+'" min="'+min+'" max="'+max+'" value="'+options[id]+'"><output for="'+id+'">'+options[id]+'</output></span>',id)
 }
 function choice(id,title,values){
  const lines=values.map(([value,caption])=>'<option value="'+value+'" '+(options[id]===value?'selected':'')+'>'+caption+'</option>')
  return row(title,'<select id="'+id+'">'+lines.join('')+'</select>',id)
 }
 function info(items){
  return items.map(([a,b])=>'<div class="mrow"><span>'+a+'</span><strong>'+b+'</strong></div>').join('')
 }
 const para=text=>'<p>'+text+'</p>'
 function fields(id){
  switch(id){
   case 'brief':{
    const key=binds.name('use',usingPad)
    return info([['Westbridge Mall',tr('17:42 local','17:42 hora local')]])+
     para(tr('Active shooter reported inside the mall. Stop the threat and protect civilians.','Se ha reportado un tirador en el centro comercial. Detén la amenaza y protege a los civiles.'))+
     para(tr('Press '+key+' at the south doors. Tap '+key+' to direct civilians to an exit. Hold '+key+' within 15 m of the suspect to order surrender.','Pulsa '+key+' en la entrada sur o para guiar a los civiles. Mantén '+key+' a menos de 15 m del sospechoso para exigir su rendición.'))
   }
   case 'sandbox':return demoSheet(tr,activeDemo)
   case 'controls':return controlsSheet(binds,device,tr)
   case 'video':return choice('engine',tr('Renderer','Motor gráfico'),[['Fast',tr('Fast','Rápido')],['Original','Original']])+
    choice('quality',tr('Max render scale','Escala máxima'),[['Native',tr('Native','Nativa')],['85%','85%'],['70%','70%']])+
    range('fov',tr('Field of view','Campo de visión'),60,95)+check('reflections',tr('Floor reflections','Reflejos del suelo'))+check('stats',tr('Show FPS','Mostrar FPS'))+
    para(tr('Fast adjusts resolution as you play. Original uses WebGL at your chosen scale. Switch renderers on your next deployment or restart.','El modo rápido ajusta la resolución al jugar. El original usa WebGL con la escala elegida. El cambio de motor se aplica al iniciar o reiniciar la misión.'))
   case 'sound':return check('sound',l.sound)
   case 'language':return row(tr('Menu language','Idioma del menú'),'<select id="menuLanguage"><option value="en">English</option><option value="es" '+(spanish?'selected':'')+'>Español</option></select>','menuLanguage')+para(tr('Mission text and radio messages stay in English.','El texto de la misión y los mensajes de radio se mantienen en inglés.'))
   case 'gameplay':return choice('difficulty',tr('Difficulty','Dificultad'),[['Tactical',tr('Tactical','Táctica')],['Assisted',tr('Assisted','Asistida')]])+
    range('sensitivity',tr('Mouse sensitivity','Sensibilidad del ratón'),25,180)+range('padSensitivity',tr('Xbox sensitivity','Sensibilidad de Xbox'),25,180)+check('invert',tr('Invert vertical look','Invertir eje vertical'))
   case 'credits':return info([
    [tr('Weapon pack','Armas'),'<a href="https://radint.itch.io/" target="_blank" rel="noopener">Radint ↗</a>'],
    [tr('Vehicles','Vehículos'),'GGBot'],[tr('Motion','Animación'),'Microsoft Rocketbox'],
    [tr('Character models','Personajes'),'Characters PSX 1.2'],
    [tr('Game libraries','Bibliotecas'),'Three.js / fflate']
   ])
  }
 }
 function showDetails(id,byKey){
  editing=null
  if(id==='controls')device=usingPad?'pad':'keys'
  current=id;home.hidden=pause.hidden=settings.hidden=true
  tag.innerHTML=barcode(l[id])
  const main=id==='brief'?'<button id="startMission" aria-label="'+l.start+'">'+ink(l.start)+'</button>':''
  const back='<button id="done" aria-label="'+l.back+'">'+ink(l.back)+'</button>'
  const footer=main?'<div class="missionActions">'+main+back+'</div>':back
  detail.innerHTML='<div class="sheet" role="region" aria-label="'+l[id]+'"><h2 aria-label="'+l[id]+'">'+ink(l[id])+'</h2><div class="fields'+(id==='controls'?' mapping':'')+'">'+fields(id)+'</div>'+footer+'</div>'
  detail.hidden=false
  find('done').onclick=e=>goBack(!e.detail)
  if(main)find('startMission').onclick=()=>actions.start()
  if(id==='sandbox'){
   for(const btn of detail.querySelectorAll('[data-demo]')){
    btn.onclick=()=>actions.start(btn.dataset.demo,find('demoGun').value)
   }
  }
  if(byKey||usingPad||main||id==='sandbox'){
   const currentDemo=activeDemo&&detail.querySelector('[data-demo="'+activeDemo.id+'"]')
   const first=currentDemo||detail.querySelector('[data-bind], [data-demo]')||detail.querySelector('input,select,a,button')
   first.focus({preventScroll:true})
   if(currentDemo)first.scrollIntoView({block:'nearest'})
  }
 }
 function redrawBinds(focus){
  const box=detail.querySelector('.mapping')
  if(!box)return
  const scroll=box.scrollTop
  box.innerHTML=controlsSheet(binds,device,tr)
  box.scrollTop=scroll
  const target=box.querySelector(focus?'[data-bind="'+focus+'"]':'[data-device="'+device+'"]')
  target.focus({preventScroll:true});target.scrollIntoView({block:'nearest'})
 }
 function capture(code){
  if(!editing)return
  const action=editing
  if(code!==null&&!binds.assign(device,action,code))return
  editing=null
  redrawBinds(action)
 }
 detail.addEventListener('click',event=>{
  const b=event.target.closest('button')
  if(!b||current!=='controls')return
  if(b.dataset.device){
   editing=null;device=b.dataset.device;redrawBinds()
  }else if(b.classList.contains('resetBindings')){
   editing=null;binds.reset(device);redrawBinds()
  }else if(b.dataset.bind){
   if(editing){capture(null);return}
   editing=b.dataset.bind;b.classList.add('listening')
   b.querySelector('strong').textContent=device==='pad'?tr('Press a button…','Pulsa un botón…'):tr('Press a key…','Pulsa una tecla…')
   detail.querySelector('.bindHelp').textContent=device==='pad'?tr('Press a controller button. A cancels.','Pulsa un botón. A cancela.'):tr('Press a key or mouse button. Backspace cancels.','Pulsa una tecla o un botón del ratón. Retroceso cancela.')
  }
 })
 function bindPad(bits){
  if(!editing)return false
  if(device==='keys'&&(bits&3))capture(null)
  else if(device==='pad'&&bits){
   const pressed=31-Math.clz32(bits&-bits)
   capture(pressed===0?null:pressed)
  }
  return true
 }
 window.addEventListener('keydown',e=>{
  if(!editing||!active())return
  if(e.code==='Escape'){capture(null);return}
  e.preventDefault();e.stopImmediatePropagation()
  if(!e.repeat){
   if(e.code==='Backspace')capture(null)
   else if(device==='keys')capture(e.code)
  }
 },true)
 window.addEventListener('pointerdown',e=>{
  if(!editing||device!=='keys'||e.pointerType!=='mouse'||!active())return
  if(e.target.closest('#done,.resetBindings,[data-device]')){editing=null;return}
  e.preventDefault();e.stopImmediatePropagation()
  capture('Mouse'+e.button)
 },true)
 detail.addEventListener('input',e=>{
  const el=e.target,id=el.id
  if(id==='menuLanguage'){
   spanish=el.value==='es'
   try{localStorage.lockdownMenuLanguage=el.value}catch{}
   translate();showDetails('language',true);return
  }
  if(!Object.hasOwn(options,id))return
  options[id]=el.type==='checkbox'?el.checked:el.type==='range'?Number(el.value):el.value
  if(el.type==='range')el.nextElementSibling.textContent=el.value
  apply()
 })
 for(const b of root.querySelectorAll('[data-item]')){
  const item=b.dataset.item
  b.addEventListener('pointermove',e=>{
   if(e.pointerType!=='touch'&&!b.classList.contains('current'))select(b)
  })
  b.addEventListener('focus',()=>select(b))
  b.addEventListener('click',e=>{
   find('status').textContent=''
   if(item==='deploy'||item==='retry')showDetails(activeDemo?'sandbox':'brief',!e.detail)
   else if(actions[item])actions[item]()
   else if(item==='settings')openList(settings,'video',!e.detail&&!usingPad)
   else if(item==='back')goBack(!e.detail)
   else if(item!=='full')showDetails(item,!e.detail)
  })
 }
 window.addEventListener('keydown',e=>{
  if(!active())return
  const pauseKey=base===pause&&e.code===binds.keys.pause
  if(!pauseKey&&(e.altKey||e.metaKey||e.ctrlKey))return
  if(pauseKey||e.code==='Backspace'&&(!detail.hidden||list===settings)){
   if(!e.repeat)goBack(true)
  }else if(!detail.hidden&&(current==='brief'||current==='sandbox')&&e.code.startsWith('Arrow')&&document.activeElement.tagName!=='SELECT'){
   navigate(e.code.slice(5).toLowerCase())
  }else if(!detail.hidden){
   if((current==='brief'||current==='sandbox')&&e.repeat&&['Enter','Space'].includes(e.code))e.preventDefault()
   // Keep the game's Enter-to-deploy shortcut off the options sheets.
   if(e.code==='Enter')e.stopImmediatePropagation()
   return
  }else if(e.code==='ArrowDown'||e.code==='ArrowUp'){
   const all=stack(),i=all.findIndex(b=>b.classList.contains('current'))
   select(all[(i+(e.code==='ArrowDown'?1:-1)+all.length)%all.length],true)
  }else if(['Enter','Space'].includes(e.code)){
   if(!e.repeat)list.querySelector('.current')?.click()
  }else return
  e.preventDefault();e.stopImmediatePropagation()
 })
 translate()
 openList(home,'deploy')
 function show(paused=false,demo=null){
  activeDemo=paused?demo:null
  label(pause.querySelector('[data-item="retry"]'),activeDemo?l.sandbox:l.retry)
  base=paused?pause:home
  root.hidden=false
  find('status').textContent=''
  openList(base,paused?'resume':'deploy')
 }
 function hide(){
  editing=null;root.hidden=true
  detail.replaceChildren();detail.hidden=true
 }
 function setPad(value){
  usingPad=value
  root.classList.toggle('with-pad',value)
  for(const b of root.querySelectorAll('[data-item]')){
   if(value&&!b.querySelector('.confirm'))b.insertAdjacentHTML('beforeend',marker)
   if(!value)b.querySelector('.confirm')?.remove()
  }
  if(!detail.hidden&&current==='brief')detail.querySelector('.fields').innerHTML=fields('brief')
  else if(!editing&&!detail.hidden&&current==='controls'&&value&&device!=='pad'){device='pad';redrawBinds()}
  else if(!detail.hidden&&value&&!detail.contains(document.activeElement))detail.querySelector('input,select,a,button').focus()
 }
 function navigate(dir){
  if(!dir)return
  if(dir==='back'){goBack(false);return}
  if(detail.hidden){
   const all=stack(),i=all.findIndex(b=>b.classList.contains('current'))
   if(dir==='select')all[i]?.click()
   else if(dir==='up'||dir==='down')select(all[(i+(dir==='down'?1:-1)+all.length)%all.length])
   return
  }
  const all=Array.from(detail.querySelectorAll('input,select,a,button'))
  const i=Math.max(0,all.indexOf(document.activeElement)),el=all[i]
  // Follow the rows and columns actually displayed, including the
  // single-column layout at narrow widths.
  if(current==='brief'&&dir!=='select'){
   all[1-i].focus({preventScroll:true})
   return
  }
  const adjust=el.tagName==='SELECT'&&(dir==='left'||dir==='right')
  if((current==='controls'||current==='sandbox')&&dir!=='select'&&!adjust){
   const rows=[]
   for(const button of all){
    const y=button.getBoundingClientRect().top
    if(!rows.length||Math.abs(y-rows.at(-1).y)>2)rows.push({y,items:[]})
    rows.at(-1).items.push(button)
   }
   const row=rows.findIndex(r=>r.items.includes(el))
   const line=rows[row].items,col=line.indexOf(el)
   let next
   if(dir==='left'||dir==='right')next=line[col+(dir==='left'?-1:1)]
   else{
    const dest=rows[(row+(dir==='down'?1:-1)+rows.length)%rows.length].items
    next=dest[col]||dest[0]
   }
   if(next){next.focus({preventScroll:true});next.scrollIntoView({block:'nearest'})}
   return
  }
  if(dir==='up'||dir==='down'){
   const step=dir==='down'?1:-1
   const box=detail.querySelector('.fields')
   if(all.length===1)box.scrollBy(0,step*box.clientHeight*.6)
   else{
    const next=all[(i+step+all.length)%all.length]
    next.focus({preventScroll:true});next.scrollIntoView({block:'nearest'})
   }
   return
  }
  const sign=dir==='left'?-1:1
  if(el.tagName==='SELECT'){
   el.selectedIndex=(el.selectedIndex+sign+el.options.length)%el.options.length
  }else if(el.type==='range'){
   el.valueAsNumber+=sign
  }else if(el.type==='checkbox'){
   el.checked=dir==='select'?!el.checked:sign>0
  }else{
   if(dir==='select')el.click()
   return
  }
  el.dispatchEvent(new Event('input',{bubbles:true}))
 }
 return {sync,show,hide,setPad,navigate,bindPad,brief:()=>showDetails('brief',true),demos:()=>showDetails('sandbox',true)}
}
