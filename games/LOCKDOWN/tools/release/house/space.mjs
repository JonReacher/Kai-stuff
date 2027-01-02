// Coordinates follow the floor slabs, door jambs and 17 stair treads in the GLB.
// Movement and ragdolls share solids. Shots use the actual furnished meshes.
export function houseSpace(lot,Space=ya,Raycaster=Su){
  const upper=3.02
  const clamp=(x,l,h)=>Math.max(l,Math.min(h,x))
  const bounds={minX:-10,maxX:10,minZ:-11,maxZ:13}
  const inside=(x,z)=>Math.abs(x)<5.62&&(Math.abs(z)<3.92||
    x>1&&x<5.12&&z<0&&z>-4.62||x>-3.62&&x<.12&&z>0&&z<4.72)
  function surface(x,z,y){
    if(x>=.52&&x<=4.65&&z>=-.82&&z<=.4)return (x-.52)*upper/4.13
    if(inside(x,z))return y>2.4?upper:0
    if(x>.06&&x<5.69&&z>3.85&&z<=5.73||x>=-5.67&&x<1.05&&z< -3.85&&z>=-5.86)return -.026
    if(x>.64&&x<2.36&&z>5.73&&z<6.63)return -.15*(1+Math.floor((z-5.73)/.3))
    if(x> -1.84&&x<-.12&&z< -5.86&&z> -6.76)return -.15*(1+Math.floor((-z-5.86)/.3))
    return -.59
  }
  const space=new Space(surface)
  function box(l,t,r,f,a,b,type){
    space.add((l+r)/2,(a+b)/2,(t+f)/2,r-l,b-a,f-t,type)
  }
  const wall=(x,z,X,Z,y=0,h=2.82)=>box(x-.07,z-.07,X+.07,Z+.07,y,y+h,'wall')
  for(const y of [0,upper]){
    for(const x of [-5.55,5.55])wall(x,-3.85,x,3.85,y)
    for(const x of [-3.55,.05])wall(x,3.85,x,4.65,y)
    for(const x of [1.05,5.05])wall(x,-4.55,x,-3.85,y)
    wall(-3.55,4.65,.05,4.65,y)
    wall(1.05,-4.55,5.05,-4.55,y)
    wall(-5.55,3.85,-3.55,3.85,y)
    wall(5.05,-3.85,5.55,-3.85,y)
    wall(.05,3.85,y?5.55:.94,3.85,y)
    wall(-5.55,-3.85,y?1.05:-1.97,-3.85,y)
  }
  wall(2.1,3.85,5.55,3.85)
  wall(-.51,-3.85,1.05,-3.85)
  wall(-5.55,-.18,-4.45,-.18)
  wall(-2.23,-.18,-.42,-.18)
  wall(.18,-3.85,.18,-2.71)
  wall(.18,-1.38,.18,-.8)
  wall(.18,.53,.18,1.07)
  wall(.18,2.45,.18,3.85)
  wall(.18,-1,.51,-1)
  wall(1.52,-1,2.37,-1)
  wall(5.28,-1,5.55,-1)
  wall(-5.55,-.18,.18,-.18,upper)
  wall(.18,-.18,.18,1.13,upper)
  wall(.18,2.24,.18,3.85,upper)
  wall(-2.5,-3.85,-2.5,-1.6,upper)
  wall(-2.5,-.65,-2.5,-.18,upper)
  // Stairwell, guardrails and the two porches.
  for(const z of [-.8,.38])wall(.52,z,4.65,z,0,4.02)
  wall(.52,-.82,.52,.4,upper,.95)
  wall(.15,5.63,.59,5.63,-.03,.86)
  wall(2.43,5.63,5.59,5.63,-.03,.86)
  wall(5.59,3.9,5.59,5.63,-.03,.86)
  wall(-5.58,-5.76,-5.58,-3.9,-.03,.86)
  wall(-5.58,-5.76,-1.9,-5.76,-.03,.86)
  wall(-.05,-5.76,.95,-5.76,-.03,.86)
  box(-5.44,-5.14,-3.1,-3.9,-.03,2.36)
  // Tables, seating, fitted units and beds.
  for(const [l,t,r,f,h,y=0] of [
    [-3.82,1.44,-3.14,2.86,.43],[-5.4,.89,-4.46,3.45,.85],[-5.33,.18,-4.33,.56,.61],[-2.8,3.04,-1.65,4.1,.9],
    [-1.61,0,-.56,1.14,.9],[-4.1,-2.71,-1.89,-1.22,.8],[1.12,-4.38,1.94,-3.65,2.08],
    [1.95,-4.4,4.66,-3.71,.91],[4.72,-3.44,5.47,-1.44,.91],[2.93,-3.26,3.75,-1.62,.89],[2.33,-2.34,2.94,-2.28,.83],
    [4.5,1.35,5.04,2.85,.44],[-3.17,-8.94,-1.11,-8.06,.8,-.59],
    [-4.1,-.08,-1.94,2.18,.69,upper],[-4.75,-.04,-4.11,.49,.56,upper],
    [-1.94,-.04,-1.28,.49,.56,upper],[-5.49,1.93,-4.36,3.1,.95,upper],
    [4.65,2.09,5.29,3.39,1.7,upper],[2.33,-4.05,3.4,-3.15,1,upper],
    [2.7,-2.88,3.32,-2.36,.5,upper],[-5.5,-1.94,-4.55,-.38,2.18,upper],
    [-4.9,-3.67,-4.41,-2.93,.84,upper],[-3.36,-3.57,-2.68,-1.82,.86,upper]
  ])box(l,t,r,f,y,y+h,'furniture')
  const floor=(x,z,X,Z,y)=>box(x,z,X,Z,y-.18,y,'floor')
  floor(-11,-12,11,14,-.59)
  floor(-5.55,-3.85,5.55,3.85,0)
  floor(-5.55,-3.85,.52,3.85,upper)
  floor(4.65,-3.85,5.55,3.85,upper)
  floor(.52,-3.85,4.65,-.82,upper)
  floor(.52,.4,4.65,3.85,upper)
  for(const y of [0,upper]){
    floor(-3.55,3.85,.05,4.65,y)
    floor(1.05,-4.55,5.05,-3.85,y)
  }
  floor(.06,3.85,5.69,5.73,-.026)
  floor(-5.67,-5.86,1.05,-3.85,-.026)
  for(let i=0;i<17;i++)floor(.52+i*4.13/17,-.79,.52+(i+1)*4.13/17,.37,(i+1)*upper/17)
  space.finalize()

  // Use a shoulder-width footprint through the narrow hall by the stairs.
  const step=space.move.bind(space)
  space.move=(p,dx,dz,r=.235)=>step(p,dx,dz,r)
  const leaves=lot.doors.map((group,index)=>({group,index,...group.position,...group.userData.span}))
  const openings=[[0],[1,2],[3],[4]].map(indices=>{
    const panels=indices.map(i=>leaves[i]),first=panels[0],k=indices.length/2
    return {panels,x:first.x+k*first.dx,y:first.y,z:first.z+k*first.dz,open:false,progress:0,side:1}
  })
  function touches(leaf,x,z,r,angle=leaf.group.rotation.y){
    const c=Math.cos(angle),s=Math.sin(angle)
    const dx=c*leaf.dx+s*leaf.dz,dz=c*leaf.dz-s*leaf.dx
    const u=x-leaf.x,v=z-leaf.z,t=clamp((u*dx+v*dz)/(dx*dx+dz*dz),0,1)
    return Math.hypot(u-t*dx,v-t*dz)<r+.03
  }
  function blocked(x,z,y,r=.28){
    if(x<bounds.minX+r||x>bounds.maxX-r||z<bounds.minZ+r||z>bounds.maxZ-r)return true
    for(const leaf of leaves)if(Math.abs(y-leaf.y)<1.5&&touches(leaf,x,z,r))return true
    const blocks=space.grid.get(Math.floor(x/4)+128*Math.floor(z/4))
    if(blocks)for(const b of blocks){
      if(b.type==='floor'||y+.06>=b.b||y+1.74<=b.a)continue
      if((x-clamp(x,b.l,b.r))**2+(z-clamp(z,b.t,b.f))**2<r*r)return true
    }
    return false
  }
  // Raycast the hinged leaves at their current transforms. All other geometry
  // is already in world space. Bound short runs of nearby triangles so that
  // every AI sight check need not trace the entire house and garden.
  const moving=[],batches=[],caster=new Raycaster()
  const {origin,direction}=caster.ray
  const a=origin.clone(),b=a.clone(),c=a.clone(),point=a.clone()
  lot.scene.traverse(m=>{
    if(!m.isMesh||m.userData.sky||m.material.alphaTest)return
    if(lot.doors.includes(m.parent)){moving.push(m);return}
    const {attributes,index,boundingBox}=m.geometry
    const pos=attributes.position
    for(let start=0;start<index.count;start+=96){
      const bounds=boundingBox.clone().makeEmpty(),end=Math.min(start+96,index.count)
      for(let i=start;i<end;i++)bounds.expandByPoint(a.fromBufferAttribute(pos,index.getX(i)))
      batches.push({bounds,pos,indices:index.array,start,end,glass:m.userData.glass})
    }
  })
  function ray(x,y,z,dx,dy,dz,max=160,throughGlass=false){
    space.hitDoor=false
    const length=Math.hypot(dx,dy,dz)
    if(!length)return max
    origin.set(x,y,z)
    direction.set(dx,dy,dz).normalize()
    caster.far=length*max
    const hit=caster.intersectObjects(moving,false).find(h=>!throughGlass||!h.object.userData.glass)
    let closest=hit?.distance??caster.far
    space.hitDoor=!!hit
    for(const {bounds,pos,indices,start,end,glass} of batches){
      if(throughGlass&&glass)continue
      if(!bounds.containsPoint(origin)&&(!caster.ray.intersectBox(bounds,point)||
        origin.distanceToSquared(point)>=closest*closest))continue
      for(let i=start;i<end;i+=3){
        a.fromBufferAttribute(pos,indices[i])
        b.fromBufferAttribute(pos,indices[i+1])
        c.fromBufferAttribute(pos,indices[i+2])
        if(!caster.ray.intersectTriangle(a,b,c,false,point))continue
        const distance=origin.distanceTo(point)
        if(distance<closest){closest=distance;space.hitDoor=false}
      }
    }
    return closest/length
  }
  function nearest(p){
    let selected=null,d=1.65
    for(const door of openings){
      if(Math.abs(p.y-door.y)>.35)continue
      const dx=door.x-p.x,dz=door.z-p.z,dist=Math.hypot(dx,dz)
      if(dist>=d||Math.abs(door.panels[0].dx?dx:dz)>.86)continue
      // Don't reach through an adjacent wall.
      if(ray(p.x,p.y+1.25,p.z,dx,0,dz,.96)<.96&&!space.hitDoor)continue
      selected=door
      d=dist
    }
    return selected
  }
  function update(p,dt,use,actors=[]){
    const door=nearest(p)
    if(use&&!space.lastUse&&door){
      if(!door.progress){
        door.side=(door.panels[0].dx?p.z-door.z:door.x-p.x)>0?1:-1
        // Swing toward the player when a suspect is pressed against the
        // other side and the player has left room to open the door.
        const obstructs=a=>!a.ragdoll&&Math.abs(a.y-door.y)<1.5&&door.panels.some(leaf=>{
          const sign=Math.sign(leaf.dx||leaf.dz)*door.side*(a===p?-1:1)
          for(let i=1;i<=8;i++)if(touches(leaf,a.x,a.z,.23,i*Math.PI/16*sign))return true
          return false
        })
        if(actors.some(obstructs)&&!obstructs(p))door.side*=-1
      }
      door.open=!door.open
      if(door.open)space.onDoor?.('latch')
    }
    space.lastUse=use
    for(const d of openings){
      if(d.progress===+d.open)continue
      const next=clamp(d.progress+(d.open?1:-1)*dt/.46,0,1)
      const angle=leaf=>Math.sign(leaf.dx||leaf.dz)*next*next*(3-2*next)*Math.PI/2*d.side
      if(d.panels.some(leaf=>[p,...actors].some(a=>!a.ragdoll&&Math.abs(a.y-d.y)<1.5&&
        touches(leaf,a.x,a.z,.23,angle(leaf))))){
        if(!d.open)d.open=true
        continue
      }
      d.progress=next
      if(next===0)space.onDoor?.('shut')
      for(const leaf of d.panels){
        leaf.group.rotation.y=angle(leaf)
        leaf.group.updateMatrixWorld(true)
      }
    }
    return door?'[F]  '+(door.open?'Close':'Open')+(door.panels.length>1?' doors':' door'):''
  }
  function drawMap(ctx,angles,up=space.up){
    ctx.fillStyle='#354654'
    ctx.fillRect(-10,-11,20,24)
    ctx.fillStyle='#52616d'
    ctx.fillRect(-5.55,-3.85,11.1,7.7)
    ctx.fillRect(-3.55,3.85,3.6,.8)
    ctx.fillRect(1.05,-4.55,4,.7)
    const y=up?upper:0
    for(const b of space.blocks){
      if(b.type==='floor'||y>=b.b||y+1.6<=b.a)continue
      ctx.fillStyle=b.type==='furniture'?'#657480':'#cadae1'
      ctx.fillRect(b.l,b.t,b.w,b.d)
    }
    ctx.fillStyle='#b2c2ca'
    for(let x=.52;x<4.65;x+=.243)ctx.fillRect(x,-.77,.048,1.12)
    ctx.strokeStyle='#70ddbc'
    ctx.lineWidth=.12
    for(const leaf of leaves)if(leaf.y===y){
      ctx.save()
      ctx.translate(leaf.x,leaf.z)
      ctx.rotate(-(angles?.[leaf.index]??leaf.group.rotation.y))
      ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(leaf.dx,leaf.dz);ctx.stroke()
      ctx.restore()
    }
  }
  return Object.assign(space,{bounds,blocked,ray,drawMap,update,near:p=>!!nearest(p),
    indoors:p=>inside(p.x,p.z),spawn:{x:1.5,y:-.59,z:12,yaw:0,pitch:.19}})
}
