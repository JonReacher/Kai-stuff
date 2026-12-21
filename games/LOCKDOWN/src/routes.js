import {ground,H,W,D,clamp,dist,wrap} from './space.js'
// Connected layers at half-metre spacing. Each ramp is a continuous chain of
// samples connecting the ground floor to the bridge, with no edges into air.
const nx=W*4,nz=D*4,count=nx*nz
const X=i=>(i%nx)*.5-W+.25,Z=i=>Math.floor((i%count)/nx)*.5-D+.25
const key=(x,z)=>clamp(Math.floor((x+W)*2),0,nx-1)+nx*clamp(Math.floor((z+D)*2),0,nz-1)
export class Routes{
 constructor(space){
  this.space=space
  const nodes=this.nodes=new Array(2*count)
  const links=this.links=new Array(2*count)
  this.spawns=[[],[]]
  for(let i=0;i<count*2;i++){
   const x=X(i),z=Z(i),upper=i>=count,u=Math.abs(x),v=Math.abs(z)
   const ramp=u>3.6&&u<8.1&&v>3&&v<15
   if(upper&&(ramp||ground(x,z,H)!==H))continue
   const y=upper?H:ramp?(15-v)*H/12:0
   if(space.blocked(x,z,y,.302))continue
   nodes[i]={i,x,y,z,ramp}
   links[i]=[]
  }
  const neighbor=(i,k)=>{
   let j=i+k
   if(nodes[j]&&Math.abs(nodes[j].y-nodes[i].y)<.28)return j
   j+=j<count?count:-count
   return nodes[j]&&Math.abs(nodes[j].y-nodes[i].y)<.28?j:-1
  }
  for(let i=0;i<nodes.length;i++)if(nodes[i]){
   for(let k of [1,-1,nx,-nx]){
    const j=neighbor(i,k)
    if(j>=0)links[i].push(j)
   }
   for(let k of [1,-1])for(let h of [nx,-nx]){
    const j=neighbor(i,k+h)
    if(j>=0&&neighbor(i,k)>=0&&neighbor(i,h)>=0&&!nodes[j].ramp&&!nodes[i].ramp)links[i].push(j)
   }
  }
  this.queue=new Int32Array(nodes.length);this.prev=new Int32Array(nodes.length)
  this.depth=new Int32Array(nodes.length)
  this.exits=[]
  for(const y of [0,H])for(const side of [-1,1]){
   const exit=this.near({x:0,z:58.7*side,y})
   this.exits.push(exit)
  }
  // Four reusable shortest-path trees replace per-civilian flood fills.
  this.trees=this.exits.map(exit=>{
   this.flood(exit)
   return this.prev.slice()
  })
  for(const n of nodes)if(n&&!n.ramp&&this.prev[n.i]!==-1&&links[n.i].length>=6&&Math.abs(n.z)<54&&!space.blocked(n.x,n.z,n.y,.48)){
   this.spawns[+(n.y===H)].push(n)
  }
 }
 // Compare the existing exit trees. Penalize routes that cut back toward
 // the suspect, including the first few metres after leaving shelter.
 escape(actor,index,threat){
  const start=this.near(actor)
  if(!start)return []
  if(threat){
   let best=Infinity,choice=index
   const current=Math.hypot(start.x-threat.x,start.z-threat.z,start.y-threat.y)
   for(let k=0;k<this.trees.length;k++){
    const tree=this.trees[k]
    if(tree[start.i]<0)continue
    let risk=0,i=start.i
    for(let n=1;n<=38&&i!==this.exits[k].i;n++){
     i=tree[i]
     const q=this.nodes[i],d=Math.hypot(q.x-threat.x,q.z-threat.z,q.y-threat.y)
     risk+=Math.max(0,Math.min(current,12)-d)*.75+Math.max(0,6-d)
     if(n===6&&current<10)risk+=Math.max(0,current+2.2-d)*8
    }
    const score=risk+(k===index?0:8)+Math.abs(this.exits[k].z-start.z)*.025
    if(score<best){best=score;choice=k}
   }
   index=choice
  }
  const tree=this.trees[index],exit=this.exits[index]
  if(tree[start.i]<0)return []
  const path=[start]
  for(let i=start.i;i!==exit.i;){
   i=tree[i];path.push(this.nodes[i])
  }
  return path
 }
 near(p){
  let i=key(p.x,p.z),best,score=Infinity
  for(let r=0;r<5&&!best;r++)for(let u=-r;u<=r;u++)for(let v=-r;v<=r;v++)for(let l of [0,count]){
   let n=this.nodes[i+u+v*nx+l]
   if(!n||Math.abs(n.y-p.y)>.72)continue
   const d=dist(n,p)+Math.abs(n.y-p.y)
   if(d<score){score=d;best=n}
  }
  return best
 }
 flood(start,end,limit=1e6){
  const {links,prev,queue,depth}=this
  prev.fill(-1)
  if(!start)return 0
  let size=1
  prev[start.i]=queue[0]=start.i;depth[start.i]=0
  for(let n=0;n<size;n++){
   const i=queue[n]
   if(i===end?.i||depth[i]>=limit)break
   for(const j of links[i])if(prev[j]<0){
    prev[j]=i;depth[j]=depth[i]+1;queue[size++]=j
   }
  }
  return size
 }
 trace(start,end){
  if(!start||!end||this.prev[end.i]<0)return []
  let path=[]
  for(let i=end.i;i!==start.i;i=this.prev[i])path.push(this.nodes[i])
  path.push(start)
  return path.reverse()
 }
 path(a,b){
  const n=this.near(a),t=b?.i!=null?b:this.near(b)
  this.flood(n,t)
  return this.trace(n,t)
 }
 random(floor,accept){
  const list=this.spawns[floor]
  for(let i=0;i<150;i++){
   const n=list[Math.floor(Math.random()*list.length)]
   if(!accept||accept(n))return n
  }
  return list.find(accept)||list[0]
 }
 // Only consider reachable cover and check the intervening scenery at the
 // height of the crouched character. Give each evacuee a separate destination.
 cover(a,threat,crowd){
  const subject=a.role==='subject'
  const n=this.near(a),size=this.flood(n,null,subject?30:23)
  let best,score=Infinity
  for(let j=1;j<size;j+=subject?1:4){
   const c=this.nodes[this.queue[j]],d=dist(c,a)
   if(c.ramp||Math.abs(c.y-a.y)>1||d<2.15||d>(subject?13:10)||dist(c,threat)<3)continue
   if(!subject&&dist(c,threat)<Math.min(8,dist(a,threat)+2))continue
   const cost=d+Math.max(0,dist(a,threat)-dist(c,threat))*.8+Math.random()
   if(cost>=score||crowd.some(p=>p!==a&&p.goal&&Math.abs(p.goal.y-c.y)<1&&dist(p.goal,c)<1.15))continue
   if(this.space.clear(threat,c,1.32,subject?.79:1.11))continue
   best=c;score=cost
  }
  return best?this.trace(n,best):null
 }
 assign(a,path){
  a.path=path||[];a.cursor=0;a.goal=a.path.at(-1);a.stuck=0
 }
 // Follow the path continuously while smoothing heading. Reduce look-ahead
 // at corners and check it against the same collision shapes used by the player.
 follow(a,dt,pace,others){
  const way=a.path
  if(!way?.length)return true
  for(let i=Math.min(a.cursor+4,way.length-1);i>a.cursor;i--)if(dist(a,way[i])<dist(a,way[a.cursor])&&this.safeLine(a,way[i])){a.cursor=i;break}
  while(a.cursor<way.length-1&&dist(a,way[a.cursor])<.34)a.cursor++
  let next=way[a.cursor]
  if(a.cursor===way.length-1&&dist(a,next)<.25){a.speed=0;return true}
  if(a.stuck<.12){
   for(let n=a.cursor+1;n<Math.min(way.length,a.cursor+4);n++){
    const b=way[n]
    if(Math.abs(b.y-a.y)>.45||!this.safeLine(a,b))break
    next=b
   }
  }
  let dx=next.x-a.x,dz=next.z-a.z,d=Math.hypot(dx,dz)||1
  dx/=d;dz/=d
  if(others&&!next.ramp&&a.stuck<.15)for(let b of others){
   if(b===a||!b.root.visible||b.state==='down'||Math.abs(a.y-b.y)>.9)continue
   const x=a.x-b.x,z=a.z-b.z,r2=x*x+z*z
   if(r2<.52&&r2>.001){
    const weight=(.52-r2)*2.75;dx+=x*weight;dz+=z*weight
   }
  }
  const goal=Math.atan2(dx,dz)
  const turn=dt*(a.role==='subject'?4.8:8)
  a.yaw+=clamp(wrap(goal-a.yaw),-turn,turn)
  a.speed+=(pace-a.speed)*(1-Math.exp(-8*dt))
  let length=Math.min(a.speed*dt,d)
  const x=a.x,z=a.z
  const steps=Math.ceil(length/.09)||1
  for(let k=0;k<steps;k++)this.space.move(a,Math.sin(goal)*length/steps,Math.cos(goal)*length/steps,.235)
  if(Math.hypot(x-a.x,z-a.z)<dt*.26)a.stuck+=dt
  else a.stuck=0
  if(a.stuck>.5)this.assign(a,this.path(a,a.goal))
  return false
 }
 safeLine(a,b){
  let count=Math.ceil(dist(a,b)*4)
  for(let i=1;i<count;i++){
   let t=i/count,x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t,y=a.y+(b.y-a.y)*t
   if(Math.abs(ground(x,z,y)-y)>.18||this.space.blocked(x,z,y,.265))return false
  }
  return true
 }
}
