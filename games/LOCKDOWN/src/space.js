export const H=5.6, W=24, D=60
export const clamp=(x,l=0,h=1)=>Math.max(l,Math.min(h,x)),lerp=(a,b,t)=>a+(b-a)*t
export const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export const zone=(x,z)=>z>32?'South arcade':z>8?'Palm court':z>-9?'Central bridge':z>-32?'Motor court':'North arcade'
export function ground(x,z,y){
 const u=Math.abs(x),v=Math.abs(z)
 if(u>=3.6&&u<=8.1&&v>=3&&v<=15 && Math.abs(y-(15-v)*H/12)<.6)return (15-v)*H/12
 if(y>H-.6&&(v<=3||v>=47||u>=9))return H
 return 0
}
export class Space{
 constructor(surface=ground){this.blocks=[];this.grid=new Map();this.surface=surface}
 add(x,y,z,w,h,d,type='wall'){
  let b={x,y,z,w,h,d,l:x-w/2,r:x+w/2,a:y-h/2,b:y+h/2,t:z-d/2,f:z+d/2,type}
  this.blocks.push(b)
  for(let i=Math.floor(b.l/4);i<=Math.floor(b.r/4);i++)for(let j=Math.floor(b.t/4);j<=Math.floor(b.f/4);j++){
   let k=i+j*128
   if(!this.grid.has(k))this.grid.set(k,[])
   this.grid.get(k).push(b)
  }
 }
 blocked(x,z,y,r=.3,height=1.75){
  const u=Math.abs(x),v=Math.abs(z)
  if(u>W-r||v>D-r)return true
  const boxes=this.grid.get(Math.floor(x/4)+128*Math.floor(z/4))
  if(boxes)for(let b of boxes){
   if(b.type==='ramp'&&y>b.b-.25)continue
   if(b.type==='floor'&&y>H-.24)continue
   if(y+.055<b.b&&y+height>b.a&&x>b.l-r&&x<b.r+r&&z>b.t-r&&z<b.f+r)return true
  }
  return false
 }
 finalize(){
  // Pad the spatial lookup to query each mover's neighborhood in one operation.
  this.grid.clear()
  const all=this.blocks;this.blocks=[]
  for(let b of all){
   let {x,y,z,w,h,d,type}=b
   this.add(x,y,z,w+1,h,d+1,type)
   Object.assign(this.blocks.at(-1),b)
  }
 }
 move(a,dx,dz,r=.31){
  let y=this.surface(a.x+dx,a.z,a.y)
  if(Math.abs(y-a.y)<.48&&!this.blocked(a.x+dx,a.z,y,r)){a.x+=dx;a.y=y}
  y=this.surface(a.x,a.z+dz,a.y)
  if(Math.abs(y-a.y)<.48&&!this.blocked(a.x,a.z+dz,y,r)){a.z+=dz;a.y=y}
 }
 ray(x,y,z,dx,dy,dz,max=160,throughGlass=false){
  let ix=1/(dx||1e-9),iy=1/(dy||1e-9),iz=1/(dz||1e-9)
  for(let b of this.blocks){
   if(throughGlass&&b.type==='glass')continue
   let a=((dx>=0?b.l:b.r)-x)*ix, c=((dx>=0?b.r:b.l)-x)*ix
   if(a>max||c<0)continue
   let t=((dz>=0?b.t:b.f)-z)*iz,f=((dz>=0?b.f:b.t)-z)*iz
   if(t>max||f<a||t>c||f<0)continue
   let start=Math.max(a,t,((dy>=0?b.a:b.b)-y)*iy,0)
   if(start<max && Math.min(c,f,((dy>=0?b.b:b.a)-y)*iy)>start)max=start
  }
  return max
 }
 clear(a,b,ay=1.4,by=1.4){
  return this.ray(a.x,a.y+ay,a.z,b.x-a.x,b.y+by-a.y-ay,b.z-a.z,1,true)>=.999
 }
}
