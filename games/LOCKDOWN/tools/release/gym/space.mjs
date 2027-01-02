// The floor, visible cover, sight lines and ragdoll collision all use the
// same plan. Sliding panels retract into the jamb, shrinking their footprint.
export function gymSpace(plan,groups,Space=ya){
  const {bounds,spawn,solids,rooms,doors}=plan
  const space=new Space(()=>0)
  for(const {x,y,z,w,h,d,kind} of solids)space.add(x,y,z,w,h,d,kind)
  space.finalize()
  const panels=new Space(()=>0)
  for(const side of [-1,1])for(const door of doors){
    const {x,z,across,width}=door
    const offset=side*width/4
    panels.add(x+(across?offset:0),1.2,z+(across?0:offset),across?width/2:.09,2.4,across?.09:width/2,'door')
    door.progress=0
    door.open=false
  }
  panels.finalize()
  // Build the static enclosing volumes while all panels are extended.
  panels._rayTree?.()
  for(const [key,blocks] of panels.grid){
    if(!space.grid.has(key))space.grid.set(key,[])
    space.grid.get(key).push(...blocks)
  }
  const cast=space.ray.bind(space)
  function ray(x,y,z,dx,dy,dz,max=160){
    const wall=cast(x,y,z,dx,dy,dz,max)
    const dist=panels.ray(x,y,z,dx,dy,dz,wall)
    space.hitDoor=dist<wall
    return dist
  }
  function blocked(x,z,y=0,r=.29,ignoreDoors=false){
    if(x<=bounds.minX+r||x>=bounds.maxX-r||z<=bounds.minZ+r||z>=bounds.maxZ-r)return true
    const nearby=space.grid.get(Math.floor(x/4)+128*Math.floor(z/4))
    if(nearby)for(const b of nearby){
      if(y+.05>=b.b||y+1.8<=b.a||ignoreDoors&&b.type==='door')continue
      if(x>b.l-r&&x<b.r+r&&z>b.t-r&&z<b.f+r)return true
    }
    return false
  }
  function near(p){
    let nearest,range=2.05
    for(const door of doors){
      const dx=door.x-p.x,dz=door.z-p.z,d=Math.hypot(dx,dz)
      if(d>=range||Math.abs(door.across?dx:dz)>door.width*.5+.17)continue
      if(cast(p.x,1.28,p.z,dx,0,dz,.96)<.96)continue
      nearest=door
      range=d
    }
    return nearest
  }
  function update(p,dt,pressed,actors){
    const selected=near(p)
    if(pressed&&selected){
      selected.open=!selected.open
      if(selected.open)space.onDoor('latch')
    }
    for(const [i,door] of doors.entries()){
      if(door.progress===+door.open)continue
      const {x,z,width,across}=door
      if(!door.open&&[p,...actors].some(a=>!a.ragdoll&&
        Math.abs(a.x-x)<(across?width/2+.28:.36)&&Math.abs(a.z-z)<(across?.36:width/2+.28))){
        door.open=true
        continue
      }
      const amount=door.progress=Math.max(0,Math.min(1,door.progress+dt*(door.open?2.25:-2.25)))
      if(!amount)space.onDoor('shut')
      // Each leaf stays full size as it travels into its wall pocket.
      // Only the exposed section participates in collision and ray casts.
      const travel=amount*(width/2-.055)
      for(const side of [-1,1]){
        const index=i+(side>0?doors.length:0)
        const panel=panels.blocks[index],group=groups[index]
        if(across)panel[side<0?'r':'l']=x+side*travel
        else panel[side<0?'f':'t']=z+side*travel
        group.position[across?'x':'z']=(across?x:z)+side*(width/4+travel)
        group.userData.progress=amount
        group.updateMatrixWorld(true)
      }
    }
    return selected?'[F]  '+(selected.open?'Close':'Open')+' door':''
  }
  function drawMap(ctx,progress){
    ctx.fillStyle='#283a48'
    ctx.fillRect(bounds.minX,bounds.minZ,bounds.maxX-bounds.minX,bounds.maxZ-bounds.minZ)
    const occupied=progress?null:new Set(space.threats?.filter(a=>!a.ragdoll).map(a=>a.room))
    for(const a of rooms){
      ctx.fillStyle=occupied&&!occupied.has(a)&&a.limit?'#27594f':a.type==='court'?'#71593e':a.type==='hall'?'#364858':'#425969'
      ctx.fillRect(a.l,a.t,a.r-a.l,a.b-a.t)
    }
    for(const b of space.blocks){
      if(b.type==='floor'||b.a>2)continue
      ctx.fillStyle=b.type==='wall'?'#deebef':'#6c818b'
      ctx.fillRect(b.l,b.t,b.w,b.d)
    }
    for(const [i,{x,z,width,across,progress:q}] of doors.entries()){
      const length=width/2-(width/2-.055)*(progress?.[i]??q)
      ctx.fillStyle='#70ddbc'
      for(const u of [-width/2,width/2-length])
        ctx.fillRect(x+(across?u:-.12),z+(across?-.12:u),across?length:.24,across?.24:length)
    }
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    for(const a of rooms){
      if(a.type==='hall')continue
      ctx.font='bold '+(a.type==='court'?1.72:1.24)+'px sans-serif'
      ctx.fillStyle='#fcf7eb'
      ctx.fillText(a.name,(a.l+a.r)/2,(a.t+a.b)/2,a.r-a.l-.62)
    }
    if(!progress)for(const a of space.casualties||[]){
      if(a.reported)continue
      ctx.fillStyle='#ffc15b'
      ctx.beginPath();ctx.arc(a.x,a.z,.58,0,Math.PI*2);ctx.fill()
    }
  }
  return Object.assign(space,{rooms,doors,bounds,spawn,blocked,ray,update,near,drawMap,indoors:()=>true})
}

// Select from walkable floor samples, well away from the doorway and
// other spawn positions. Bounded work even for a constant test RNG.
export function gymRoster(space,random=Math.random){
  const threats=[],casualties=[]
  const pick=list=>list[Math.floor(random()*list.length)]
  const zones=['West hall','Concourse','East hall','Strength','West lobby']
  for(const room of space.rooms){
    if(!room.limit)continue
    const court=room.type==='court'
    const count=court?3+Math.floor(random()*2):1+Math.floor(random()*room.limit)
    const candidates=[]
    for(let x=room.l+.79;x<room.r-.7;x+=.56)for(let z=room.t+.79;z<room.b-.7;z+=.56){
      if(space.blocked(x,z,0,.47)||space.doors.some(d=>Math.hypot(x-d.x,z-d.z)<1.48))continue
      candidates.push({x,z,room})
    }
    const available=()=>{
      const point=pick(candidates)
      if(!point)throw Error('No free spawn in '+room.name)
      for(let i=candidates.length-1;i>=0;i--)
        if(Math.hypot(candidates[i].x-point.x,candidates[i].z-point.z)<1.38)candidates.splice(i,1)
      return point
    }
    if(zones.includes(room.name))casualties.push(available())
    for(let i=0;i<count;i++){
      const vest=court&&i===0
      const armored=!vest&&(court&&i===1||random()<.39)
      threats.push({...available(),vest,armored,gun:vest?'usp':pick(['usp','usp_v2','mac10','m4a1','m1897'])})
    }
  }
  return {threats,casualties}
}
