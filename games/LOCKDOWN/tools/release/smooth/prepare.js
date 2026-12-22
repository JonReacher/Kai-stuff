// Link materials during the existing loading screen, including ones first
// encountered on a turn, during a shot or when a magazine is ejected.
// Do not compile the invisible, hit-test-only copies of the crowd.
async function prepareFrames(){
 if(et.cpu)return
 const renderer=et,scene=De.activeScene
 const models={
  traverseVisible(){},
  traverse(fn){
   scene.traverse(obj=>{
    if(obj.isSkinnedMesh&&!obj.geometry.attributes.outfit)return
    fn(obj)
   })
  }
 }
 if(!renderer.extensions.has('KHR_parallel_shader_compile')){
  renderer.compile(models,uA,scene);renderer.compile(RA.scene,RA.camera)
  return
 }
 await Promise.all([renderer.compileAsync(models,uA,scene),renderer.compileAsync(RA.scene,RA.camera)])
}
