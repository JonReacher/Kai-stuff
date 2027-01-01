// Both renderers use the same cone in camera space. A four-component vector
// holds its centre in drawing-buffer pixels (bottom up), radius and intensity.
// No extra camera, shadow map or scene traversal per frame.
export function updateBeam(beam,kit,session,canvas){
  beam[3]=0
  if(!kit.light)return
  const {p,camera,freeAim}=session
  const flood=kit.light==='flood'
  const half=canvas.height*.5
  beam[0]=canvas.width*.5+freeAim.x*half
  beam[1]=half*(1+freeAim.y)
  beam[2]=half*camera.projectionMatrix.elements[5]*(flood?.36:.19)
  beam[3]=p.loading||p.aid?.active?0:Math.max(0,1-1.7*p.run)*(flood?.86:1.44)
}

// Preserve the lighting, instancing, depth and color transforms of each
// existing material. Restore the original program on unequip. The separate
// first-person scene never receives the beam.
export function beamMaterials(scene,enabled,uniform){
  const changed=beamMaterials.changed??=new WeakMap()
  scene.traverse(obj=>{
    if(!obj.isMesh||obj.userData.sky||obj.userData.parkingSky)return
    const mat=obj.material
    if(!mat||mat.transparent||mat.userData?.sky||Array.isArray(mat))return
    if(changed.has(mat)===enabled)return
    if(enabled){
      const previous=mat.onBeforeCompile,key=mat.customProgramCacheKey
      const variant=key.call(mat)+'-beam'
      changed.set(mat,{previous,key})
      mat.customProgramCacheKey=()=>variant
      mat.onBeforeCompile=function(shader,renderer){
        previous.call(this,shader,renderer)
        shader.uniforms.weaponBeam=uniform
        shader.fragmentShader='uniform vec4 weaponBeam;\n'+shader.fragmentShader.replace(
          '#include <tonemapping_fragment>', `
            vec2 beamUV=(gl_FragCoord.xy-weaponBeam.xy)/max(1.,weaponBeam.z);
            float cone=max(0.,1.-dot(beamUV,beamUV));
            float invZ2=gl_FragCoord.w*gl_FragCoord.w;
            float beamPower=weaponBeam.w*cone*cone*invZ2/(invZ2+.008);
            gl_FragColor.rgb+=beamPower*(gl_FragColor.rgb*vec3(.9,1.,1.06)+vec3(.016,.021,.024));
            #include <tonemapping_fragment>
          `)
      }
    }else{
      const {previous,key}=changed.get(mat)
      mat.onBeforeCompile=previous
      mat.customProgramCacheKey=key
      if(mat.uniforms)delete mat.uniforms.weaponBeam
      changed.delete(mat)
    }
    mat.needsUpdate=true
  })
}

// The pinned Smooth rasterizer exposes pixels() and stores its current
// reciprocal-depth pointer at 1845288 (the pointer cleared by weapon()).
// Run after the cached world has been restored and before drawing hands.
// Restrict the sRGB pass to the intersection of this band and the cone.
export function lightBand(api,beam,w,h,lo,hi){
  if(!beam?.[3])return
  const buffer=api.memory.buffer
  const ptr=new Uint32Array(buffer,1845288,1)[0]
  const depth=new Float32Array(buffer,ptr,w*h)
  const pixels=new Uint8ClampedArray(buffer,api.pixels(),w*h*4)
  const cx=beam[0]-.5,cy=h-beam[1]-.5,r=beam[2],scale=1/(r*r)
  const x0=Math.max(0,Math.floor(cx-r)),x1=Math.min(w,Math.ceil(cx+r))
  const y0=Math.max(lo,Math.floor(cy-r)),y1=Math.min(hi,Math.ceil(cy+r))
  for(let y=y0;y<y1;y++){
    const row=1-(y-cy)*(y-cy)*scale
    for(let x=x0,i=y*w+x0;x<x1;x++,i++){
      const cone=row-(x-cx)*(x-cx)*scale
      if(cone<=0||depth[i]<=0)continue
      const q=depth[i]*depth[i]
      const strength=beam[3]*cone*cone*q/(q+.008)
      const j=i*4
      pixels[j]+=strength*(pixels[j]*.34+10)
      pixels[j+1]+=strength*(pixels[j+1]*.37+12)
      pixels[j+2]+=strength*(pixels[j+2]*.39+14)
    }
  }
}
