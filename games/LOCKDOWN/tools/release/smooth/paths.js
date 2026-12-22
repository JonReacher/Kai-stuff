flood(e,t,n=1e6){
 const {links,degree,prev,queue,depth}=this
 prev.fill(-1)
 if(!e)return 0
 const target=t?.i
 let size=1
 prev[e.i]=queue[0]=e.i;depth[e.i]=0
 for(let a=0;a<size;a++){
  const k=queue[a],d=depth[k]
  if(k===target||d>=n)break
  const limit=(k<<3)+degree[k]
  for(let j=k<<3;j<limit;j++){
   const to=links[j]
   if(prev[to]>=0)continue
   prev[to]=k;depth[to]=d+1;queue[size++]=to
  }
 }
 return size
}
