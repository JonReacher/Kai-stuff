import {edit} from '../laptop/edit.mjs'
import {patchBarricade} from './mission.mjs'

// The restaurant uses the independent scene lifecycle of the parking lot.
async function visitRestaurant(session,renderer,epoch) {
  const room=session.barricade
  if(room){
    room.id=Mc(Object.keys(fA.meshes).filter(id=>/^[MF]\d+$/.test(id)&&!['M17','F18'].includes(id)))
    room.gun=session.nextGun
    room.ammo=ts[room.gun][4]
  }
  await rr(renderer,'restaurant',room)
  if(epoch!==kt)return
  const lot=await restaurantScene(renderer.cpu,room)
  if(epoch!==kt){lot.dispose();return}
  session.lot=lot
  lot.restaurant=true
  lot.space=restaurantSpace(lot,Su,room)
  lot.scene.add(session.impacts)
  Object.assign(session.p,lot.space.spawn)
  session.move(.01,{})
  if(room)startBarricade(session)
}

function restaurantTick(session,dt,input) {
  session.move(dt,input)
  const space=session.lot.space,p=session.p
  const action=space.update(p,dt,!!input.KeyF)
  if(input.KeyF&&!space.lastUse&&space.near(p))session.sound.click()
  space.lastUse=!!input.KeyF
  session.prompt=action || (p.loading?'Reloading':p.mag?'':p.reserve?'[R]  Reload':'Out of ammunition')
}

function restaurantPlan(ctx,space,p) {
  const {minX,maxX,minZ,maxZ}=space.bounds
  const scale=Math.min(690/(maxX-minX),510/(maxZ-minZ))
  ctx.save()
  ctx.translate(380,285)
  ctx.scale(scale,scale)
  ctx.translate(-(maxX+minX)/2,-(maxZ+minZ)/2)
  space.drawMap(ctx)
  ctx.translate(p.x,p.z)
  ctx.rotate(-p.yaw)
  ctx.fillStyle='#fff'
  ctx.strokeStyle='#101d2a'
  ctx.lineWidth=2/scale
  ctx.beginPath()
  ctx.moveTo(0,-15/scale)
  ctx.lineTo(10/scale,9/scale)
  ctx.lineTo(0,5/scale)
  ctx.lineTo(-10/scale,9/scale)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  ctx.restore()
}

export function patchRestaurant(source) {
  const {replace,finish}=edit(source)
  const name='McDonald’s'
  const row=['restaurant',name,'Explore the restaurant and test the doors',name,'Explora el restaurante y prueba las puertas']
  replace('de impactos y caídas"]],Ss=', 'de impactos y caídas"],'+JSON.stringify(row)+'],Ss=')
  replace('case"entry":return e.lot?', 'case"restaurant":return e.timer<8&&!e.prompt?"Use "+(i?"USE":r)+" at a door. Windows block movement but let shots through.":"";case"entry":return e.lot?')
  replace('function sc(A,e,t,n){','function sc(A,e,t,n){if(e==="restaurant")return A==="hands"||A==="eq_glock-17"||A==="eq_ammo_9mm"||!!t&&(A===t.id||A==="eq_"+t.gun||A==="eq_ammo_"+t.ammo);')
  const start='async function Qh(A,e,lesson,plan){'
  replace(start,[visitRestaurant,restaurantTick,restaurantPlan,start].join('\n'))
  replace('Ye("features").hidden=!n,De.lot)Ye("loadText")',
    'Ye("features").hidden=!n,n?.id==="restaurant"){Ye("loadText").textContent=n.name+"…";await visitRestaurant(De,et,t)}else if(De.lot)Ye("loadText")')
  replace('if(A.zone==="lot")await rr(et,"lot");', 'if(A.zone==="lot"){await rr(et,De.lot?.restaurant?"restaurant":"lot",De.barricade);if(De.lot?.restaurant)await De.lot.reupload(et)}')
  replace('leaveLot(){this.lot?.dispose()', `leaveLot(){
    if(this.lot?.restaurant){
      this.scene.add(this.impacts,this.shadowBatch)
      if(this.enemy&&Hi.has(this.enemy.id))ph(this.enemy.id)
      this.lot.dynamics?.clear()
    }
    this.lot?.dispose()`)
  replace('this.outside(e,t);if(this.lot)incidentReplay.record(this);return',
    'if(this.lot.restaurant){restaurantTick(this,e,t);return}this.outside(e,t);if(this.lot)incidentReplay.record(this);return')
  replace('canDirect(){return !!this.post', 'canDirect(){if(this.lot?.restaurant)return !!this.post||this.space.near(this.p)||!!this.focus();return !!this.post')
  replace('fn("use",De.lot?"OPEN":"CALL")','fn("use",De.lot?.restaurant?"USE":De.lot?"OPEN":"CALL")')
  replace('const s=Zt.name("use",$e.using),r=Zt.name(', 'const s=De.lot?.restaurant&&dA&&!$e.using?"USE":Zt.name("use",$e.using),r=Zt.name(')
  replace('this.sound.shot(),this.lot)return;', 'this.sound.shot(),this.lot&&!this.lot.restaurant)return;')
  replace('else if(r<130){const a=this.impacts', 'else if(r<130&&!(this.lot?.restaurant&&this.space.hitDoor)){const a=this.impacts')
  replace('this.enemy.alert=5,(o||ut(e,this.enemy)<26)', 'if(!this.enemy)return;this.enemy.alert=5,(o||ut(e,this.enemy)<26)')
  // Keep bullet marks in the original, bounded pool on both CPU paths.
  replace('if(session.lot)job.objects=used', 'if(session.lot?.restaurant&&session.impacts.count)Se(session.impacts)\n if(session.lot)job.objects=used\n if(session.barricade)Se(session.shadowBatch)')
  replace('O.impacts.count&&Se(O.impacts)}t.finish(),O.lot||Se(O.shadowBatch)', 'O.impacts.count&&Se(O.impacts)}if(O.lot?.restaurant&&O.impacts.count)Se(O.impacts);t.finish(),(!O.lot||O.barricade)&&Se(O.shadowBatch)')
  replace('Hs("Westbridge Mall","Tactical map")','Hs(De.lot?.restaurant?"McDonald’s":"Westbridge Mall","Tactical map")')
  replace('function yh(A){QA.querySelector(".hint").textContent="▲ Officer',
    'function yh(A){QA.querySelector(".hint").textContent=De.lot?.restaurant?"▲ Officer    •    Use "+(!A&&dA?"USE":Zt.name("use",A))+" to open and close doors.":"▲ Officer')
  replace('De.lot){A.save(),A.translate(380,315)', 'De.lot){if(De.lot.restaurant)return restaurantPlan(A,De.space,e);A.save(),A.translate(380,315)')
  patchBarricade({replace})
  return finish()
}
