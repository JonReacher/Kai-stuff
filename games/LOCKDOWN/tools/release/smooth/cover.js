cover(e,t,n){
 const subject=e.role==="subject",start=this.near(e)
 const count=this.flood(start,null,subject?30:23)
 const dist=ut(e,t),minDist=Math.min(8,dist+2)
 let best,score=Infinity
 for(let a=1;a<count;a+=subject?1:4){
  const c=this.nodes[this.queue[a]]
  if(c.ramp||Math.abs(c.y-e.y)>1)continue
  const h=ut(c,e)
  if(h<2.15||h>(subject?13:10))continue
  const gap=ut(c,t)
  if(gap<3||!subject&&gap<minDist)continue
  const cost=h+Math.max(0,dist-gap)*.8+Math.random()
  if(cost>=score)continue
  let taken=false
  for(let j=0;j<n.length;j++){
   const p=n[j],g=p.goal
   if(p!==e&&g&&Math.abs(g.y-c.y)<1&&Math.abs(g.x-c.x)<=1.15&&Math.abs(g.z-c.z)<=1.15&&ut(g,c)<1.15){
    taken=true;break
   }
  }
  if(!taken&&!this.space.clear(t,c,1.32,subject?.79:1.11)){best=c;score=cost}
 }
 return best?this.trace(start,best):null
}
