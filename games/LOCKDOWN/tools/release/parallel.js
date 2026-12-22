// Each lane renders a nonoverlapping interval of the original scanlines.
// Nothing is rescaled. The workers run from this file, without a server or
// cross-origin isolation. The main thread owns animation and reflections.
function drawBand(api,job,lo,hi){
 const {camera,world,bones,w,h,shine,projection,gunProjection}=job
 const heap=new Float32Array(api.memory.buffer)
 function draw(list){
  for(let i=0;i<list.length;i++){
   const obj=list[i]
   if(obj.radius&&!api.visible(obj.x,obj.y,obj.z,obj.radius))continue
   heap.set(obj.matrix,world>>2)
   if(obj.pose)heap.set(obj.pose,bones>>2)
   api.model(obj.geo,obj.texture,world,obj.pose?bones:0,obj.flags,obj.alpha,obj.red,obj.green,obj.blue)
  }
 }
 api.band(lo,hi)
 heap.set(projection,camera>>2)
 api.begin(w,h,camera,0,shine)
 draw(job.objects)
 api.finish()
 draw(job.shadows)
 heap.set(gunProjection,camera>>2)
 api.weapon(camera)
 draw(job.hands)
}
function scanlineWorker(){
 let api,mem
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
  drawBand(api,job,lo,hi)
  const length=(hi-lo)*job.w*4
  const result=buffer?.byteLength===length?buffer:new ArrayBuffer(length)
  new Uint8Array(result).set(new Uint8Array(mem.buffer,api.pixels()+lo*job.w*4,length))
  self.postMessage({result},[result])
 }
}
let lanes=[],sent=0,flight=null,record=null,blacklisted=false,mirrorVersion=0
const lastCamera=new He()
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
 // Repeated views already have an opaque framebuffer on the main thread.
 // Keep the stationary cache local instead of transferring it every frame.
 const split=lanes.length>0&&lanes.every(lane=>lane.ready)&&!lastCamera.equals(ei)
 lastCamera.copy(ei)
 if(splitLast&&!split)new Uint8Array(n.buffer,1048588,1)[0]=0
 splitLast=split
 return split
}
const workerCount=(navigator.hardwareConcurrency||2)>=4?2:1
function shutdown(){
 if(flight?.resume)requestAnimationFrame(flight.resume)
 if(flight)clearTimeout(flight.timer)
 flight=null
 for(const lane of lanes)lane.worker.terminate()
 lanes=[];sent=0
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
  const split=workerCount===2?(y?[0,.44,.68,1]:[0,.57,.80,1]):(y?[0,.56,1]:[0,.70,1])
  for(let index=0;index<workerCount;index++){
   const worker=new Worker(url),lane={worker,ready:false,lo:Math.round(split[index+1]*h),hi:Math.round(split[index+2]*h),mirror:-1,buffer:null}
   lanes.push(lane)
   worker.onerror=event=>{event.preventDefault();if(lanes.includes(lane))disableWorkers()}
   worker.onmessageerror=()=>{if(lanes.includes(lane))disableWorkers()}
   worker.onmessage=({data})=>{
    if(!lanes.includes(lane))return
    if(data.ready){lane.ready=true;return}
    if(!flight)return
    lane.buffer=data.result
    new Uint8Array(n.buffer,t.pixels()+lane.lo*w*4,lane.buffer.byteLength).set(new Uint8Array(lane.buffer))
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
function queueModel(mesh,matrix,bounds,geo,texture){
 const mat=mesh.material,color=mat.color
 let pose=null
 if(mesh.isSkinnedMesh)pose=currentPose(mesh)
 record.push({geo,texture,matrix:matrix.elements.slice(),pose,flags:K(mat),alpha:mat.opacity,
   red:color.r,green:color.g,blue:color.b,radius:bounds?.radius||0,
   x:bounds?.center.x,y:bounds?.center.y,z:bounds?.center.z})
}
function distribute(session,gun,w,h,shine){
 const job={w,h,shine,camera:f,world:d,bones:g,projection:ei.elements,gunProjection:gun.camera.projectionMatrix.elements,objects:[],shadows:[],hands:[]}
 record=job.objects
 if(session.lot){
  for(const door of E){door.updateMatrixWorld(true);pe(door)}
 }else{
  H(session,false)
  for(const obj of session.effects)pe(obj)
  if(session.impacts.count)Se(session.impacts)
  record=job.shadows;Se(session.shadowBatch)
 }
 record=job.hands
 gun.scene.updateMatrixWorld(true);pe(gun.scene)
 record=null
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
 drawBand(t,job,0,lanes[0].lo)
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
