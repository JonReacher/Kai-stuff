// Keep armor on the animated chest bone through the fall. The software
// renderer draws the vest separately from the skinned character.
function gymVest(actor){
  const gear=new In(),vest=actor.vest
  const panel=(x,y,z,w,h,d,color)=>{
    const m=new pt(new Fn(w,h,d),new Jn({color}))
    m.position.set(x,y,z)
    gear.add(m)
    return m
  }
  panel(0,-.08,0,.44,.43,.345,vest?0x772720:0x202c31)
  for(const k of [-1,1]){
    panel(.153*k,.136,0,.074,.14,.287,0x24292a)
    panel(0,-.06,.18*k,.38,.345,.043,vest?0xb93620:0x3e4a48)
    for(let j=-1;j<=1;j++){
      if(vest)panel(j*.123,-.05,.214*k,.089,.274,.064,0x202125)
      else panel(0,-.072+j*.083,.207*k,.35,.032,.024,0x21282a)
    }
    if(vest){
      for(const y of [-.135,.044])panel(0,y,.253*k,.385,.027,.018,0xffb12c)
      panel(.11,.105,.253*k,.065,.043,.018,0xff2610)
    }
  }
  gear.matrixAutoUpdate=false
  actor.root.add(gear)
  actor.gear=gear
  actor.syncGear=()=>{
    gear.matrix.copy(actor.root.matrixWorld).invert().multiply(actor.j.Spine2.matrixWorld)
    gear.updateMatrixWorld(true)
  }
}

// Range and hard cover apply to everyone, including other suspects.
export function gymBlastDamage(space,origin,target){
  const distance=Math.hypot(origin.x-target.x,origin.z-target.z)
  if(distance>=8.5||!space.clear(origin,target,1.13,target.head??1.1))return 0
  return Math.round(Math.min(150,(8.5-distance)*24))
}

export function gymReportTarget(space,p){
  return space.casualties.find(a=>!a.reported&&Math.hypot(a.x-p.x,a.z-p.z)<2.35&&space.clear(p,a,p.head,.29))
}

export function gymMission(){
  const ids=['M7','M14','M39','M4','M6','M8','M11','M30','F5','F8','F11','F14']
  const room={gym:true,ids:[...ids,'eq_usp','eq_usp_v2','eq_mac10','eq_m4a1','eq_m1897',
    'eq_ammo_556','eq_ammo_12gauge'],threats:[],reports:0,start,tick,stop,detonate,draw,dispose}
  const threats=room.threats
  let lastUse=false,blast,light,flash,smoke,remaining
  function start(s){
    const {lot,space}=s
    const roster=gymRoster(space)
    // A shut single-entry suite cannot be seen from the hallway. Avoid
    // skinning an entire wing every frame. The court has multiple exits.
    for(const zone of space.rooms){
      if(['court','hall','lobby'].includes(zone.type))continue
      zone.door=space.doors.find(d=>d.label===zone.name)
    }
    lot.dynamics=new In()
    light=new jc(0xffbc6a,0,8)
    lot.scene.add(lot.dynamics,s.shadowBatch,light)
    flash=muzzleFlash()
    smoke=muzzleFlash(true)
    smoke.material.blending=1
    smoke.material.color.setHex(0x443f38)
    lot.dynamics.add(flash,smoke)
    const place=(id,pos,gun)=>{
      const a=new Z0(id,pos.x,pos.z,gun?'subject':'civilian',lot.dynamics,gun)
      s.actors.push(a)
      a.yaw=Math.random()*Math.PI*2
      a.room=pos.room
      a.animate(.02,true)
      a.root.updateMatrixWorld(true)
      return a
    }
    for(const pos of roster.threats){
      const a=place(pos.vest?'M14':Mc(ids.slice(0,8)),pos,pos.gun)
      armSuspect(s,a)
      a.ambientWait=Infinity
      a.armored=pos.armored
      a.vest=pos.vest
      a.hp=a.armored?120:100
      a.root.remove(a.fireLight)
      a.patrol=Nt(.4,3)
      if(a.armored||a.vest){gymVest(a);a.syncGear()}
      if(a.vest){
        a.gun.visible=false
        a.animate(.01,true)
        room.carrier=a
      }
      threats.push(a)
    }
    room.remaining=remaining=threats.length
    space.threats=threats
    s.enemy=threats[0]
    // These casualties predate deployment. Let the ragdolls settle before
    // the first frame, without adding a civilian loss to the officer's score.
    space.casualties=roster.casualties.map((pos,i)=>{
      const a=place(ids[8+i%4],pos)
      a.hp=0
      a.fall(space,Te(.19,0,.08))
      a.animate(3.7)
      a.root.updateMatrixWorld(true)
      return a
    })
    room.casualties=space.casualties
    s.p.reserve=Math.max(s.p.reserve,Math.ceil(remaining*(playerKit.gun.id==='benelli'?1.8:3.6)))
    s.shadows()
    s.enteredAt=s.timer
    s.radio('Dispatch','Multiple armed suspects. Report the fallen civilians. Explosive vest on the court.',6)
    incidentReplay.reset(s)
  }
  function stop(s,a,direction){
    a.bleed=0
    if(a.ragdoll)return
    a.root.visible=true
    a.fall(s.space,direction??Te())
    if(a.gear&&a.vest)a.gear.visible=false
    if(!a.vest){
      // Drop the existing model. Each gun has its own resting pose, so
      // simultaneous hits never interrupt another suspect's animation.
      const gun=a.gun
      s.lot.dynamics.attach(gun)
      gun.visible=true
      gun.position.set(a.x,.063,a.z)
      gun.rotation.set(0,a.yaw+.3,Math.PI/2,'YXZ')
      gun.updateMatrixWorld(true)
    }
    room.remaining=--remaining
    if(!remaining&&room.reports<room.casualties.length)s.radio('Dispatch','Threats stopped. Check the tactical map for unreported casualties.',4)
  }
  function detonate(s,a){
    if(a!==room.carrier||a.ragdoll||room.exploded)return
    room.exploded=true
    const origin=Te(a.x,1.14,a.z)
    blast={origin,time:s.timer}
    a.hp=0
    a.downed=false
    stop(s,a,Te(0,1,0))
    const dist=ut(s.p,a),pan=incidentPan(s.p,a)
    s.sound.weapon('blast',2.65/(1+.04*dist),1,pan,17000,.58,dist/343)
    for(const target of [...threats,s.p]){
      if(target.ragdoll)continue
      const damage=gymBlastDamage(s.space,a,target)
      if(!damage)continue
      const dir=Te(target.x-a.x,.15,target.z-a.z).normalize()
      wound(s,target,damage,undefined,dir)
      if(target===s.p){
        s.sound.ring()
        target.damage=1
        target.pitch=Math.min(1.4,target.pitch+.095)
        if(!target.hp)s.end('Officer down')
      }
    }
  }
  function advance(s,a,dt,goal,speed){
    const distance=ut(a,goal)
    if(distance<.12)return false
    const step=Math.min(distance,dt*speed),x=a.x,z=a.z
    const dx=(goal.x-x)*step/distance,dz=(goal.z-z)*step/distance
    if(threats.some(b=>b!==a&&!b.ragdoll&&Math.hypot(b.x-x-dx,b.z-z-dz)<.64))return false
    s.space.move(a,dx,dz,.29)
    a.speed=ut(a,{x,z})/(dt||1)
    if(a.speed)incidentStep(s,a,dt,true)
    return a.speed>.12
  }
  function rush(s,a,dt,range){
    if(range>38||!s.space.clear(a,s.camera.position,1.3,0)){a.fuse=0;return}
    a.yaw=bs(a,s.p)
    if(range>1)advance(s,a,dt,s.p,4.45)
    if(range>3.3){a.fuse=0;return}
    if(!a.fuse)s.sound.weapon('click',.9,1,incidentPan(s.p,a))
    a.fuse=(a.fuse||0)+dt
    if(a.fuse>=.42)detonate(s,a)
  }
  function guard(s,a,dt,range){
    s.enemy=a
    s.hostile(dt)
    if(s.finished)return
    if(a.flashTime>0&&s.heard?.time===s.timer&&s.heard.x===a.x&&s.heard.z===a.z)a.firedAt=s.timer
    const {l,r,t,b}=a.room
    a.patrol-=dt
    if(a.patrol<=0||a.alarmed){
      a.alarmed=false
      a.patrol=Nt(1.3,3.8)
      const angle=a.target?a.yaw+Mc([-1,1])*Math.PI/2:Nt(0,Math.PI*2)
      a.goal={x:Math.max(l+.68,Math.min(r-.68,a.x+Math.sin(angle)*2.1)),
        z:Math.max(t+.68,Math.min(b-.68,a.z+Math.cos(angle)*2.1))}
    }
    if(a.goal&&range>1.4&&!a.burst&&(!a.target||a.see>.9)){
      if(!a.target){
        const delta=bs(a,a.goal)-a.yaw
        a.yaw+=Math.max(-2*dt,Math.min(2*dt,Math.atan2(Math.sin(delta),Math.cos(delta))))
      }
      if(!advance(s,a,dt,a.goal,a.target?1.7:1.03))a.goal=null
    }
  }
  function tick(s,dt,input){
    const {p,space}=s,use=!!input.KeyF,pressed=use&&!lastUse
    lastUse=use
    const casualty=gymReportTarget(space,p)
    const door=space.update(p,dt,pressed&&!casualty,s.actors)
    if(casualty&&pressed){
      casualty.reported=true
      room.reports++
      s.sound.radio()
      s.radio('Officer','Dispatch, civilian deceased in '+casualty.room.name+'. Report '+room.reports+' of '+room.casualties.length+'.',3)
    }
    let nearest,dist=Infinity
    for(const zone of space.rooms)if(zone.door){
      zone.closed=!zone.door.progress&&!(p.x>zone.l&&p.x<zone.r&&p.z>zone.t&&p.z<zone.b)
    }
    for(const a of threats){
      if(a.ragdoll){
        if(a.ragdoll.time>3.6){
          a.root.visible=!a.room.closed
          if(!a.vest)a.gun.visible=a.root.visible
        }
        continue
      }
      a.root.visible=!a.room.closed
      if(!a.root.visible){
        a.target=null
        a.flashTime=a.see=0
        a.flash.visible=false
        continue
      }
      const range=ut(a,p)
      a.speed=0
      if(range>40&&!a.target)continue
      if(a.vest)rush(s,a,dt,range)
      else guard(s,a,dt,range)
      if(s.finished)return
      if(!a.ragdoll&&range<dist){dist=range;nearest=a}
    }
    s.enemy=nearest??threats.find(a=>!a.ragdoll)??room.carrier
    s.prompt=casualty&&!casualty.reported?'[F]  Report deceased civilian':
      door||(p.loading?'Reloading':!p.mag?(p.reserve?'[R]  Reload':'Out of ammunition'):'')
    if(!remaining&&room.reports===room.casualties.length){
      if(!s.post){
        s.post={time:s.timer,held:0,waiting:use,needsAid:true,secured:true,reported:true,medical:true}
        s.radio('Dispatch','All reports received. Relief team ready.',3)
      }
      if(!use)s.post.waiting=false
      s.post.held=use&&!s.post.waiting&&!door?s.post.held+dt:0
      s.prompt=door||'Hold [F]  Hand over'+(s.post.held?'  '+Math.floor(s.post.held/1.2*100)+'%':'')
      if(s.post.held>=1.2)s.end('Gym secured')
    }
  }
  function draw(s){
    light.intensity=0
    for(const a of threats){
      if(!a.flash.visible)continue
      muzzlePulse(a.flash,light,s.timer-a.firedAt,a.gun.userData.short?2.5:3.2,135,a.firedAt*13,s.camera.position)
      if(a.flash.visible)a.flash.getWorldPosition(light.position)
    }
    if(!blast)return
    const age=s.timer-blast.time
    for(const mesh of [flash,smoke]){
      const fire=mesh===flash
      mesh.visible=age<(fire?.26:1.95)
      if(!mesh.visible)continue
      mesh.position.copy(blast.origin)
      mesh.position.y+=age*.64
      mesh.lookAt(s.camera.position)
      mesh.scale.setScalar(fire?2.5+age*13:2+age*4)
      mesh.material.opacity=fire?1-age/.26:.85*(1-age/1.95)
    }
    if(flash.visible){
      light.position.copy(blast.origin)
      light.intensity=460*flash.material.opacity
    }
    if(!smoke.visible)blast=null
  }
  function dispose(){
    for(const a of threats)a.gear?.traverse(m=>{m.geometry?.dispose();m.material?.dispose()})
    for(const m of [flash,smoke])if(m){m.material.dispose();m.geometry.dispose()}
    light?.dispose()
  }
  return room
}
export {gymVest}
