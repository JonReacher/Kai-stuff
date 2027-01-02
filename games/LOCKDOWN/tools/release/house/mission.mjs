// Keep the knife in the same prop hierarchy as the pistols for disposal and drops.
export function houseKnife(){
  const knife=new In(),parts=new In(),metal=new Ks({color:0xd6e0e6,shininess:80,side:Ft})
  knife.add(parts)
  const blade=new qt()
  blade.setAttribute('position',new Yt(new Float32Array([
    0,.022,.06, 0,-.03,.06, 0,-.03,.21, 0,.02,.315, 0,.022,.21,
    .009,.005,.06, .006,.005,.21
  ]),3))
  blade.setIndex([0,1,2,0,2,4,4,2,3,0,4,6,0,6,5,5,6,2,5,2,1,6,3,2,6,4,3])
  blade.computeVertexNormals()
  parts.add(new pt(blade,metal))
  const handle=new pt(new Fn(.033,.044,.15),new Jn({color:0x36261d}))
  const guard=new pt(new Fn(.04,.069,.012),metal)
  guard.position.z=.066
  parts.add(handle,guard)
  knife.name='Knife'
  knife.userData={short:true,tip:.315,pitch:0,restY:.03}
  return knife
}

// Hand targets are in the same unscaled skeleton coordinates as the normal
// pistol pose. The captor holds his muzzle just behind the hostage's head.
export function houseGrip(a,scale){
  const blade=a.gunId==='knife',reach=blade?a.reach||0:0
  const x=blade?-.28+.1*reach:-.115
  const y=blade?1.22+.17*reach:1.47
  const z=blade?.31+.25*reach:.385
  const pitch=blade?-.5+.55*reach:-.04
  const target=(x,y,z)=>Te(x/scale,y/scale,z/scale)
  gc(a.j,'Right',-1,target(x,y-(blade?0:.04),z-(blade?0:.068)),pitch,1)
  gc(a.j,'Left',1,blade?target(.26,1.13,.23):target(.105,1.36,.53),.05,1)
  a.gun.position.set(x,y,z)
  a.gun.rotation.x=pitch
  a.flash.position.set(x,y+.05,z+a.gun.userData.tip)
}

export function houseMission(){
  let guard,attacker,captor,hostage
  const room={house:true,ids:['M7','M14','M39','F5'],gun:'usp',ammo:'9mm',threats:[],start,tick,stop}
  function start(s){
    const lot=s.lot
    lot.dynamics=new In()
    lot.scene.add(lot.dynamics,s.shadowBatch)
    function place(id,x,y,z,yaw,weapon){
      const a=new Z0(id,x,z,weapon?'subject':'civilian',lot.dynamics,weapon)
      s.actors.push(a)
      a.y=y
      a.yaw=yaw
      if(weapon){
        if(weapon==='knife')a.hp=100
        else armSuspect(s,a)
        room.threats.push(a)
      }else{
        a.state='safe'
        a.hands=1
        a.scale*=1.67/a.height
        a.height=1.67
      }
      a.animate(.02,true)
      a.root.updateMatrixWorld(true)
      return a
    }
    guard=s.enemy=place(room.ids[0],-2.88,0,1.78,2.36,room.gun)
    // The downstairs guard can target the officer only.
    guard.ambientWait=Infinity
    attacker=place(room.ids[1],-.81,0,-1.54,.08,'knife')
    captor=place(room.ids[2],-2.46,3.02,2.69,1.07,room.gun)
    captor.holding=true
    captor.animate(.02,true)
    captor.root.updateMatrixWorld(true)
    hostage=place(room.ids[3],-1.96,3.02,3.12,1.91)
    s.shadows()
    s.enteredAt=s.timer
    s.radio('Dispatch','Three suspects. One hostage in the upstairs bedroom.',4.5)
    incidentReplay.reset(s)
  }
  function stop(s,a,direction){
    a.bleed=0
    if(a.ragdoll||s.losses)return
    if(a===captor){
      hostage.state='hide'
      room.rescued=true
      room.deadline=null
      s.radio('Control','Hostage safe. Check for remaining threats.',2.5)
    }
    // A second impact can arrive before the previous weapon hits the floor.
    if(s.drop){
      s.drop.gun.position.copy(s.drop.end)
      s.drop.gun.quaternion.copy(s.drop.to)
      s.drop.gun.updateMatrixWorld(true)
    }
    const previous=s.enemy
    s.enemy=a
    s.resolve(false,direction)
    if(room.threats.some(t=>!t.ragdoll)){
      s.enemy=previous
      s.ending=0
      s.result=''
    }
  }
  function chase(s,dt){
    const a=attacker,p=s.p
    a.cool=Math.max(0,a.cool-dt)
    a.speed=0
    a.reach=0
    const range=ut(p,a)
    if(range>9||Math.abs(p.y-a.y)>1.25||!s.space.clear(a,s.camera.position,1.42,0)){
      a.windup=0
      return
    }
    a.yaw=bs(a,p)
    if(range>.85){
      a.windup=0
      const step=Math.min(range-.78,2.65*dt)
      const x=a.x,z=a.z
      s.space.move(a,(p.x-x)*step/range,(p.z-z)*step/range,.25)
      a.speed=ut(a,{x,z})/(dt||1)
      if(a.speed)incidentStep(s,a,dt,true)
    }else if(!a.cool){
      if(s.space.ray(a.x,a.y+1.23,a.z,p.x-a.x,p.y-a.y,p.z-a.z,1,false)<.999){
        a.windup=0
        return
      }
      a.windup=(a.windup||0)+dt
      a.reach=Math.min(1,a.windup/.34)
      if(a.reach===1){
        a.windup=0
        a.cool=.88
        const dir=s.camera.position.clone().sub(a.root.position).setY(0).normalize()
        wound(s,p,s.settings.difficulty==='Tactical'?38:24,s.camera.position.clone().addScaledVector(dir,-.25),dir)
        p.damage=1
        if(!p.hp)s.end('Officer down')
      }
    }
  }
  function tick(s,dt,input){
    const {space,p}=s
    space.up=p.y>=2.8
    const use=!!input.KeyF
    const pressed=use&&!space.lastUse
    const prompt=space.update(p,dt,use,s.actors)
    if(prompt&&pressed)s.sound.click()
    if(s.post){
      handoffTick(s,dt,prompt?{}:input)
      if(prompt)s.prompt=prompt
      return
    }
    if(s.ending){
      captor.flashTime=Math.max(0,captor.flashTime-dt)
      s.prompt=''
      s.ending-=dt
      if(s.ending<=0)s.end(s.result)
      return
    }
    // The guard watches the house. A shot or an approaching officer can
    // alert him through glazing, but the spawn point is outside his patrol.
    if(!guard.ragdoll&&(guard.alert>0||ut(p,guard)<9||guard.target))s.hostile(dt)
    if(!s.finished&&!attacker.ragdoll)chase(s,dt)
    if(s.finished)return
    const remaining=room.threats.filter(a=>!a.ragdoll).length
    s.prompt=prompt||(p.loading?'Reloading':!p.mag?(p.reserve?'[R]  Reload':'Out of ammunition'):
      room.rescued?remaining+' suspect'+(remaining===1?'':'s')+' remaining':'')
    if(captor.ragdoll)return
    if(!room.deadline&&p.y>2.6&&s.visible(captor)){
      room.deadline=s.timer+(s.settings.difficulty==='Tactical'?5:7)
      s.radio('Control','Stop the gunman. Protect the hostage.',2)
    }
    if(room.deadline){
      s.prompt='Hostage at gunpoint  ·  '+Math.max(0,room.deadline-s.timer).toFixed(1)+' s'
      if(s.timer>=room.deadline){
        s.sound.shot(ut(p,captor),incidentPan(p,captor),true,undefined,true,captor.gunId)
        captor.flashTime=.07
        hostage.fall(space,Te(.9,0,.45))
        s.losses=1
        s.ending=1.6
        s.result='Hostage lost'
      }
    }
  }
  return room
}
