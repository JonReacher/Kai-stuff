import {edit} from '../laptop/edit.mjs'

// Share the white-hot jet texture and its softer, broad halo. Both use
// additive, depth-tested planes so the CPU renderer can draw them too.
function muzzleFlash(bloom=false) {
  if(!muzzleFlash.map){
    const image=document.createElement('canvas')
    image.width=image.height=512
    const ctx=image.getContext('2d')
    ctx.scale(2,2)
    ctx.translate(128,128)
    ctx.globalCompositeOperation='lighter'
    function glow(x,y,width,height,colors) {
      ctx.save()
      ctx.translate(x,y)
      ctx.scale(width,height)
      const gradient=ctx.createRadialGradient(0,0,0,0,0,1)
      for(const [at,color] of colors)gradient.addColorStop(at,color)
      ctx.fillStyle=gradient
      ctx.fillRect(-1,-1,2,2)
      ctx.restore()
    }
    glow(0,0,128,128,[[0,'#fff2c4'],[.27,'#ffbb55c0'],[.58,'#ff903644'],[1,'#ff681000']])
    const halo=document.createElement('canvas')
    halo.width=halo.height=128
    halo.getContext('2d').drawImage(image,0,0,128,128)
    muzzleFlash.bloom=new Jc(halo)
    muzzleFlash.bloom.colorSpace=Ut
    // Overlap a few uneven plumes around the bore. Local variation stays
    // independent of the simulation's random number stream.
    let seed=107
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
    for(let i=0;i<7;i++){
      ctx.rotate(.56+rand()*.71)
      const length=44+rand()*72,width=rand()*7+5
      glow(length*.4,0,length*.59,width,[[0,'#fffccd'],[.4,'#ffb535b8'],[1,'#ff771700']])
      for(let j=0;j<24;j++){
        const t=rand()
        const size=width*(1-t*.74)
        glow(t*length,(rand()-.5)*size*2.7,rand()*size+3,size*.48,
          [[0,'#ffe7a19e'],[1,'#ff880000']])
      }
    }
    glow(0,0,36,36,[[0,'#ffffff'],[.42,'#fffef7'],[1,'#ffda6000']])
    muzzleFlash.map=new Jc(image)
    muzzleFlash.map.colorSpace=Ut
  }
  const mesh=new pt(new Rn(1,1),new Mt({map:bloom?muzzleFlash.bloom:muzzleFlash.map,transparent:true,
    blending:Vi,depthWrite:false,toneMapped:false,fog:false}))
  mesh.visible=false
  return mesh
}

// Project the muzzle onto a plane just inside the viewmodel lens. Its
// soft spill lights the hands and sights even without dynamic CPU lights.
export function muzzleBloom(bloom,flare,suppressed) {
  bloom.visible=flare.visible&&!suppressed
  if(!bloom.visible)return
  flare.getWorldPosition(bloom.position)
  const ratio=.02/-bloom.position.z
  bloom.position.multiplyScalar(ratio)
  bloom.scale.setScalar(flare.scale.x*ratio*1.48)
  bloom.material.opacity=.36*flare.material.opacity
}

const flashDuration=.086

export function muzzlePulse(mesh,light,age,diameter,power,angle,eye) {
  const intensity=Math.max(0,Math.min(1,(flashDuration-age)/.052))
  light.intensity=power*intensity
  mesh.visible=intensity>0
  if(!mesh.visible)return
  mesh.material.opacity=intensity
  mesh.scale.setScalar(diameter*(.65+.35*intensity))
  if(eye){
    mesh.lookAt(eye)
    mesh.rotateZ(angle)
    mesh.updateMatrixWorld()
  }else mesh.rotation.z=angle
}

export function patchFlash(source) {
  const {replace,finish}=edit(source)
  const actor='class Z0{constructor('
  replace(actor,[muzzleFlash,muzzleBloom,'const flashDuration='+flashDuration+';',muzzlePulse,actor].join('\n'))
  replace('t.flashTime=.062,this.heard=', 't.flashTime=flashDuration,this.heard=')
  replace('this.flash=new pt(new nr(.17),new Mt({color:16763991}))','this.flash=muzzleFlash()')
  replace('this.fireLight=new jc(16751176,0,3)','this.fireLight=new jc(0xffbf74,0,6)')
  replace('this.fireLight.intensity=this.flash.visible?2.3:0','this.fireLight.intensity=0')
  // Face the viewer after the actor's weapon pose and parent transforms
  // are final. The world depth buffer still hides a muzzle behind cover.
  replace('function dr(){const offset=projectAim',`function dr(){
    const enemy=De.enemy
    if(enemy?.flash.visible)muzzlePulse(enemy.flash,enemy.fireLight,De.timer-De.heard.time,
      enemy.gun.userData.short?2.5:3.2,170,De.heard.time*13,De.camera.position)
    const offset=projectAim`)
  return finish()
}
