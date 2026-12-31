import {patchFinishes} from './finishes.mjs'
import {patchMall} from './mall.mjs'
import {edit} from '../laptop/edit.mjs'
import {updateBeam,beamMaterials,lightBand} from './beam.mjs'
import {weaponBounds} from './bands.mjs'

export function patchGraphics(source){
  const hooks=edit(source)
  patchMall(hooks)
  patchFinishes(hooks)
  const {replace,finish}=hooks
  const init='const aimVector=Te();'
  replace(init,[updateBeam,beamMaterials,lightBand,weaponBounds,
    'const gunBeam={value:new Float32Array(4)};',init].join('\n'))
  replace('placeReticle(offset);','placeReticle(offset);updateBeam(gunBeam.value,playerKit,De,et.domElement);')
  replace('const renderer=et,scene=De.activeScene\n const models={',
    'const renderer=et,scene=De.activeScene\n beamMaterials(scene,!!playerKit.light,gunBeam)\n const models={')
  replace('t.weapon(x(f,P.camera.projectionMatrix.elements))',
    'lightBand(t,gunBeam.value,N,ne,0,ne),t.weapon(x(f,P.camera.projectionMatrix.elements))')
  replace('new Blob([drawBand.toString()', "new Blob([lightBand.toString(),'\\n',drawBand.toString()")
  replace('draw(job.shadows)\n heap.set(gunProjection',
    'draw(job.shadows)\n lightBand(api,job.beam,w,h,lo,hi)\n heap.set(gunProjection')
  replace('const job={boxData,w,h,shine,camera:f,',
    'const job={boxData,w,h,shine,beam:gunBeam.value[3]?gunBeam.value:null,camera:f,')

  replace('function queueModel(mesh,matrix,bounds,geo,texture){',
    'let weaponHalf=0,weaponFocal=0\nfunction queueModel(mesh,matrix,bounds,geo,texture){')
  replace('floats.set(matrix.elements,at+12)',
    'if(weaponFocal&&!pose)weaponBounds(floats,at,mesh.geometry,matrix,weaponHalf,weaponFocal)\n floats.set(matrix.elements,at+12)')
  replace('gun.scene.updateMatrixWorld(true);pe(gun.scene)',`
 weaponHalf=h*.5
 weaponFocal=weaponHalf*job.gunProjection[5]
 gun.scene.updateMatrixWorld(true);pe(gun.scene)
 weaponFocal=0`)
  replace('if(commands[at+8]&&!api.visible(',`if(commands[at+8]<0){
    if(commands[at+9]>=hi||commands[at+10]<=lo)continue
   }else if(commands[at+8]&&!api.visible(`)
  return finish()
}
