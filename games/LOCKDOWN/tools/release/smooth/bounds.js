// Build bounds from the exact vertices already transformed by the rasterizer.
// Its static list (40 bytes per item) is shared in the worker startup snapshot.
let boxData=0
function bakeBounds(){
 const count=new Uint32Array(n.buffer,1048592,1)[0]
 boxData=b(64+count*24)
 const u32=new Uint32Array(n.buffer),f32=new Float32Array(n.buffer)
 for(let i=0;i<count;i++){
  const item=(1048656>>2)+10*i
  const start=u32[item+1]>>2,end=start+6*u32[(u32[item]>>2)+7]
  let x=Infinity,y=Infinity,z=Infinity,X=-Infinity,Y=-Infinity,Z=-Infinity
  for(let j=start;j<end;j+=6){
   x=Math.min(x,f32[j]);X=Math.max(X,f32[j])
   y=Math.min(y,f32[j+1]);Y=Math.max(Y,f32[j+1])
   z=Math.min(z,f32[j+2]);Z=Math.max(Z,f32[j+2])
  }
  const q=(boxData>>2)+16+6*i
  f32[q]=.5*(x+X);f32[q+1]=.5*(y+Y);f32[q+2]=.5*(z+Z)
  f32[q+3]=.5*(X-x);f32[q+4]=.5*(Y-y);f32[q+5]=.5*(Z-z)
 }
 t.boxes(boxData)
}
