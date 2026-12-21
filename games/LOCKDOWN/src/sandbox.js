import * as T from 'three'
import {loadouts} from './equipment.js'
import {H,Space} from './space.js'

// Order is shared by the feature picker and the in-game guide.
const demos=[
 ['free','Free play','Explore the full encounter','Juego libre','Explora el escenario completo'],
 ['entry','South entrance','Parking lot and sliding doors','Entrada sur','Aparcamiento y puertas'],
 ['cover','Movement','Sprint, crouch and lean','Movimiento','Correr, agacharse e inclinarse'],
 ['range','Glock 17','Aim, fire, reload and resupply','Glock 17','Apuntar, disparar y recargar'],
 ['glass','Glass','Test a shot through a storefront','Cristal','Prueba un disparo a través del cristal'],
 ['floors','Two floors','Escalators and tactical map','Dos plantas','Escaleras y mapa táctico'],
 ['rescue','Evacuation','Shelter, commands and exits','Evacuación','Refugio, órdenes y salidas'],
 ['surrender','Surrender','Give an order and watch the weapon drop','Rendición','Da la orden de soltar el arma'],
 ['response','Suspect behavior','Reaction, bursts and cover','Sospechoso','Reacción, ráfagas y cobertura'],
 ['physics','Hit reactions','Hit detection and ragdoll physics','Impactos','Detección de impactos y caídas']
]
const count=(n,noun)=>n+' '+noun+(n===1?'':'s')
const number=i=>String(i+1).padStart(2,'0')
export function demoSheet(tr,active){
 const choices=demos.map(([id,title,desc,es,esDesc],i)=>
  '<button data-demo="'+id+'"><i>'+number(i)+'</i><span><b>'+tr(title,es)+'</b><small>'+tr(desc,esDesc)+'</small></span></button>').join('')
 const guns=Object.entries(loadouts).map(([id,[name]])=>
  '<option value="'+id+'" '+(active?.gun===id?'selected':'')+'>'+name+'</option>').join('')
 return '<div class="demos">'+choices+'<label class="demoWeapon">'+tr('Suspect weapon','Arma del sospechoso')+
  '<select id="demoGun"><option value="">'+tr('Random','Aleatoria')+'</option>'+guns+'</select></label></div>'
}

// Paper targets and their collision bounds exist only for these two scenes.
// Keep them out of the shared architecture and the mission navigation graph.
function range(s,glass){
 const space=new Space()
 space.blocks=s.world.space.blocks.slice()
 const boards=new T.Group(),canvas=document.createElement('canvas')
 canvas.width=canvas.height=512
 const c=canvas.getContext('2d')
 c.fillStyle='#e6dcc4';c.fillRect(0,0,512,512)
 for(let r=229;r>=45;r-=46){
  c.beginPath();c.arc(256,256,r,0,Math.PI*2)
  c.fillStyle=r===45?'#ef4929':r===229?'#182028':'#263039'
  c.fill();c.lineWidth=4;c.strokeStyle='#f7f4e0';c.stroke()
 }
 const texture=new T.CanvasTexture(canvas)
 texture.colorSpace=T.SRGBColorSpace
 const face=new T.MeshBasicMaterial({map:texture,side:T.DoubleSide})
 const metal=new T.MeshBasicMaterial({color:0x212629})
 const paper=new T.PlaneGeometry(1.0,1.0),post=new T.BoxGeometry(.065,1.52,.055)
 const base=new T.BoxGeometry(.57,.065,.4)
 const positions=glass?[[16.19,21.52]]:[[-2,44],[0,44],[2,44]]
 for(const [x,z] of positions){
  const board=new T.Mesh(paper,face),support=new T.Mesh(post,metal)
  board.position.set(x,1.48,z);board.rotation.y=glass?-Math.PI/2:0
  support.position.set(x+(glass?.05:0),.76,z-(glass?0:.05))
  const foot=new T.Mesh(base,metal)
  foot.position.set(x,.032,z)
  boards.add(board,support,foot)
  space.add(x,1.48,z,glass?.03:1,1,glass?1:.03,'target')
 }
 space.finalize()
 s.scene.add(boards);boards.updateMatrixWorld(true);s.effects.push(boards)
 return {space,positions,dispose(){
  for(const item of [paper,post,base,metal,face,texture])item.dispose()
 }}
}
export class Sandbox{
 constructor(id,gun){
  this.id=id
  this.gun=gun
  this.index=demos.findIndex(d=>d[0]===id)
  this.name=demos[this.index][1]
  this.live=id==='free'||id==='response'
  this.population=id==='free'?37:id==='rescue'?7:0
  this.hits=0;this.marks=0;this.incoming=0
 }
 prepare(s){
  const {id}=this,e=s.enemy
  this.weapon=loadouts[e.gunId][0]
  s.incoming=false;s.lastRadio=0
  e.danger=Infinity
  const place=(x,z,pitch=0,yaw=0,y=0)=>Object.assign(s.p,{x,z,y,pitch,yaw})
  const stage=(x,z,y=0,yaw=0)=>{
   Object.assign(e,{x,z,y,yaw,speed:0,alert:4,state:'stand',route:'',timer:0})
   e.animate(.01,true)
  }
  if(!this.live&&id!=='surrender'&&id!=='physics'){
   e.root.visible=false
   Object.assign(e,{x:0,y:0,z:-52,state:'safe'})
  }
  if(id==='cover')place(-.12,35.9,-.07)
  if(id==='floors')place(4.68,16.3,.18)
  if(id==='range'||id==='glass'){
   const glass=id==='glass'
   if(glass)place(12.55,21.52,-.04,-Math.PI/2)
   else place(0,51.65,-.019)
   this.targets=range(s,glass)
  }
  if(id==='rescue'){
   place(0,41,-.15,Math.PI)
   for(const [i,a] of s.actors.slice(1).entries()){
    const hidden=i<3
    Object.assign(a,{x:hidden?(i-1)*1.9:(i-4.5)*2,z:hidden?46:49+i%2,y:0,
     yaw:hidden?Math.PI:0,evade:1,exitLevel:0,state:'hide',speed:0,hold:Infinity,
     react:0,scan:0,path:null})
    if(!hidden)s.evacuate(a)
    a.animate(.02,true)
   }
  }
  if(id==='surrender'){place(0,15,-.065);stage(0,9)}
  if(id==='physics'){place(12.6,14,-.054,0,H);stage(12.6,7.2,H)}
  if(id==='response'){place(0,16,-.045);stage(0,6.5,0,Math.PI*.65)}
  s.move(.01,{})
 }
 update(s){
  if(s.p.hp<100){s.p.hp=100;this.incoming++}
  if(s.impactIndex===this.marks||!this.targets)return
  this.marks=s.impactIndex
  const {elements:m}=s.impactMatrix
  if(this.targets.positions.some(([x,z])=>
   Math.abs(m[13]-1.48)<.51&&Math.abs(m[12]-x)<.51&&Math.abs(m[14]-z)<.51)){
   this.hits++
   s.hit=.16
  }
 }
 guide(s,binds,pad,touch){
  const key=name=>binds.name(name,pad)
  const use=touch?'CALL':key('use'),p=s.p
  if(s.ending)return s.result+'  ·  Choose this feature again to replay.'
  switch(this.id){
   case 'free':return 'Health recovers automatically. '+s.evacuated+' of 37 evacuated. Suspect weapon · '+this.weapon
   case 'entry':return s.lot?'Cross the parking lot and press '+(touch?'OPEN':use)+' at the sliding doors.':'Inside the mall. The parking lot has been unloaded.'
   case 'cover':return touch?'Push the stick forward to sprint. Tap LOW to crouch.':
    key('sprint')+' sprint  ·  '+key('crouch')+' crouch  ·  '+key('leanLeft')+' / '+key('leanRight')+' lean around the kiosk.'
   case 'range':return count(this.hits,'hit')+' / '+count(p.shot,'shot')+'  ·  '+(p.reserve<68?'Back up to the supply desk and press '+use+' to refill.':
    touch?'AIM to line up a shot. Tap FIRE, then R to reload.':key('aim')+' aim  ·  '+key('fire')+' fire  ·  '+key(pad?'use':'reload')+' reload')
   case 'glass':return this.hits?'Through glass  ·  '+count(this.hits,'hit'):'Shoot the target through the shop window. The glass still blocks movement.'
   case 'floors':return (p.y>=H?'Upper gallery reached.':'Walk up the escalator to the bridge.')+' '+(touch?'Tap the map icon.':'Press '+key('map')+' to see both floors.')
   case 'rescue':return s.called?s.called+' directed  ·  '+s.evacuated+' of 7 evacuated':'Press '+use+' near the sheltered group to direct them to the exit.'
   case 'surrender':return s.command?'Hold '+use+' until the weapon drops.':'Face the suspect and hold '+use+' to request surrender.'
   case 'response':return this.weapon+'  ·  '+(s.enemy.reloadTime?'Reloading':s.enemy.route==='cover'?'Moving to cover':s.enemy.state==='cover'?'In cover':s.enemy.burst?'Burst fire':s.enemy.target?'Tracking':'Searching')+'  ·  '+count(this.incoming,'hit')+' received'
   case 'physics':return s.enemy.hp===1?'Hit registered. A second hit triggers the fall.':'Observe the fall and dropped weapon. Head and body hits register separately.'
  }
 }
 dispose(){this.targets?.dispose()}
}
