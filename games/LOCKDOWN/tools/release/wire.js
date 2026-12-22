function parallelCPU(html,parallel,wasm){
 function change(from,to){
  if(html.split(from).length!==2)throw Error('Expected one match for '+from.slice(0,80))
  html=html.replace(from,()=>to)
 }
 const prev=html.match(/data:application\/wasm;base64,([A-Za-z0-9+/=]+)/)
 change(prev[1],wasm)
 change('{instance:e}=await WebAssembly.instantiate(A),t=e.exports','{instance:e,module:compiled}=await WebAssembly.instantiate(A),t=e.exports')
 change('function R(){l=t.__heap_base.value',parallel+'\nfunction R(){shutdown();l=t.__heap_base.value')
 change('function ce(O,Y=O.matrixWorld){const P=O.material,N=P.color,ne=Z(O.geometry),de=k(P.map);',
        'function ce(O,Y=O.matrixWorld,bounds){const P=O.material,N=P.color,ne=Z(O.geometry),de=k(P.map);if(record)return queueModel(O,Y,bounds,ne,de);')
 change('O.skeleton.update(),x(g,O.skeleton.boneMatrices)','x(g,currentPose(O))')
 change('function ie(O,Y,P){h!==O.activeScene&&J(O);','function ie(O,Y,P){frameId++;h!==O.activeScene&&J(O);')
 change('t.visible(N,ne,de,Ri.radius)&&ce(P.model)','(record||t.visible(N,ne,de,Ri.radius))&&ce(P.model,P.model.matrixWorld,Ri)')
 change('t.begin(ye,Ge,x(f,ei.elements),1,0)','t.band(0,Ge),mirrorVersion++,t.begin(ye,Ge,x(f,ei.elements),1,0)')
 change('if(t.begin(N,ne,x(f,ei.elements),0,+!!de),O.lot)','if(canSplit())return distribute(O,P,N,ne,+!!de);t.band(0,ne);if(t.begin(N,ne,x(f,ei.elements),0,+!!de),O.lot)')
 change('(!p||u!==n.buffer||p.width!==N||p.height!==ne)&&(u=n.buffer,p=new ImageData(new Uint8ClampedArray(u,t.pixels(),N*ne*4),N,ne)),s.putImageData(p,0,0),C++}return{cpu:!0,domElement:i,reset:R,upload:k,render:ie,setDrawingBufferSize(O,Y,P){i.width=', 'present(),spinUp(N,ne)}return{cpu:!0,domElement:i,reset:R,upload:k,render:ie,shutdown,afterFrame(fn){flight.resume=fn},get busy(){return !!flight},setDrawingBufferSize(O,Y,P){shutdown();i.width=')
 change('function lr(){kt++,De?.release()','function lr(){et?.shutdown?.();kt++,De?.release()')
 change('async function gE(){et&&(De.release()', 'async function gE(){et?.shutdown?.();et&&(De.release()')
 // An animation callback arriving during a render should sample the pad
 // once the result is ready, without consuming button presses prematurely.
 change('function Fh(){requestAnimationFrame(Fh);','function Fh(){if(We==="play"&&et?.busy){et.afterFrame(Fh);return}requestAnimationFrame(Fh);')
 return html
}
