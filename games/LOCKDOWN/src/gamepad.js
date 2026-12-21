import {defaults,buttonFor} from './bindings.js'
// Standard Gamepad API button indices. No keyboard emulation. Every action
// that must happen only once uses a rising edge, including the pistol trigger.
export const A=0,B=1,X=2,Y=3,LB=4,RB=5,LT=6,RT=7,VIEW=8,START=9,LS=10,RS=11

export function stick(axes,i,dead,exponent=1){
 const x=axes[i]||0,y=axes[i+1]||0,r=Math.hypot(x,y)
 if(r<=dead)return [0,0]
 const k=((Math.min(1,r)-dead)/(1-dead))**exponent/r
 return [x*k,y*k]
}
// Chromium normally exposes the standard layout. Some wired Xbox pads
// on Linux expose the two triggers as axes and shift View/Menu/LS/RS.
function rawXbox(p){
 return p.mapping!=='standard'&&p.axes.length>=6&&p.buttons.length<16&&/xbox|xinput|045e|gamesir/i.test(p.id)
}
function mask(pad,last,raw){
 let bits=0
 const count=raw?12:Math.min(pad.buttons.length,31)
 for(let i=0;i<count;i++){
  if(raw&&(i===LT||i===RT)){
   const v=pad.axes[i===LT?2:5]
   if(v>((last&(1<<i))?-.55:.08))bits|=1<<i
   continue
  }
  // Linux may insert Guide between Menu and the two stick clicks.
  const hasGuide=raw&&pad.buttons.length>=11
  const b=pad.buttons[raw&&i>RT?i-2+Number(hasGuide&&i>=LS):i]
  const value=typeof b==='number'?b:b?.value
  if(b?.pressed||value>((last & (1<<i)) ? .24 : .48))bits|=1<<i
 }
 if(raw){
  if(pad.axes[6]<-.5)bits|=1<<14
  if(pad.axes[6]>.5)bits|=1<<15
  if(pad.axes[7]<-.5)bits|=1<<12
  if(pad.axes[7]>.5)bits|=1<<13
 }
 return bits
}
function supported(p){
 return p?.connected!==false&&p?.buttons?.length>=4&&p.axes?.length>=2
}
export class Controller{
 constructor(onMode=()=>{}){
  this.onMode=onMode
  this.index=-1;this.id='';this.using=false;this.connected=false
  this.bindings={pad:defaults.pad};this.suspended=false;this.previous=new Map();this.clear()
 }
 clear(){
  this.buttons=this.edges=this.direction=this.repeatAt=0
  this.neutral=false;this.lean=0;this.interacting=false;this.fireBuffer=0;this.sprintGrace=0
  this.mx=this.my=this.rx=this.ry=0;this.running=false
 }
 mode(value){
  if(this.using===value)return
  this.using=value;this.running=false;this.direction=0;this.lean=0;this.fireBuffer=0;this.interacting=false
  this.onMode(value)
 }
 manual(){
  if(this.using)this.manualAxes=[this.mx,this.my,this.rx,this.ry]
  this.mode(false)
 }
 down(i){return (this.buttons&(1<<i))!==0}
 pressed(i){return (this.edges&(1<<i))!==0}
 action(name){return this.pressed(buttonFor(this.bindings.pad[name]))}
 held(name){return this.down(buttonFor(this.bindings.pad[name]))}
 sample(pads){
  // Prefer a pad that actually moved over an idle device in slot zero.
  let selected=null,best=-1,present=false
  for(const p of pads){
   if(!supported(p))continue
   const current=p.index===this.index&&p.id===this.id
   if(current)present=true
   const raw=rawXbox(p)
   const prior=this.previous.get(p.index)
   const old=prior?.id===p.id?prior:null
   const bits=mask(p,old?.bits||0,raw)
   const [mx,my]=stick(p.axes,0,.16),[rx,ry]=stick(p.axes,raw?3:2,.135,1.55)
   const motion=Math.max(Math.abs(mx),Math.abs(my),Math.abs(rx),Math.abs(ry))
   const edges=old?bits&~old.bits:0
   const priority=edges?6:motion>.3&&(!old||old.motion<.25)?5:current?4:p.mapping==='standard'||raw?2:1
   const sample={id:p.id,index:p.index,bits,edges,motion,mx,my,rx,ry}
   this.previous.set(p.index,sample)
   if(priority>best){selected=sample;best=priority}
  }
  const lost=this.using&&!present
  if(!selected){
   if(this.connected){this.clear();this.previous.clear();this.connected=false;this.index=-1;this.mode(false)}
   return lost
  }
  const {id,index,bits,edges,mx,my,rx,ry}=selected
  if(this.index!==index||this.id!==id){
   this.clear();this.connected=true;this.index=index;this.id=id;this.mode(true)
  }
  this.edges=edges;this.buttons=bits
  const base=this.manualAxes
  if(edges||(!this.using&&base&&Math.max(Math.abs(mx-base[0]),Math.abs(my-base[1]),Math.abs(rx-base[2]),Math.abs(ry-base[3]))>.12))this.mode(true)
  this.mx=mx;this.my=my;this.rx=rx;this.ry=ry
  return lost
 }
 poll(){
  if(this.suspended)return false
  let pads
  try{pads=navigator.getGamepads?.()}catch{return this.connected?this.sample([]):false}
  return pads?this.sample(pads):false
 }
 enterMenu(){
  // A player pausing at a sprint must not scroll through the pause menu.
  this.lean=0;this.interacting=false;this.fireBuffer=0;this.running=false;this.neutral=this.using&&Math.max(Math.abs(this.mx),Math.abs(this.my))>=.44
  this.direction=0
 }
 navigate(time){
  if(this.pressed(B))return 'back'
  if(this.pressed(A))return 'select'
  if(Math.max(Math.abs(this.mx),Math.abs(this.my))<.3)this.neutral=false
  const x=+this.down(15)-this.down(14)||(this.neutral?0:this.mx)
  const y=+this.down(13)-this.down(12)||(this.neutral?0:this.my)
  const dir=Math.max(Math.abs(x),Math.abs(y))<.44?0:
    Math.abs(x)>Math.abs(y)?(x>0?'right':'left'):(y>0?'down':'up')
  const first=dir!==this.direction
  this.direction=dir
  if(!dir||(!first&&time<this.repeatAt))return
  this.repeatAt=time+(first?365:120)
  return dir
 }
 play(session,input,dt){
  const aim=this.held('aim')
  if(this.action('leanLeft'))this.lean=this.lean===-1?0:-1
  if(this.action('leanRight'))this.lean=this.lean===1?0:1
  if(this.lean)this.running=false
  if(this.action('sprint')){
   this.running=!this.running;this.sprintGrace=.3
   if(this.running){session.p.low=false;this.lean=0}
  }
  this.sprintGrace-=dt
  if((Math.hypot(this.mx,this.my)<.16&&this.sprintGrace<=0)||aim)this.running=false
  if(this.action('crouch')){session.p.low=!session.p.low;this.running=false}
  const contextual=session.lot?Math.abs(session.p.x)<2.65&&session.p.z<-17.05:
   !!session.command||/\[(F|CALL)\]/.test(session.prompt)
  if(this.action('use'))this.interacting=!!contextual||!!session.canDirect?.()
  if(!this.held('use'))this.interacting=false
  if(this.action('use')&&!this.interacting)session.reload()
  if(this.rx||this.ry){
   const gain=dt*(session.settings?.padSensitivity||100)/100*95/(session.settings?.sensitivity||95)
   session.look(this.rx*gain*1430,this.ry*gain*980)
  }
  // A trigger pull interrupts sprint. Buffer a tap through the lowering
  // animation so it produces one shot even on a low frame rate.
  if(this.action('fire')){this.running=false;this.fireBuffer=.22}
  if(this.fireBuffer>0){
   if(!(session.p.run>.55||session.p.delay>0)){
    session.shoot();this.fireBuffer=0
   }else this.fireBuffer-=dt
  }
  return {...input,x:this.mx,z:this.my,aim,sprint:this.running,
   KeyF:this.interacting,KeyQ:this.lean<0,KeyE:this.lean>0}
 }
}
