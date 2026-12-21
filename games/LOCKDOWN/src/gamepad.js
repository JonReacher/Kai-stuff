// Standard Gamepad API button indices. No keyboard emulation. Every action
// that must happen only once uses a rising edge, including the pistol trigger.
export const A=0,B=1,X=2,Y=3,LB=4,RB=5,LT=6,RT=7,VIEW=8,START=9,LS=10,RS=11

export function stick(axes,i,dead,exponent=1){
 const x=axes[i]||0,y=axes[i+1]||0,r=Math.hypot(x,y)
 if(r<=dead)return [0,0]
 const k=((Math.min(1,r)-dead)/(1-dead))**exponent/r
 return [x*k,y*k]
}
function mask(pad,last){
 let bits=0
 for(let i=0;i<Math.min(pad.buttons.length,16);i++){
  const b=pad.buttons[i]
  if(b?.pressed||(b?.value??b)>((last & (1<<i)) ? .32 : .57))bits|=1<<i
 }
 return bits
}
export class Controller{
 constructor(onMode=()=>{}){
  this.onMode=onMode
  this.index=-1;this.id='';this.using=false;this.connected=false
  this.suspended=false;this.clear()
 }
 clear(){
  this.buttons=this.edges=this.direction=this.repeatAt=0
  this.neutral=false
  this.mx=this.my=this.rx=this.ry=0;this.running=false
 }
 mode(value){
  if(this.using===value)return
  this.using=value;this.running=false;this.direction=0
  this.onMode(value)
 }
 manual(){this.mode(false)}
 down(i){return (this.buttons&(1<<i))!==0}
 pressed(i){return (this.edges&(1<<i))!==0}
 sample(pads){
  let pad=pads[this.index],lost=false
  if(!pad||pad.connected===false||pad.id!==this.id){
   lost=this.using
   pad=null
   for(const candidate of pads){
    if(candidate&&candidate.connected!==false&&candidate.buttons?.length>=4&&candidate.axes){pad=candidate;break}
   }
   if(!this.connected&&!pad)return false
   this.clear()
   this.connected=!!pad
   this.index=pad?.index??-1;this.id=pad?.id??''
   this.mode(!!pad)
   if(!pad)return lost
   // A press that wakes a new device should not also deploy a mission.
   this.buttons=mask(pad,0)
  }
  const bits=mask(pad,this.buttons)
  this.edges=bits&~this.buttons;this.buttons=bits
  const [mx,my]=stick(pad.axes,0,.19),[rx,ry]=stick(pad.axes,2,.16,1.6)
  if(this.edges||Math.abs(mx-this.mx)+Math.abs(my-this.my)+Math.abs(rx-this.rx)+Math.abs(ry-this.ry)>.08)this.mode(true)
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
  this.neutral=this.using&&Math.max(Math.abs(this.mx),Math.abs(this.my))>=.44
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
  if(this.pressed(LS))this.running=!this.running
  if(Math.hypot(this.mx,this.my)<.16||this.down(LT))this.running=false
  if(this.pressed(B)||this.pressed(RS))session.p.low=!session.p.low
  if(this.pressed(X))session.reload()
  if(this.rx||this.ry)session.look(this.rx*dt*1510,this.ry*dt*1050)
  if(this.pressed(RT))session.shoot()
  return {...input,x:this.mx,z:this.my,aim:this.down(LT),sprint:this.running,
   KeyF:this.down(A),KeyQ:this.down(LB),KeyE:this.down(RB)}
 }
}
