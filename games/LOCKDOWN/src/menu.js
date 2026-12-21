import {ink,barcode,marker} from './lettering.js'

// The title and pause screens share a single menu and the same settings.
export function createMenu(root,options,apply,active,coarse,actions){
 const find=id=>root.querySelector('#'+id)
 const home=find('actions'),pause=find('pauseList'),settings=find('categories'),detail=find('details'),tag=find('ticket')
 const pages=['video','sound','language','gameplay','back']
 const en={home:'Lockdown',deploy:'Deploy',brief:'Briefing',controls:'Controls',settings:'Settings',sound:'Sound',full:'Fullscreen',exit:'Exit fullscreen',pause:'Paused',resume:'Resume',tacmap:'Tactical map',retry:'Restart mission',quit:'Main menu',credits:'Credits',video:'Video',language:'Language',gameplay:'Gameplay',back:'Back'}
 const es={home:'Lockdown',deploy:'Iniciar',brief:'Informe',controls:'Controles',settings:'Ajustes',sound:'Sonido',full:'Pantalla completa',exit:'Salir de pantalla completa',pause:'Pausa',resume:'Continuar',tacmap:'Mapa',retry:'Reiniciar misión',quit:'Menú principal',credits:'Créditos',video:'Vídeo',language:'Idioma',gameplay:'Juego',back:'Volver'}
 let spanish=false
 try{spanish=localStorage.lockdownMenuLanguage==='es'}catch{}
 let l=spanish?es:en
 const tr=(a,b)=>spanish?b:a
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
   label(b,l[b.dataset.item])
  }
  sync()
 }
 function openList(next,selected,focus=false){
  detail.hidden=true;detail.replaceChildren()
  list=parent=next;home.hidden=next!==home;pause.hidden=next!==pause;settings.hidden=next!==settings
  current=next===home?'home':next===pause?'pause':'settings'
  tag.innerHTML=barcode(l[current])
  select(next.querySelector('[data-item="'+selected+'"]')||next.firstElementChild,focus)
 }
 function goBack(byKey){
  if(!detail.hidden)openList(parent,current,byKey)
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
   case 'brief':return info([['Westbridge Mall',tr('17:42 local','17:42 hora local')]])+
    para(tr('Active shooter reported inside the mall. Stop the threat and protect civilians.','Se ha reportado un tirador en el centro comercial. Detén la amenaza y protege a los civiles.'))+
    para(usingPad?tr('Press A at the south doors. Tap A to direct civilians to an exit. Hold A within 15 m of the suspect to order surrender.','Pulsa A en la entrada sur o para guiar a los civiles. Mantén A a menos de 15 m del sospechoso para exigir su rendición.'):tr('Approach the south doors and press F. Find the shooter on either floor. Hold F within 15 m to demand surrender, or tap F to direct nearby civilians to an exit.','Ve a la entrada sur y pulsa F. Busca al tirador en ambas plantas. Mantén F a menos de 15 m para exigir su rendición o pulsa F para dirigir a los civiles a una salida.'))
   case 'controls':if(usingPad)return info([
    [tr('Move / sprint','Moverse / correr'),tr('Left stick / Click LS','Stick izq. / Pulsar LS')],
    [tr('Look','Mirar'),tr('Right stick','Stick derecho')],
    [tr('Aim / fire','Apuntar / disparar'),'LT / RT'],
    [tr('Lean left / right','Inclinarse'),'LB / RB'],
    [tr('Crouch','Agacharse'),'B'],[tr('Reload','Recargar'),'X'],
    [tr('Open / direct / refill','Abrir / guiar / reponer'),'A'],
    [tr('Order surrender','Exigir rendición'),tr('Hold A','Mantén A')],
    [tr('Tactical map','Mapa táctico'),'Y / View'],[tr('Pause','Pausa'),'Menu / Start']
   ])+para(tr('Use the D-pad or left stick to navigate. Press A to select and B to go back. Move left or right to adjust settings.','Usa la cruceta o el stick izquierdo para navegar. Pulsa A para seleccionar y B para volver. Ajusta las opciones con izquierda y derecha.'))
   return info([
    [tr('Move / sprint','Moverse / correr'),'W A S D  /  Shift'],
    [tr('Look / fire','Mirar / disparar'),tr('Mouse / Left click','Ratón / Clic izquierdo')],
    [tr('Aim down sight','Apuntar'),tr('Right click','Clic derecho')],
    [tr('Lean left / right','Inclinarse'),'Q / E'],[tr('Crouch','Agacharse'),tr('C or Ctrl','C o Ctrl')],
    [tr('Reload','Recargar'),'R'],[tr('Open entrance / direct civilians','Abrir / guiar a civiles'),'F'],
    [tr('Order surrender','Exigir rendición'),tr('Hold F','Mantén F')],
    [tr('Tactical map','Mapa táctico'),'M'],[tr('Pause','Pausa'),'Esc / P']
   ])+para(coarse?tr('Use the left stick to move, swipe to look, and hold CALL to order surrender.','Usa el mando izquierdo para moverte, desliza para mirar y mantén CALL para exigir la rendición.'):tr('If mouse lock is unavailable, drag to look and click to fire. Arrow keys also turn the camera.','Si no puedes bloquear el ratón, arrastra para mirar y haz clic para disparar. También puedes girar con las flechas.'))
   case 'video':return choice('engine',tr('Renderer','Motor gráfico'),[['Fast',tr('Fast','Rápido')],['Original','Original']])+
    choice('quality',tr('Max render scale','Escala máxima'),[['Native',tr('Native','Nativa')],['85%','85%'],['70%','70%']])+
    range('fov',tr('Field of view','Campo de visión'),60,95)+check('reflections',tr('Floor reflections','Reflejos del suelo'))+check('stats',tr('Show FPS','Mostrar FPS'))+
    para(tr('Fast adjusts resolution as you play. Original uses WebGL at your chosen scale. Switch renderers on your next deployment or restart.','El modo rápido ajusta la resolución al jugar. El original usa WebGL con la escala elegida. El cambio de motor se aplica al iniciar o reiniciar la misión.'))
   case 'sound':return check('sound',l.sound)
   case 'language':return row(tr('Menu language','Idioma del menú'),'<select id="menuLanguage"><option value="en">English</option><option value="es" '+(spanish?'selected':'')+'>Español</option></select>','menuLanguage')+para(tr('Mission text and radio messages stay in English.','El texto de la misión y los mensajes de radio se mantienen en inglés.'))
   case 'gameplay':return choice('difficulty',tr('Difficulty','Dificultad'),[['Tactical',tr('Tactical','Táctica')],['Assisted',tr('Assisted','Asistida')]])+
    range('sensitivity',tr('Look sensitivity','Sensibilidad'),25,180)+check('invert',tr('Invert vertical look','Invertir eje vertical'))
   case 'credits':return info([
    [tr('Weapon pack','Armas'),'<a href="https://radint.itch.io/" target="_blank" rel="noopener">Radint ↗</a>'],
    [tr('Vehicles','Vehículos'),'GGBot'],[tr('Motion','Animación'),'Microsoft Rocketbox'],
    [tr('Character models','Personajes'),'Characters PSX 1.2'],
    [tr('Game libraries','Bibliotecas'),'Three.js / fflate']
   ])
  }
 }
 function showDetails(id,byKey){
  current=id;home.hidden=pause.hidden=settings.hidden=true
  tag.innerHTML=barcode(l[id])
  detail.innerHTML='<div class="sheet" role="region" aria-label="'+l[id]+'"><h2 aria-label="'+l[id]+'">'+ink(l[id])+'</h2><div class="fields'+(id==='controls'?' mapping':'')+'">'+fields(id)+'</div><button id="done" aria-label="'+l.back+'">'+ink(l.back)+'</button></div>'
  detail.hidden=false
  find('done').onclick=e=>goBack(!e.detail)
  if(byKey||usingPad)detail.querySelector('input,select,a,button').focus({preventScroll:true})
 }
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
   if(actions[item])actions[item]()
   else if(item==='settings')openList(settings,'video',!e.detail&&!usingPad)
   else if(item==='back')goBack(!e.detail)
   else if(item!=='deploy'&&item!=='full')showDetails(item,!e.detail)
  })
 }
 window.addEventListener('keydown',e=>{
  if(!active()||e.altKey||e.metaKey||e.ctrlKey)return
  if(e.code==='Escape'||e.code==='KeyP'){
   if(!e.repeat)goBack(true)
  }else if(!detail.hidden){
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
 function show(paused=false){
  base=paused?pause:home
  root.hidden=false
  find('status').textContent=''
  openList(base,paused?'resume':'deploy')
 }
 function hide(){
  root.hidden=true
  detail.replaceChildren();detail.hidden=true
 }
 function setPad(value){
  usingPad=value
  root.classList.toggle('with-pad',value)
  for(const b of root.querySelectorAll('[data-item]')){
   if(value&&!b.querySelector('.confirm'))b.insertAdjacentHTML('beforeend',marker)
   if(!value)b.querySelector('.confirm')?.remove()
  }
  if(!detail.hidden&&(current==='controls'||current==='brief'))showDetails(current,value)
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
 return {sync,show,hide,setPad,navigate}
}
