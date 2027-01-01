import {edit} from '../laptop/edit.mjs'

// One shared texture, with a white core, irregular jets and a softer
// amber fringe. Additive, depth-tested planes work on both renderers.
function muzzleFlash() {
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
    glow(0,0,128,128,[[0,'#ffda9c'],[.24,'#ffab4ca1'],[.52,'#ff8d342e'],[1,'#ff681000']])
    // Overlap a few uneven plumes around the bore. Local variation stays
    // independent of the simulation's random number stream.
    let seed=107
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
    for(let i=0;i<7;i++){
      ctx.rotate(.56+rand()*.71)
      const length=44+rand()*72,width=rand()*6+4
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
  const mesh=new pt(new Rn(1,1),new Mt({map:muzzleFlash.map,transparent:true,
    blending:Vi,depthWrite:false,toneMapped:false,fog:false}))
  mesh.visible=false
  return mesh
}

export function muzzlePulse(mesh,light,age,diameter,power,angle,eye) {
  const intensity=Math.max(0,Math.min(1,(.062-age)/.043))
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
  replace(actor,[muzzleFlash,muzzlePulse,actor].join('\n'))
  replace('this.flash=new pt(new nr(.17),new Mt({color:16763991}))','this.flash=muzzleFlash()')
  replace('this.fireLight=new jc(16751176,0,3)','this.fireLight=new jc(0xffbf74,0,4.5)')
  replace('this.fireLight.intensity=this.flash.visible?2.3:0','this.fireLight.intensity=0')
  // Face the viewer after the actor's weapon pose and parent transforms
  // are final. The world depth buffer still hides a muzzle behind cover.
  replace('function dr(){const offset=projectAim',`function dr(){
    const enemy=De.enemy
    if(enemy?.flash.visible)muzzlePulse(enemy.flash,enemy.fireLight,De.timer-De.heard.time,
      enemy.gun.userData.short?2.2:2.85,85,De.heard.time*13,De.camera.position)
    const offset=projectAim`)
  return finish()
}
