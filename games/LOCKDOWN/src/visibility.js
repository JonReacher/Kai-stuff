import * as T from 'three'

// Compact the original instance lists against the camera. The floor pass
// needs the union with the same bounds reflected in the y=0 plane.
export function visibility(scene,reflects){
 const batches=[],view=new T.Matrix4(),last=new T.Matrix4(),frustum=new T.Frustum()
 let reflected=false,dirty=true
 for(const m of scene.children){
  if(!m.isInstancedMesh||m.count<3)continue
  const matrices=m.instanceMatrix.array.slice(),colors=m.instanceColor?.array.slice(),n=m.count
  const bounds=new Float32Array(n*6),matrix=new T.Matrix4(),box=new T.Box3()
  if(!m.geometry.boundingBox)m.geometry.computeBoundingBox()
  for(let i=0;i<n;i++){
   matrix.fromArray(matrices,i*16)
   box.copy(m.geometry.boundingBox).applyMatrix4(matrix)
   box.min.toArray(bounds,i*6);box.max.toArray(bounds,i*6+3)
  }
  m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.instanceColor?.setUsage(T.DynamicDrawUsage)
  batches.push({m,n,bounds,matrices,colors,previous:new Int32Array(n).fill(-1)})
 }
 function seen(b,k,flip){
  for(const plane of frustum.planes){
   const {x,y,z}=plane.normal
   const d=x*b[k+(x>0?3:0)]+y*flip*b[k+(y*flip>0?4:1)]+z*b[k+(z>0?5:2)]+plane.constant
   if(d<-.01)return false
  }
  return true
 }
 scene.onBeforeRender=(r,s,camera)=>{
  if(camera===reflects?.camera)return
  const mirror=!!reflects?.material.uniforms.shine.value
  view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  if(!dirty&&view.equals(last)&&reflected===mirror)return
  dirty=false;last.copy(view);reflected=mirror
  frustum.setFromProjectionMatrix(view)
  for(const {m,n,bounds,matrices,colors,previous} of batches){
   let count=0,changed=false
   for(let i=0;i<n;i++){
    if(!seen(bounds,i*6,1)&&(!mirror||!seen(bounds,i*6,-1)))continue
    if(previous[count]!==i){
     previous[count]=i;changed=true
     const at=count*16,src=i*16
     for(let j=0;j<16;j++)m.instanceMatrix.array[at+j]=matrices[src+j]
     if(colors)for(let j=0;j<3;j++)m.instanceColor.array[count*3+j]=colors[i*3+j]
    }
    count++
   }
   m.count=count;m.visible=count>0
   if(changed){
    m.instanceMatrix.needsUpdate=true
    if(colors)m.instanceColor.needsUpdate=true
   }
  }
 }
}
