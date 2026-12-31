import {Controller} from './gamepad.js'
import {Bindings} from './bindings.js'
import {createMenu} from './menu.js'
import {fastRenderer} from './fast.js'
import * as T from 'three'
import {loadouts} from './equipment.js'
import {loadPack,swapTextures,clearTextures} from './assets.js'
import {mall} from './mall.js'
import {prepareMotion} from './actors.js'
import {weapon} from './weapon.js'
import {Sound} from './audio.js'
import {Session} from './session.js'
import {Sandbox} from './sandbox.js'
import {H,zone,wrap,clamp} from './space.js'

const $=s=>document.getElementById(s),menu=$('menu'),hud=$('hud'),panel=$('panel'),content=$('content'),view=$('view')
let scene,camera,renderer,world,session,gun,prev=0,state='menu',page='',input={},loading=null,drag=null,touchLook=null,frame=0,locked=false
let epoch=0,recovery=null,lastWidth=0,lastHeight=0,lastRatio=0
let pixelBudget=430000,monitorStart=0,monitorFrames=0,slowSamples=0,fastSamples=0
let settings={engine:'Fast',stats:true,sensitivity:95,padSensitivity:100,fov:72,quality:'Native',reflections:true,invert:false,sound:true,difficulty:'Tactical'}
try{Object.assign(settings,JSON.parse(localStorage.lockdownSettings||'{}'))}catch{}
if(!['Fast','Original'].includes(settings.engine))settings.engine='Fast'
const sound=new Sound(),coarse=matchMedia('(pointer:coarse)').matches
const rows=list=>list.map(([a,b])=>'<div class="row"><label>'+a+'</label><span>'+b+'</span></div>').join('')
const btn=(id,text,main)=>'<button class="'+(main?'primary':'sub')+'" id="'+id+'">'+text+(main?'<svg><use href="#arrows"/></svg>':'')+'</button>'
const title=(a,b)=>'<div class="eyebrow"><i class="stripes"></i>'+a+'</div><h2>'+b+'</h2>'
const timer=t=>String(Math.floor(t/60)).padStart(2,0)+':'+String(Math.floor(t%60)).padStart(2,0)
const binds=new Bindings()
let mapFromPause=false
const front=createMenu(menu,settings,apply,()=>!menu.hidden&&panel.hidden&&(state==='menu'||state==='pause'),coarse,{
 resume,quit,start:deploy,tacmap:()=>showPage('map',true)
},binds)
const pad=new Controller(enabled=>{
 front.setPad(enabled)
 $('touch').hidden=enabled
 if(page==='map'&&session?.lot)mapHint(enabled)
 const surrender=$('surrenderButton')
 if(surrender)surrender.textContent=binds.name('use',enabled)
 if(enabled){input={};drag=null;captureHint(false)}
 panel.classList.toggle('pad-ui',enabled)
 if(enabled&&!panel.hidden)panelAction()
})
pad.bindings=binds
// Switch hints immediately on real input. Resting sticks do not steal focus.
window.addEventListener('keydown',()=>pad.manual(),true)
window.addEventListener('pointerdown',()=>pad.manual(),true)
window.addEventListener('pointermove',e=>{if(Math.abs(e.movementX)+Math.abs(e.movementY)>2)pad.manual()},true)
window.addEventListener('focus',()=>{pad.suspended=false})
window.addEventListener('blur',()=>{pad.suspended=true;pad.clear();input={}})

function apply(){
 try{localStorage.lockdownSettings=JSON.stringify(settings)}catch{}
 $('fps').hidden=!settings.stats||!monitorStart
 sound.set(settings.sound)
 front.sync()
 if(world){world.reflections(settings.reflections);resize()}
}
apply()
$('full').onclick=()=>{
 const warn=()=>{$('status').textContent='Use browser fullscreen'}
 if(document.fullscreenElement)document.exitFullscreen().catch(warn)
 else if(document.documentElement.requestFullscreen)document.documentElement.requestFullscreen().catch(warn)
 else warn()
}
function unlock(){
 clearCapture();input={};drag=null;touchLook=null;locked=false;pad.running=false
 if(document.pointerLockElement)document.exitPointerLock()
}
function mapHint(controller){
  content.querySelector('.hint').textContent='▲ Officer    •    Approach the south doors and '+(!controller&&coarse?'tap OPEN.':'press '+binds.name('use',controller)+'.')
}
function showPage(next,fromPause=false){
 page=next;panel.hidden=false;$('back').hidden=false
 if(state==='play'){state='pause';unlock();sound.ctx?.suspend()}
 if(next==='pause'){
  content.replaceChildren();pad.enterMenu()
  panel.hidden=true;hud.hidden=true;front.show(true,session.sandbox);return
 }
 if(next==='map'){
  mapFromPause=fromPause
  front.hide();hud.hidden=false
  content.innerHTML=title('Westbridge Mall','Tactical map')+'<canvas id="floorplan" width="760" height="570"></canvas><div class="hint">▲ Officer &nbsp; <span style="color:var(--accent)">● Last gunfire</span> &nbsp; <span style="color:#88dacc">▰ Exits</span><br>Dashed paths mark the escalators.</div>'+btn('resume','Resume',true)
  if(session.lot)mapHint(pad.using)
  drawMap()
 }else if(next==='end'){
  let a=session,p=a.p
  pad.enterMenu()
  $('back').hidden=true
  const success=['Suspect surrendered','Threat stopped'].includes(a.result)
  content.innerHTML=title(success?'Mission complete':'Mission failed',a.result)+rows([['Time',timer(a.timer)],['Civilians evacuated',a.evacuated+' / 37'],['Directed to safety',a.called],['Civilian casualties',a.losses],['Shots fired',p.shot],['Officer health',p.hp+'%']])+'<p>'+(success?'The scene has been handed over to the evacuation team.':a.result==='Friendly fire'?'A non-hostile was hit. Confirm a clear line of sight before firing.':'Use cover to break sightlines. Aim at the suspect and hold <span id="surrenderButton">'+binds.name('use',pad.using)+'</span> within 15 m to call for surrender.')+'</p>'+btn('retry','Redeploy',true)+btn('quit','Main menu')
 }else if(next==='loading'){
  $('back').hidden=true;content.innerHTML=title('Westbridge Mall','Deploying')+'<p id="loadText">Preparing the scene…</p>'
 }
 for(let [id,func] of Object.entries({resume,quit,retry:briefing})){
  let button=$(id);if(button)button.onclick=func
 }
 panel.querySelector('article').scrollTop=0
 if(pad.using)panelAction()
}
function drawMap(){
 let c=$('floorplan').getContext('2d'),p=session.p
 c.fillStyle='#1a2227';c.fillRect(0,0,760,570)
 if(session.lot){
  c.save();c.translate(380,315);c.scale(10,10)
  c.fillStyle='#343d41';c.fillRect(-23,-20,46,43)
  c.fillStyle='#9ca7a9'
  for(const b of session.lot.space.blocks)if(b.w<10&&b.d<10)c.fillRect(b.l,b.t,Math.max(b.w,.55),Math.max(b.d,.55))
  c.fillStyle='#80c4ff';c.fillRect(-2.3,-20.6,4.6,.9);c.textAlign='center';c.font='2.1px Mono';c.fillText('SOUTH ENTRANCE',0,-22.6)
  c.translate(p.x,p.z);c.rotate(-p.yaw);c.fillStyle='white'
  c.beginPath();c.moveTo(0,-1.45);c.lineTo(.93,.9);c.lineTo(0,.52);c.lineTo(-.93,.9);c.fill()
  c.restore();return
 }
 for(let i=0;i<2;i++){
  c.save();c.translate(190+380*i,291);c.scale(4.05,4.05)
  c.fillStyle='#a8afb2';c.textAlign='center';c.font='5px Mono';c.fillText(i?'02  GALLERY':'01  GROUND',0,-64)
  c.fillStyle='#3b4549';c.fillRect(-24,-60,48,120)
  if(i){c.fillStyle='#141b20';c.fillRect(-9,-47,18,44);c.fillRect(-9,3,18,44)}
  c.fillStyle='#9ca7a9'
  for(let b of world.space.blocks)if(b.type!=='floor'&&b.a<=i*H+1&&b.b>i*H+.22&&b.type!=='ramp')c.fillRect(b.l,b.t,Math.max(.38,b.w),Math.max(.38,b.d))
  for(let s of [-1,1]){
   c.fillStyle='#88dacc';c.fillRect(-3,s*59-1,6,2)
   for(let j of [-1,1]){c.strokeStyle='#d1c689';c.setLineDash([.91,.6]);c.strokeRect(j*5.84-1.99,s*9-6,4,12)}
  }
  if(session.heard&&i===+(session.heard.y>H/2)){
   let h=session.heard;c.fillStyle='#54adff';c.beginPath();c.arc(h.x,h.z,1.45,0,7);c.fill()
   c.strokeStyle=c.fillStyle;c.beginPath();c.arc(h.x,h.z,5,0,7);c.stroke()
  }
  if(!session.lot&&(p.y>=H/2)===!!i){
   c.translate(p.x,p.z);c.rotate(-p.yaw)
   c.beginPath();c.moveTo(0,-3);c.lineTo(2,2);c.lineTo(0,1);c.lineTo(-2,2);c.fillStyle='white';c.fill()
  }
  c.restore()
 }
}
function back(){
 if(page==='end'||page==='loading')return
 if(state==='pause'&&page==='map'&&mapFromPause){showPage('pause');return}
 if(state==='pause')resume()
 else{page='';panel.hidden=true}
}
function quit(){
 epoch++;session?.release();clearTextures();renderer?.renderLists?.dispose();state='menu';page='';unlock();panel.hidden=true;hud.hidden=true;front.show()
 sound.ctx?.suspend()
}
$('back').onclick=back;$('pauseBtn').onclick=()=>showPage('pause');$('mapBtn').onclick=()=>showPage('map')
function resize(){
 if(!renderer||!innerWidth||!innerHeight)return
 const r=settings.quality==='Native'?1:parseFloat(settings.quality)/100
 const ratio=renderer.cpu?Math.min(r,Math.sqrt(pixelBudget/(innerWidth*innerHeight))):Math.min(devicePixelRatio,2)*r
 if(innerWidth===lastWidth&&innerHeight===lastHeight&&lastRatio===ratio)return
 lastWidth=innerWidth;lastHeight=innerHeight;lastRatio=ratio
 renderer.setDrawingBufferSize(lastWidth,lastHeight,ratio)
 renderer.domElement.style.cssText='display:block;width:100%;height:100%'
 camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
}
window.addEventListener('resize',resize)
const waitFrame=()=>new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,1)))
async function init(){
 await waitFrame()
 await Promise.all([loadPack({staged:true}),document.fonts.ready,document.fonts.load('bold 50px Cond'),document.fonts.load('600 50px Barlow')])
 $('loadText').textContent='Preparing character movement…'
 await waitFrame();prepareMotion();await sound.decode()
}
async function mountEngine(){
 if(renderer){
  session.release();clearTextures()
  renderer.domElement.removeEventListener('webglcontextlost',lostGraphics)
  renderer.domElement.removeEventListener('webglcontextrestored',restoreGraphics)
  renderer.domElement.remove()
  if(!renderer.cpu){discardBindings();renderer.dispose();renderer.forceContextLoss()}
  renderer=world=session=scene=camera=gun=null
 }
 const webGL=()=>new T.WebGLRenderer({antialias:true,powerPreference:'high-performance',alpha:false})
 try{renderer=settings.engine==='Fast'?await fastRenderer():webGL()}
 catch(err){
  console.warn('Selected renderer unavailable',err)
  renderer=settings.engine==='Fast'?webGL():await fastRenderer()
  settings.engine=renderer.cpu?'Fast':'Original'
 }
 lastRatio=0;pixelBudget=430000
 view.append(renderer.domElement);renderer.autoClear=false
 if(!renderer.cpu){
  renderer.domElement.addEventListener('webglcontextlost',lostGraphics)
  renderer.domElement.addEventListener('webglcontextrestored',restoreGraphics)
 }
 camera=new T.PerspectiveCamera(settings.fov,1,.035,155);scene=new T.Scene();resize()
 world=mall(scene,renderer);gun=weapon();world.reflections(settings.reflections)
 session=new Session(world,scene,camera,sound,settings,()=>{state='end';unlock();showPage('end')})
 session.loadInterior=enterMall
}
// Browsers may temporarily reject capture after an Escape unlock. Retry
// on resume and on the next real mouse gesture, without firing that click.
let captureTimer=0,hadCapture=false,recapture=false
function captureHint(show){
 recapture=show
 $('capture').hidden=!show
}
function clearCapture(){
 clearTimeout(captureTimer)
 captureHint(false)
}
function lock(){
 clearCapture()
 if(pad.using||coarse||!view.requestPointerLock||document.pointerLockElement===view)return
 try{view.requestPointerLock()?.catch(()=>{})}catch{}
 captureTimer=setTimeout(()=>{
  if(state==='play'&&hadCapture&&!document.pointerLockElement&&!pad.using)captureHint(true)
 },280)
}
function inputGuide(){
 return pad.using?'Move with LS, look with RS. Press '+binds.name('map',true)+' for the map.':
  'Drag to look, click to fire. Press '+binds.name('map',false)+' for the map.'
}
function loadError(e){
 console.error(e)
 if(recovery)return
 state='error';unlock();sound.ctx?.suspend();hud.hidden=true;panel.hidden=false
 $('back').hidden=true;page='error'
 content.innerHTML=title('Westbridge Mall','Unable to load')+'<p id="error"></p>'+btn('reloadPage','Reload game',true)
 $('error').textContent=e.message
 $('reloadPage').onclick=()=>location.reload()
}
function briefing(){
 state='menu';page='';panel.hidden=true;hud.hidden=true
 front.show();front.brief()
}
function chooseFeature(){
 if(!session?.sandbox||state!=='play'||session.transition)return
 showPage('pause')
 front.demos()
}
$('features').onclick=chooseFeature
async function deploy(demoId,gunId){
 if(['loading','entering','recovering'].includes(state))return
 const id=++epoch
 state='loading';panel.hidden=true;front.show();showPage('loading')
 try{
  sound.start();lock()
  await(loading??=init())
  if(epoch!==id)return
  if(!renderer||settings.engine!==(renderer.cpu?'Fast':'Original'))await mountEngine()
  if(epoch!==id)return
  const demo=demoId?new Sandbox(demoId,gunId):null
  session.begin(demo);renderer.renderLists?.dispose()
  $('features').hidden=!demo
  if(!session.lot){
   $('loadText').textContent=demo.name+'…'
   await indoorTextures()
   if(epoch!==id)return
   world.activate()
   session.enter()
  }else{
   $('loadText').textContent='Arriving at the south entrance…'
   await swapTextures(renderer,'lot')
  }
  if(epoch!==id)return
  render();await waitFrame()
  if(epoch!==id)return
  front.hide();hud.hidden=false;page='';panel.hidden=true;state='play';resetMonitor()
  if(pad.using||!document.pointerLockElement&&!coarse)session.radio('Controls',inputGuide(),5)
 }catch(e){if(epoch===id)loadError(e)}
}
async function indoorTextures(){
 const gunId=session.nextGun
 await swapTextures(renderer,'mall',gunId,loadouts[gunId][4])
}
async function enterMall(){
 const id=++epoch
 state='entering'
 $('threshold').style.opacity=1
 $('threshold').textContent='Entering Westbridge Mall…'
 try{
  session.leaveLot()
  renderer.renderLists?.dispose()
  await indoorTextures()
  if(id!==epoch)return
  world.activate()
  session.enter();session.fade=1
  render()
  $('threshold').textContent=''
  state='play';resetMonitor()
 }catch(e){if(id===epoch)loadError(e)}
}
function discardBindings(){
 // Detach Three.js disposal listeners while their original GL context
 // still owns them. The restored context will create new bindings.
 const seen=new Set()
 const free=o=>{if(o&&!seen.has(o)){seen.add(o);o.dispose()}}
 for(const root of [scene,gun?.scene,session?.lot?.scene])root?.traverse(o=>{
  if(o.isInstancedMesh)free(o)
  free(o.geometry);free(o.material);free(o.skeleton?.boneTexture)
  if(o.material?.map?.isCanvasTexture)free(o.material.map)
 })
}
function lostGraphics(event){
 event.preventDefault()
 if(recovery)return
 epoch++
 recovery={state,zone:session?.lot?'lot':'mall',page,demo:session?.sandbox}
 state='recovering';unlock();sound.ctx?.suspend()
 discardBindings();world?.release();clearTextures()
 hud.hidden=true;showPage('loading')
 $('loadText').textContent='Graphics interrupted. Restoring the scene…'
}
async function restoreGraphics(){
 if(!recovery)return
 const saved=recovery,id=epoch
 try{
  await loading
  lastRatio=0;resize()
  if(saved.state==='menu'){
   recovery=null;quit();return
  }
  if(saved.state==='loading'||!session?.p){
   recovery=null;state='menu';await deploy(saved.demo?.id,saved.demo?.gun);return
  }
  if(saved.zone==='lot')await swapTextures(renderer,'lot')
  else{
   await indoorTextures()
   if(epoch!==id)return
   world.activate()
   if(saved.state==='entering')session.enter()
  }
  if(epoch!==id)return
  $('threshold').textContent=''
  render()
  hud.hidden=false;menu.hidden=true;recovery=null
  state=saved.state==='end'?'end':'pause'
  showPage(state)
 }catch(e){recovery=null;loadError(e)}
}
function resume(){
 front.hide();hud.hidden=false;panel.hidden=true;state='play';page=''
 view.focus({preventScroll:true});lock();resetMonitor();sound.start()
}
document.addEventListener('pointerlockchange',()=>{
 const wasLocked=locked
 locked=document.pointerLockElement===view
 if(locked){
  clearCapture();hadCapture=true;drag=null
  if(!['play','loading','entering'].includes(state))unlock()
 }else if(wasLocked&&state==='play'&&!pad.using){
  // Escape is reserved for the browser. Never turn an unlock into Pause.
  captureHint(true)
 }
})
document.addEventListener('contextmenu',e=>e.preventDefault())
window.addEventListener('blur',()=>{if(state==='play'&&document.hidden)showPage('pause')})
document.addEventListener('visibilitychange',()=>{if(document.hidden&&state==='play')showPage('pause')})
const holds={forward:'KeyW',backward:'KeyS',left:'KeyA',right:'KeyD',leanLeft:'KeyQ',leanRight:'KeyE',sprint:'ShiftLeft',low:'ControlLeft',aim:'aim',use:'KeyF'}
function action(code,down){
 const name=binds.action(code)
 if(!name)return false
 if(down&&state==='pause'&&page==='map'&&(name==='map'||name==='pause')){back();return true}
 if(state!=='play')return false
 if(holds[name])input[holds[name]]=down
 if(!down)return true
 if(name==='pause')showPage('pause')
 if(name==='map')showPage('map')
 if(name==='use')input.tapF=true
 if(name==='reload')session.reload()
 if(name==='crouch')session.p.low=!session.p.low
 if(name==='fire')session.shoot()
 return true
}
window.addEventListener('keydown',e=>{
 if(e.repeat)return
 if(e.code==='Escape'){
  if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})
  return
 }
 if(e.code==='Tab'&&state==='play'&&session.sandbox){e.preventDefault();chooseFeature();return}
 if(action(e.code,true)){e.preventDefault();return}
 if(state!=='play')return
 if(e.code.startsWith('Arrow'))input[e.code]=true
})
window.addEventListener('keyup',e=>{
 if(!action(e.code,false)&&e.code.startsWith('Arrow'))input[e.code]=false
})
view.addEventListener('mousedown',e=>{
 if(state!=='play')return
 e.preventDefault()
 if(!document.pointerLockElement&&!coarse&&view.requestPointerLock){
  const captureOnly=recapture||hadCapture
  lock()
  if(captureOnly)return
 }
 const code='Mouse'+e.button
 if(!document.pointerLockElement&&binds.action(code)==='fire')drag={button:e.button,moved:0}
 else action(code,true)
})
document.addEventListener('mousemove',e=>{
 if(state!=='play'||pad.using)return
 if(document.pointerLockElement===view)session.look(e.movementX,e.movementY)
 else if(drag||input.aim){
  if(drag)drag.moved+=Math.abs(e.movementX)+Math.abs(e.movementY)
  session.look(e.movementX*1.6,e.movementY*1.6)
 }
})
document.addEventListener('mouseup',e=>{
 action('Mouse'+e.button,false)
 if(drag?.button===e.button){
  if(drag.moved<5&&state==='play')session.shoot()
  drag=null
 }
})
view.addEventListener('touchstart',e=>{
 e.preventDefault()
 if(state==='play'&&!touchLook)touchLook=e.changedTouches[0]
},{passive:false})
view.addEventListener('touchmove',e=>{
 for(let t of e.changedTouches)if(t.identifier===touchLook?.identifier&&state==='play'){
  session.look((t.clientX-touchLook.clientX)*2.25,(t.clientY-touchLook.clientY)*2.25);touchLook=t
 }
})
for(let evt of ['touchend','touchcancel'])view.addEventListener(evt,e=>{for(let t of e.changedTouches)if(t.identifier===touchLook?.identifier)touchLook=null})
for(let b of document.querySelectorAll('#touch>*')){
 const key=b.dataset.key
 const stick=e=>{
  const r=b.getBoundingClientRect(),x=(e.clientX-r.left-52)/42,z=(e.clientY-r.top-52)/42
  input.x=clamp(x,-1,1);input.z=clamp(z,-1,1);input.sprint=Math.hypot(x,z)>1.11
  b.firstElementChild.style.transform='translate('+input.x*37+'px,'+input.z*37+'px)'
 }
 b.onpointerdown=e=>{
  e.preventDefault();b.setPointerCapture(e.pointerId)
  if(!key)stick(e)
  else if(key==='aim')input.aim=!input.aim
  else if(key==='fire')session.shoot()
  else if(key==='KeyC')session.p.low=!session.p.low
  else if(key==='KeyR')session.reload()
  else{input[key]=true;if(key==='KeyF')input.tapF=true}
 }
 b.onpointermove=e=>{if(!key&&b.hasPointerCapture(e.pointerId))stick(e)}
 b.onlostpointercapture=()=>{
  if(!key){input.x=input.z=0;input.sprint=false;b.firstElementChild.style.transform=''}
  else if(key!=='aim')input[key]=false
 }
}
for(let i=-12;i<=24;i++){
 const el=document.createElement('span')
 el.textContent=['N','NE','E','SE','S','SW','W','NW'][((i+16)%16)/2]||'·'
 el.style.left=i*47+'px';$('tape').append(el)
}
function txt(id,val){let el=$(id);if(el.textContent!==String(val))el.textContent=val}
function featureButton(){return !Object.values(binds.pad).includes(3)}
function updateHud(){
 const p=session.p,h=session.heard,m=session.message,demo=session.sandbox
 $('threshold').style.opacity=session.fade
 txt('use',session.lot?'OPEN':'CALL')
 if(demo){
  txt('area','Sandbox / '+String(demo.index+1).padStart(2,'0'))
  txt('objective',demo.name)
  const shortcut=pad.using?(featureButton()?'Y':''):coarse?'':'Tab'
  txt('features',shortcut?shortcut+' · Features':'Features')
 }else{
  txt('area',session.lot?'P1 / South parking':(p.y>H/2?'02':'01')+' / '+zone(p.x,p.z))
  txt('objective',session.lot?'Enter Westbridge Mall':session.ending?(['Threat stopped','Suspect surrendered'].includes(session.result)?'Threat contained':'Mission failed'):'Stop the shooter')
 }
 txt('mag',String(p.mag).padStart(2,0));txt('reserve','/ '+p.reserve)
 txt('hp',p.hp);txt('stance',p.low||input.ControlLeft?'LOW':p.run>.55?'SPRINT':'')
 $('health').firstElementChild.style.width=p.hp+'%'
 $('hurt').style.opacity=p.damage;$('hit').style.opacity=session.hit*6
 $('reticle').style.opacity=1-Math.max(p.ads,p.run,+!!p.loading)
 $('reticle').style.setProperty('--spread',5+p.kick*14+p.motion*4+'px')
 $('dot').style.opacity=Math.max(0,(p.ads-.85)*6.7)
 $('tape').style.transform='translateX('+(p.yaw*376/Math.PI)+'px)'
 let mark=$('soundMark')
 mark.hidden=!h||session.timer-h.time>3.5
 if(!mark.hidden){
  const d=wrap(Math.atan2(h.x-p.x,p.z-h.z)+p.yaw)
  const x=$('compass').clientWidth*.36
  mark.style.left='calc(50% + '+clamp(d*376/Math.PI,-x,x)+'px)'
  mark.style.opacity=clamp(3.5-session.timer+h.time)
 }
 const use=binds.name('use',pad.using)
 const reload=binds.name(pad.using?'use':'reload',pad.using)
 const prompt=session.prompt.replace(pad.using?/\[(F|OPEN|CALL)\]/g:/\[F\]/g,'['+use+']').replace('[R]','['+reload+']')
 txt('prompt',prompt)
 let message=m?.text
 if(m?.from==='Controls')message=inputGuide()
 if(m?.from==='Control'&&message.includes('surrender.')&&(pad.using||!coarse)){
  message='Tap '+use+' to direct civilians. Hold '+use+' for surrender. Press '+binds.name('map',pad.using)+' for the map.'
 }
 const line=demo?demo.guide(session,binds,pad.using,!pad.using&&coarse):m&&m.until>session.timer?'<strong>'+m.from.toUpperCase()+'</strong>'+message:''
 if($('radio').innerHTML!==line)$('radio').innerHTML=line
}
function render(){
 gun.update(session.p,session.timer,camera.aspect)
 if(renderer.cpu){renderer.render(session,camera,gun);updateHud();return}
 renderer.clear()
 renderer.render(session.activeScene,camera)
 renderer.clearDepth()
 renderer.render(gun.scene,gun.camera)
 updateHud()
}
function resetMonitor(){
 prev=performance.now()
 monitorStart=0;monitorFrames=0;slowSamples=fastSamples=0
 $('fps').hidden=true
}
function monitor(time){
 if(!monitorStart){monitorStart=time;return}
 monitorFrames++
 if(time-monitorStart<950)return
 const rate=monitorFrames*1000/(time-monitorStart)
 monitorFrames=0;monitorStart=time
 $('fps').hidden=!settings.stats
 if(settings.stats)txt('fps',Math.round(rate)+' FPS  /  '+(renderer.cpu?'FAST':'WEBGL'))
 if(!renderer.cpu)return
 // Leave headroom for turns and new actors. Ignore brief spikes, and
 // increase the pixel count only after several fast samples in a row.
 slowSamples=rate<32?slowSamples+1:0
 fastSamples=rate>49&&renderer.moving?fastSamples+1:0
 const maxScale=settings.quality==='Native'?1:parseFloat(settings.quality)/100
 const limit=innerWidth*innerHeight*maxScale*maxScale,area=Math.min(limit,pixelBudget)
 if((rate<29||slowSamples>=2)&&area>145000){
  pixelBudget=Math.max(145000,area*clamp(rate/36,.55,.86))
  slowSamples=0;resize()
 }else if(fastSamples>=3&&area<Math.min(limit,1200000)){
  pixelBudget=Math.min(1200000,limit,area*1.18)
  fastSamples=0;resize()
 }
}
function panelAction(dir){
 const all=Array.from(content.querySelectorAll('button'))
 if(!all.length)return
 if(dir==='back'){
  if(page==='end')quit()
  else back()
  return
 }
 let i=Math.max(0,all.findIndex(b=>b.classList.contains('pad-choice')))
 if(dir==='select'){all[i].click();return}
 if(dir==='up'||dir==='down')i=(i+all.length+(dir==='up'?-1:1))%all.length
 all.forEach((b,j)=>b.classList.toggle('pad-choice',j===i))
 all[i].scrollIntoView({block:'nearest'})
}
function controllerInput(){
 if(pad.poll()&&state==='play'){showPage('pause');return}
 if(!pad.using||pad.suspended)return
 if(!menu.hidden&&front.bindPad(pad.edges))return
 if(state==='play'){
  if(pad.action('pause'))showPage('pause')
  else if(pad.action('map'))showPage('map')
  else if(session.sandbox&&featureButton()&&pad.pressed(3))chooseFeature()
  return
 }
 if(state==='pause'&&(pad.action('pause')||(page==='map'&&pad.action('map')))){
  resume();return
 }
 if(!['pause','menu','end','error'].includes(state))return
 const nav=pad.navigate(performance.now())
 if(!nav)return
 if(!panel.hidden)panelAction(nav)
 else if(!menu.hidden)front.navigate(nav)
}
function loop(){
 requestAnimationFrame(loop)
 const wasPlaying=state==='play'
 controllerInput()
 if(!wasPlaying||state!=='play')return
 // A pending animation callback may have been queued before a scene load.
 // Sample when it actually runs so loading never counts as slow gameplay.
 const time=performance.now()
 monitor(time)
 let dt=clamp((time-prev)/1000,.0001,.1);prev=time
 session.look((!!input.ArrowRight-!!input.ArrowLeft)*dt*840,(!!input.ArrowDown-!!input.ArrowUp)*dt*610)
 // Short taps between render frames still open the door and direct civilians.
 const keys=input.tapF&&!input.KeyF?{...input,KeyF:true}:input
 session.tick(dt,pad.using?pad.play(session,keys,dt):keys)
 input.tapF=false;if(state==='play'||state==='end')render();frame++
}
requestAnimationFrame(loop)
if(import.meta.env.DEV)window.inspectMall=()=>({session,renderer,camera,scene,world,gun,input,state,frame,enterMall,deploy,render})
