import {edit} from './edit.mjs'

// Additions to smooth/parallel.js. Work on the verified release module, keeping
// the original SIMD rasterizer, texture data and visibility rules intact.
export function patchCPU(source) {
  const {replace, finish} = edit(source)

  // Every worker has a private copy of the scene. A dual-core laptop can
  // use both physical cores without a third copy of all textures and meshes.
  // Keep a helper down to Auto's smallest step (704 × 396), even on re-entry.
  replace('const workerCount=cores>=5?3:cores>=4?2:1', 'let adaptivePixels=0')
  replace("typeof Worker==='undefined'||w*h<700000||",
    "typeof Worker==='undefined'||w*h<(adaptivePixels?250000:700000)||h<64||")
  replace('const split=workerCount===3?', `const workerCount=adaptivePixels&&(cores<=4||(navigator.deviceMemory||8)<=4)?1:
     cores>=5?3:cores>=4?2:1
  const split=workerCount===3?`)

  // Reserve the largest adaptive frame once. The static data and framebuffer
  // offsets sent to the workers then stay valid through scale changes.
  replace('se(N*ne),ei.multiplyMatrices', 'se(Math.max(N*ne,adaptivePixels)),ei.multiplyMatrices')
  replace('setDrawingBufferSize(O,Y,P){shutdown();i.width=Math.max(1,Math.floor(O*P)),i.height=Math.max(1,Math.floor(Y*P))}',
    `setDrawingBufferSize(width,height,scale,maxPixels=0){
   const w=Math.max(1,Math.floor(width*scale)),h=Math.max(1,Math.floor(height*scale))
   const reuse=maxPixels&&maxPixels===adaptivePixels&&Math.max(maxPixels,w*h)<=v
   adaptivePixels=maxPixels
   if(flight||!reuse||h<64){
    shutdown()
   }else if(w!==i.width||h!==i.height){
    // A different row stride invalidates all per-band caches. Each worker's
    // begin() already checks width and height as well as camera and lighting.
    for(const lane of lanes){
     lane.lo=Math.round(lane.lo*h/i.height)
     lane.hi=Math.round(lane.hi*h/i.height)
    }
    mainMs=0
    I=-1e6
   }else return
   i.width=w;i.height=h
  }`)
  // A worker result belongs to the current job, not the original viewport.
  replace('new Uint8Array(n.buffer,t.pixels()+lane.lo*w*4,(lane.hi-lane.lo)*w*4).set(new Uint8Array(lane.buffer,0,(lane.hi-lane.lo)*w*4))',
    `const stride=flight.job.w*4,length=(lane.hi-lane.lo)*stride
    new Uint8Array(n.buffer,t.pixels()+lane.lo*stride,length).set(new Uint8Array(lane.buffer,0,length))`)

  // Structured cloning a typed subarray copies its entire backing buffer,
  // even on frames with only the player's hands. Transfer each worker's
  // command buffer back with its pixels, and refill just the active prefix.
  replace('self.postMessage({result,elapsed:performance.now()-startTime},[result])',
    `const packet=job.commands.buffer
  self.postMessage({result,packet,elapsed:performance.now()-startTime},[result,packet])`)
  replace('lane.ms=data.elapsed;lane.buffer=data.result',
    'lane.ms=data.elapsed;lane.buffer=data.result;lane.packet=data.packet')
  replace('lane.worker.postMessage({job,lo,hi,extra,offset:sent,mirror,buffer,size:n.buffer.byteLength},buffer?[buffer]:[])',
    `const packet=lane.packet?.byteLength>=job.commands.byteLength?lane.packet:new ArrayBuffer(floats.byteLength)
   const commands=new Float32Array(packet,0,used)
   commands.set(job.commands)
   lane.worker.postMessage({job:{...job,commands},lo,hi,extra,offset:sent,mirror,buffer,size:n.buffer.byteLength},
                           buffer?[packet,buffer]:[packet])
   lane.packet=null`)
  return finish()
}
