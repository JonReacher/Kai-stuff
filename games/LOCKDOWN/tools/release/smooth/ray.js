// Group the same collision boxes by position. Parent bounds can only prune
// a whole subtree if every child is out of reach. No grid stepping, rounding,
// or changes to the individual slab tests and through-glass rules.
_rayTree(){
 const list=this.blocks.slice(),nodes=[]
 function split(start,end){
  const node={l:Infinity,r:-Infinity,a:Infinity,b:-Infinity,t:Infinity,f:-Infinity,start,end,next:0}
  nodes.push(node)
  for(let j=start;j<end;j++){
   const q=list[j]
   node.l=Math.min(node.l,q.l);node.r=Math.max(node.r,q.r)
   node.a=Math.min(node.a,q.a);node.b=Math.max(node.b,q.b)
   node.t=Math.min(node.t,q.t);node.f=Math.max(node.f,q.f)
  }
  if(end-start>8){
   const dim=node.f-node.t>node.r-node.l?'z':'x'
   const sub=list.slice(start,end).sort((a,b)=>a[dim]-b[dim])
   for(let k=0;k<sub.length;k++)list[start+k]=sub[k]
   const mid=(start+end)>>1
   node.end=start;split(start,mid);split(mid,end)
  }
  node.next=nodes.length
 }
 split(0,list.length)
 return this._rays={source:this.blocks,list,nodes}
}
ray(e,t,n,i,s,r,o=160,l=!1){
 const a=1/(i||1e-9),c=1/(s||1e-9),h=1/(r||1e-9)
 const tree=this._rays
 const {nodes,list}=tree&&tree.source===this.blocks&&tree.list.length===this.blocks.length?tree:this._rayTree()
 let k=0
 while(k<nodes.length){
  const q=nodes[k]
  const x=((i>=0?q.l:q.r)-e)*a,X=((i>=0?q.r:q.l)-e)*a
  const z=((r>=0?q.t:q.f)-n)*h,Z=((r>=0?q.f:q.t)-n)*h
  const y=((s>=0?q.a:q.b)-t)*c,Y=((s>=0?q.b:q.a)-t)*c
  if(Math.max(x,z,y,0)>Math.min(X,Y,Z,o)){k=q.next;continue}
  k++
  for(let j=q.start;j<q.end;j++){
   const f=list[j]
   if(l&&f.type==="glass")continue
   const d=((i>=0?f.l:f.r)-e)*a,g=((i>=0?f.r:f.l)-e)*a
   if(d>o||g<0)continue
   const m=((r>=0?f.t:f.f)-n)*h,p=((r>=0?f.f:f.t)-n)*h
   if(m>o||p<d||m>g||p<0)continue
   const u=Math.max(d,m,((s>=0?f.a:f.b)-t)*c,0)
   if(u<o&&Math.min(g,p,((s>=0?f.b:f.a)-t)*c)>u)o=u
  }
 }
 return o
}
