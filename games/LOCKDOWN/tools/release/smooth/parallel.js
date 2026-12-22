// Each lane renders a nonoverlapping interval of the original scanlines.
// Nothing is rescaled. The workers run from this file, without a server or
// cross-origin isolation. The main thread owns animation and reflections.
function drawBand(api,job,lo,hi){
 const {camera,w,h,shine,projection,gunProjection,commands,stream}=job
 const heap=new Float32Array(api.memory.buffer)
 const ints=new Uint32Array(commands.buffer,commands.byteOffset,commands.length)
 heap.set(commands,stream>>2)
 let i=0
 function draw(limit){
  while(i<limit){
   const at=i
   i=ints[at]
   if(commands[at+8]&&!api.visible(commands[at+9],commands[at+10],commands[at+11],commands[at+8]))continue
   const matrix=stream+(at+12)*4
   api.model(ints[at+1],ints[at+2],matrix,i>at+28?matrix+64:0,ints[at+3],
             commands[at+4],commands[at+5],commands[at+6],commands[at+7])
  }
 }
 // Pack the padded left, right, top and bottom planes in four SIMD lanes.
 const base=job.boxData>>2
 api.boxes(job.boxData)
 const top=1-2*(lo-2)/h,bottom=2*(hi+2)/h-1
 for(let j=0;j<16;j+=4){
  const d=projection[j+3]
  heap[base+j]=d+projection[j]
  heap[base+j+1]=d-projection[j]
  heap[base+j+2]=top*d-projection[j+1]
  heap[base+j+3]=bottom*d+projection[j+1]
 }
 api.band(lo,hi)
 heap.set(projection,camera>>2)
 api.begin(w,h,camera,0,shine)
 draw(job.objects)
 api.finish()
 draw(job.shadows)
 heap.set(gunProjection,camera>>2)
 api.weapon(camera)
 draw(commands.length)
}
function scanlineWorker(){
 let api,mem,lastLo=-1,lastHi=-1
 self.onmessage=({data})=>{
  if(data.module){
   api=new WebAssembly.Instance(data.module).exports
   mem=api.memory
   mem.grow((data.size-mem.buffer.byteLength)/65536)
   const bytes=new Uint8Array(mem.buffer)
   for(const [offset,source] of data.chunks)bytes.set(source,offset)
   bytes[1048588]=0
   self.postMessage({ready:true})
   return
  }
  const {lo,hi,job,extra,offset,mirror,buffer,size}=data
  if(size>mem.buffer.byteLength)mem.grow((size-mem.buffer.byteLength)/65536)
  const bytes=new Uint8Array(mem.buffer)
  if(extra)bytes.set(extra,offset)
  if(mirror){
   bytes.set(mirror.matrix,3418240)
   bytes.set(mirror.dimensions,1845292)
   bytes.set(mirror.pixels,5778448)
   bytes[1048620]=1
  }
  if(lastLo!==lo||lastHi!==hi){bytes[1048588]=0;lastLo=lo;lastHi=hi}
  const startTime=performance.now()
  drawBand(api,job,lo,hi)
  const length=(hi-lo)*job.w*4
  const result=buffer?.byteLength>=length?buffer:new ArrayBuffer(Math.ceil((hi-lo)/64)*64*job.w*4)
  new Uint8Array(result).set(new Uint8Array(mem.buffer,api.pixels()+lo*job.w*4,length))
  self.postMessage({result,elapsed:performance.now()-startTime},[result])
 }
}
let lanes=[],sent=0,flight=null,record=null,blacklisted=false,mirrorVersion=0
const lastProjection=new Float32Array(16)
let splitLast=false,frameId=0
const poses=new WeakMap()
function currentPose(mesh){
 const boneSet=mesh.skeleton
 if(poses.get(boneSet)!==frameId){
  boneSet.update()
  poses.set(boneSet,frameId)
 }
 return boneSet.boneMatrices
}
function canSplit(){
 // Each thread can retain its own static color and depth cache. A stop no
 // longer pulls the entire scene back onto the main thread for a rebuild.
 const split=lanes.length>0&&lanes.every(lane=>lane.ready)
 if(split!==splitLast)new Uint8Array(n.buffer,1048588,1)[0]=0
 splitLast=split
 return split
}
const cores=navigator.hardwareConcurrency||2
const workerCount=cores>=5?3:cores>=4?2:1
function shutdown(){
 if(flight?.resume)requestAnimationFrame(flight.resume)
 if(flight)clearTimeout(flight.timer)
 flight=null
 for(const lane of lanes)lane.worker.terminate()
 lanes=[];sent=0;mainMs=0;splitLast=false
 if(n.buffer.byteLength>1048588)new Uint8Array(n.buffer,1048588,1)[0]=0
}
function disableWorkers(){
 const last=flight
 shutdown();blacklisted=true
 if(last){
  drawBand(t,last.job,0,last.job.h)
  present()
 }
}
function spinUp(w,h){
 if(blacklisted||lanes.length||typeof Worker==='undefined'||w*h<700000||
    (navigator.hardwareConcurrency||2)<3||(navigator.deviceMemory||8)<4||
    n.buffer.byteLength>300*1024*1024)return
 let url
 try{
  url=URL.createObjectURL(new Blob([drawBand.toString(),'\n(',scanlineWorker.toString(),')()'],{type:'text/javascript'}))
  // The baked sun map has already been consumed. Neither it nor the
  // viewport-size pixel and depth buffers need to be copied at startup.
  const heap=t.__heap_base.value
  const spans=[[1048576,1648656],[heap,y||S.start],[S.end,l]]
  if(y)spans.push([y+2048*3072*4,S.start])
  sent=l
  const split=workerCount===3?(y?[0,.401,.498,.696,1]:[0,.51,.67,.822,1]):workerCount===2?(y?[0,.44,.68,1]:[0,.57,.80,1]):(y?[0,.56,1]:[0,.70,1])
  for(let index=0;index<workerCount;index++){
   const worker=new Worker(url),lane={worker,ready:false,lo:Math.round(split[index+1]*h),hi:Math.round(split[index+2]*h),mirror:-1,buffer:null}
   lanes.push(lane)
   worker.onerror=event=>{event.preventDefault();if(lanes.includes(lane))disableWorkers()}
   worker.onmessageerror=()=>{if(lanes.includes(lane))disableWorkers()}
   worker.onmessage=({data})=>{
    if(!lanes.includes(lane))return
    if(data.ready){lane.ready=true;return}
    if(!flight)return
    lane.ms=data.elapsed;lane.buffer=data.result
    new Uint8Array(n.buffer,t.pixels()+lane.lo*w*4,(lane.hi-lane.lo)*w*4).set(new Uint8Array(lane.buffer,0,(lane.hi-lane.lo)*w*4))
    if(--flight.waiting===0){
     clearTimeout(flight.timer)
     const resume=flight.resume
     flight=null
     present()
     if(resume)queueMicrotask(resume)
    }
   }
   const chunks=spans.filter(([a,b])=>a<b).map(([a,b])=>[a,new Uint8Array(n.buffer,a,b-a).slice()])
   worker.postMessage({module:compiled,size:n.buffer.byteLength,chunks},chunks.map(v=>v[1].buffer))
  }
 }catch{disableWorkers()}
 finally{if(url)URL.revokeObjectURL(url)}
}
// Keep the per-frame command stream in reusable storage. Worker messages
// now copy one short array rather than an object graph of meshes and poses.
let stream=0,used=0,mainMs=0
let floats=new Float32Array(49152),indices=new Uint32Array(floats.buffer)
function queueModel(mesh,matrix,bounds,geo,texture){
 const mat=mesh.material,color=mat.color
 const pose=mesh.isSkinnedMesh?currentPose(mesh):null
 const at=used
 used+=28+(pose?pose.length:0)
 if(used>floats.length){
  const larger=new Float32Array(2*used)
  larger.set(floats);floats=larger;indices=new Uint32Array(larger.buffer)
  stream=b(floats.byteLength)
 }
 indices[at]=used;indices[at+1]=geo;indices[at+2]=texture;indices[at+3]=K(mat)
 floats[at+4]=mat.opacity;floats[at+5]=color.r;floats[at+6]=color.g;floats[at+7]=color.b
 floats[at+8]=bounds?.radius||0
 if(bounds){
  floats[at+9]=bounds.center.x;floats[at+10]=bounds.center.y;floats[at+11]=bounds.center.z
 }
 floats.set(matrix.elements,at+12)
 if(pose)floats.set(pose,at+28)
}
// Track adjacent lanes' measured costs. Shift whole rows, never the sample
// coordinates. Leave the cuts fixed while reusing the stationary cache.
function balance(h){
 // Match the precision of the transform the SIMD code actually receives.
 let changing=false
 for(let i=0;i<16;i++){
  const term=Math.fround(ei.elements[i])
  if(term!==lastProjection[i]){changing=true;lastProjection[i]=term}
 }
 if(!changing||!mainMs)return
 for(let j=0;j<lanes.length;j++){
  const right=lanes[j],left=lanes[j-1]
  const a=left?left.ms:mainMs,b=right.ms
  if(!a||!b)continue
  const bias=(b-a)/Math.max(a+b,4)
  right.delta=(right.delta||0)*.66+Math.max(-.45,Math.min(.45,bias))*.34
  if(Math.abs(right.delta)<.055)continue
  const prior=left?left.lo:0
  const room=Math.min(right.lo-prior,right.hi-right.lo)
  const step=Math.round(right.delta*room*.32)
  if(!step)continue
  const bound=Math.ceil(h*.055)
  const cut=Math.max(prior+bound,Math.min(right.hi-bound,right.lo+step))
  if(cut===right.lo)continue
  if(left)left.hi=cut
  else new Uint8Array(n.buffer,1048588,1)[0]=0
  right.lo=cut;right.delta*=.45
 }
}
function distribute(session,gun,w,h,shine){
 balance(h)
 const job={boxData,w,h,shine,camera:f,projection:ei.elements,gunProjection:gun.camera.projectionMatrix.elements}
 used=0;record=true
 if(session.lot){
  for(const door of E){door.updateMatrixWorld(true);pe(door)}
 }else{
  H(session,false)
  for(const obj of session.effects)pe(obj)
  if(session.impacts.count)Se(session.impacts)
  job.objects=used;Se(session.shadowBatch)
 }
 if(session.lot)job.objects=used
 job.shadows=used
 gun.scene.updateMatrixWorld(true);pe(gun.scene)
 record=null;job.stream=stream;job.commands=floats.subarray(0,used)
 // Geometry is immutable. Only append data for newly encountered objects.
 const extra=l>sent?new Uint8Array(n.buffer,sent,l-sent).slice():null
 let mirror=null
 if(shine&&lanes[0].mirror!==mirrorVersion){
  const dims=new Uint32Array(n.buffer,1845292,2)
  mirror={matrix:new Uint8Array(n.buffer,3418240,64).slice(),dimensions:new Uint8Array(n.buffer,1845292,8).slice(),pixels:new Uint8Array(n.buffer,5778448,dims[0]*dims[1]*4).slice()}
 }
 flight={job,waiting:lanes.length,timer:setTimeout(disableWorkers,1800)}
 try{
  for(const lane of lanes){
   const {lo,hi,buffer}=lane
   lane.worker.postMessage({job,lo,hi,extra,offset:sent,mirror,buffer,size:n.buffer.byteLength},buffer?[buffer]:[])
   lane.buffer=null
   if(mirror)lane.mirror=mirrorVersion
  }
  sent=l
 }catch{disableWorkers();return}
 const startTime=performance.now()
 drawBand(t,job,0,lanes[0].lo)
 mainMs=performance.now()-startTime
}
function present(){
 const w=i.width,h=i.height
 if(!p||u!==n.buffer||p.width!==w||p.height!==h){
  u=n.buffer
  p=new ImageData(new Uint8ClampedArray(u,t.pixels(),w*h*4),w,h)
 }
 s.putImageData(p,0,0)
 C++
}
