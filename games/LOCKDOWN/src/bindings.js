// Menu navigation is intentionally fixed, so a gameplay remap can always
// be undone. The two sets can be reset independently.
export const defaults={
 keys:{forward:'KeyW',left:'KeyA',backward:'KeyS',right:'KeyD',sprint:'ShiftLeft',crouch:'KeyC',low:'ControlLeft',
  fire:'Mouse0',aim:'Mouse2',use:'KeyF',reload:'KeyR',leanLeft:'KeyQ',leanRight:'KeyE',map:'KeyM',pause:'Backquote'},
 pad:{fire:7,aim:6,use:2,crouch:1,sprint:10,leanLeft:'L5',leanRight:'R5',map:8,pause:9}
}
const names=['A','B','X','Y','LB','RB','LT','RT','View','Menu','LS','RS','D-pad up','D-pad down','D-pad left','D-pad right','Guide']
const keys={Backquote:'`',Mouse0:'Left click',Mouse1:'Middle click',Mouse2:'Right click',Mouse3:'Mouse 4',Mouse4:'Mouse 5',ShiftLeft:'Shift',ControlLeft:'Ctrl',AltLeft:'Alt'}
export const buttonName=i=>names[i]||'Button '+(i+1)
export function keyName(key){return keys[key]||key.replace(/^Key|^Digit/,'').replace('Arrow','Arrow ')}
export function buttonFor(value){
 // XInput has no dedicated mini-bumper codes. Reserve D-pad left/right
 // for the G7 Pro's two top buttons when assigned in GameSir Nexus.
 return value==='L5'?14:value==='R5'?15:value
}
const labels={
 forward:['Forward','Avanzar'],backward:['Backward','Retroceder'],left:['Move left','Izquierda'],right:['Move right','Derecha'],
 fire:['Fire','Disparar'],aim:['Aim','Apuntar'],sprint:['Sprint','Correr'],use:['Interact','Interactuar'],reload:['Reload','Recargar'],
 crouch:['Toggle crouch','Agacharse'],low:['Hold crouch','Mantener agachado'],leanLeft:['Lean left','Inclinarse a la izquierda'],
 leanRight:['Lean right','Inclinarse a la derecha'],map:['Tactical map','Mapa táctico'],pause:['Pause','Pausa']
}
export class Bindings{
 constructor(){
  this.reset('keys',false);this.reset('pad',false)
  try{
   const saved=JSON.parse(localStorage.lockdownBinds||'{}')
   for(const device of ['keys','pad']){
    for(const [action,code] of Object.entries(saved[device]||{}))this.assign(device,action,code,false)
   }
  }catch{}
 }
 save(){try{localStorage.lockdownBinds=JSON.stringify({keys:this.keys,pad:this.pad})}catch{}}
 reset(device,save=true){
  this[device]={...defaults[device]}
  if(save)this.save()
 }
 action(code){return Object.keys(this.keys).find(k=>this.keys[k]===code)}
 name(action,controller){
  if(!controller)return keyName(this.keys[action])
  const i=this.pad[action]
  return typeof i==='string'?i:buttonName(i)
 }
 assign(device,action,code,save=true){
  const set=this[device]
  if(!set||!Object.hasOwn(set,action))return false
  if(device==='pad'){
   if(!(code==='L5'||code==='R5'||Number.isInteger(code)&&code>0&&code<31&&code!==16))return false
  }else if(typeof code!=='string'||!/^[A-Za-z0-9]{1,23}$/.test(code)||['Escape','Tab','MetaLeft','MetaRight','Unidentified','Backspace'].includes(code))return false
  const clash=Object.keys(set).find(k=>buttonFor(set[k])===buttonFor(code))
  if(clash&&clash!==action)set[clash]=set[action]
  set[action]=code
  if(save)this.save()
  return true
 }
}
export function controlsSheet(binds,device,tr){
 const isPad=device==='pad'
 const row=(a,b)=>'<div class="mrow"><span>'+a+'</span><strong>'+b+'</strong></div>'
 let html='<div class="bindingTabs"><button data-device="keys" aria-pressed="'+!isPad+'">'+tr('Keyboard & mouse','Teclado y ratón')+'</button><button data-device="pad" aria-pressed="'+isPad+'">Xbox</button></div>'
 html+='<p class="bindHelp" role="status">'+tr('Select an action to change its binding. Shared inputs swap places.','Elige una acción para cambiar su control. Los controles duplicados se intercambian.')+'</p>'
 if(isPad)html+=row(tr('Move / look','Moverse / mirar'),tr('Left / right stick','Stick izq. / derecho'))+row(tr('Menus only','Solo menús'),tr('A select · B back','A elegir · B volver'))
 for(const id of Object.keys(defaults[device])){
  let action=tr(...labels[id])
  if(isPad&&id==='use')action=tr('Interact / reload','Interactuar / recargar')
  if(isPad&&id.startsWith('lean'))action+=' · '+tr('toggle','alternar')
  const binding=binds[device][id],extra=isPad&&typeof binding==='string'?' / '+buttonName(buttonFor(binding)):''
  html+='<button class="mrow binding" data-bind="'+id+'"><span>'+action+'</span><strong>'+binds.name(id,isPad)+extra+'</strong></button>'
 }
 if(isPad)html+='<p>'+tr('GameSir G7 Pro · Press L5 or R5 to bind the top buttons. If nothing registers, use GameSir Nexus to map L5 to D-pad left and R5 to D-pad right. Press again to stop leaning.','GameSir G7 Pro · Pulsa L5 o R5 para asignar los botones superiores. Si no se detectan, usa GameSir Nexus para asignarlos a izquierda y derecha de la cruceta. Pulsa de nuevo para dejar de inclinarte.')+'</p>'
 html+='<p>'+tr('Hold ','Mantén ')+binds.name('use',isPad)+tr(' to order surrender. Esc is reserved for fullscreen.',' para exigir rendición. Esc sale de pantalla completa.')+'</p>'
 return html+'<button class="resetBindings">'+tr('Restore defaults','Restaurar controles')+'</button>'
}
