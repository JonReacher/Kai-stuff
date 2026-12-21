import * as THREE from 'three'

// Layer 2 contains only fixed, opaque surfaces inside the shop. When the
// officer holds still, restore their color AND depth. People, the door,
// muzzle flashes, raycasts, pickup state and bullet marks remain live.
export function interiorCache(scene,root) {
  let count=0
  for (const mesh of root.children) {
    if (!mesh.isMesh || mesh.material.transparent) continue
    mesh.geometry.computeBoundingBox()
    const {min,max}=mesh.geometry.boundingBox
    if (max.z > -14.32 || min.x < -1.55 || max.x > 10.5) continue
    mesh.layers.set(2)
    count++
  }
  if (!count) return null
  const target=new THREE.WebGLRenderTarget(1,1,{
    colorSpace: THREE.SRGBColorSpace,
    depthTexture: new THREE.DepthTexture(1,1,THREE.UnsignedIntType),
    minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter,
  })
  const restore = new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
    uniforms:{ colorMap:{value:target.texture}, depths:{value:target.depthTexture} },
    vertexShader:`
      varying vec2 coords;
      void main() { coords=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader:`
      varying vec2 coords;
      uniform sampler2D colorMap;
      uniform sampler2D depths;
      void main() {
        float depth=texture2D(depths,coords).r;
        if (depth>=1.) discard;
        gl_FragDepth=depth;
        gl_FragColor=texture2D(colorMap,coords);
        #include <colorspace_fragment>
      }`,
  }))
  restore.renderOrder=-100
  restore.frustumCulled=false
  restore.visible=false
  scene.add(restore)
  const position=new THREE.Vector3(), orientation=new THREE.Quaternion()
  const previous=new THREE.Matrix4()
  let still=0
  return (renderer,camera,allow) => {
    const {width,height}=renderer.domElement
    const stationary = allow && camera.position.z < -14.4 &&
      position.equals(camera.position) && orientation.equals(camera.quaternion) &&
      previous.equals(camera.projectionMatrix) && width===target.width && height===target.height
    if (!stationary) {
      still=0
      if (allow && camera.position.z < -14.4) {
        position.copy(camera.position)
        orientation.copy(camera.quaternion)
        previous.copy(camera.projectionMatrix)
        target.setSize(width,height)
      }
    } else still++
    if (still<3) return renderer.render(scene,camera)
    const mask=camera.layers.mask
    try {
      if (still===3) {
        camera.layers.set(2)
        renderer.setRenderTarget(target)
        renderer.render(scene,camera)
        renderer.setRenderTarget(null)
      }
      camera.layers.mask=mask
      camera.layers.disable(2)
      restore.visible=true
      renderer.render(scene,camera)
    } finally {
      restore.visible=false
      camera.layers.mask=mask
      renderer.setRenderTarget(null)
    }
  }
}
