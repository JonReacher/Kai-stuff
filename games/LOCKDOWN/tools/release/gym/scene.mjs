// One repeatable finish per surface type and one atlas for all wayfinding.
// Canvas textures are kept for CPU rendering and WebGL context recovery.
function gymFinish(type){
  const texture=FA(256,256,(ctx,w,h)=>{
    const data=ctx.createImageData(w,h)
    let seed=43
    for(let i=0;i<data.data.length;i+=4){
      seed=(1664525*seed+1013904223)>>>0
      const v=248-((seed>>>24)% (type==='tile'?32:18))
      data.data.set([v,v,v,255],i)
    }
    ctx.putImageData(data,0,0)
    ctx.fillStyle=type==='ceiling'?'#1a263455':'#1a263431'
    const rows=type==='block'?8:2,cols=type==='block'?4:2
    for(let j=0;j<rows;j++){
      ctx.fillRect(0,j*h/rows,w,type==='ceiling'?4:1)
      for(let i=0;i<cols;i++)ctx.fillRect((i+(j%2&&type==='block'?.5:0))*w/cols,j*h/rows,2,h/rows)
    }
  })
  texture.wrapS=texture.wrapT=hi
  return texture
}

function gymSigns(signs){
  const labels=[...new Set(signs.map(s=>s.label))]
  // Each label occupies a 512 by 128 rectangle, padded for the mip chain.
  const atlas=FA(2048,2048,ctx=>{
    for(const [i,label] of labels.entries()){
      const {style}=signs.find(s=>s.label===label)
      ctx.save()
      ctx.translate(i%4*512,Math.floor(i/4)*128)
      const text=(value,x,y,sz,ink,width=460)=>{
        ctx.font='900 '+sz+'px sans-serif'
        ctx.fillStyle=ink
        ctx.textAlign='center'
        ctx.textBaseline='middle'
        ctx.fillText(value,x,y,width)
      }
      ctx.fillStyle=style==='green'?'#158466':style==='score'?'#10181c':'#113549'
      ctx.fillRect(0,0,512,128)
      const gold='#ffb643',white='#f2eee4'
      ctx.fillStyle=gold
      ctx.fillRect(9,9,10,110)
      if(style==='banner'){
        ctx.scale(4,1)
        ctx.strokeStyle=gold
        ctx.lineWidth=3
        ctx.strokeRect(9,8,110,110)
        text('RA',64,30,20,white)
        text(label,64,75,56,gold)
      }else if(style==='club'){
        text(label,256,52,64,white)
        text('A T H L E T I C S     /     1 9 8 6',256,99,23,gold)
      }else if(style==='score'){
        text(label,256,30,28,white)
        text('62   01:47   58',256,82,55,'#ff6a36')
      }else if(style==='directory'){
        text(label+'     /     01',256,24,26,gold)
        text('↑   MAIN COURT     /     TRAINING',256,67,26,white)
        text('←   LOCKERS         /         STAFF   →',256,100,24,white)
      }else text(label.toUpperCase(),264,67,60,white,430)
      ctx.restore()
    }
  })
  return {atlas,labels}
}

// Bake the light falloff into vertices. Chunk below the software renderer's
// 8,192 vertex limit. Static meshes stay in world space for blood projection.
export function buildGym(scene,doors,metadata,textures){
  const plan=gymLayout(metadata)
  metadata.plan=plan
  const materials=new Map(),batches=new Map()
  for(const key of ['tile','block','ceiling'])textures.set(key,{texture:gymFinish(key)})
  const {atlas,labels}=gymSigns(plan.signs)
  textures.set('atlas',{texture:atlas})
  const lights=plan.lamps
  function flush(key){
    const batch=batches.get(key)
    if(!batch)return
    const geo=new qt()
    for(const name of ['position','normal','uv','color'])
      geo.setAttribute(name,new Yt(new Float32Array(batch[name]),name==='uv'?2:3))
    geo.setIndex(batch.indices)
    geo.computeBoundingSphere()
    const mesh=new pt(geo,materials.get(key))
    mesh.matrixAutoUpdate=false
    scene.add(mesh)
    batches.delete(key)
  }
  function batch(key,count){
    if(!materials.has(key)){
      const map=textures.get(key==='court'?0:key)?.texture??null
      materials.set(key,new Mt({map,vertexColors:true}))
    }
    if(batches.get(key)?.position.length/3+count>8000)flush(key)
    if(!batches.has(key))batches.set(key,{position:[],normal:[],uv:[],color:[],indices:[]})
    return batches.get(key)
  }
  // Darken the floor at the base of walls and heavy equipment. The same
  // shading is baked for both renderers, including the hardwood texture.
  const shadows=plan.solids.filter(b=>b.y-b.h/2<.53&&b.y>0)
  const palette=new Mt()
  const cubes=new Map()
  for(const {x,y,z,w,h,d,color,map} of plan.parts){
    const divisions=[w,h,d].map(n=>Math.max(1,Math.ceil(n/(map==='court'||map==='tile'&&y>0?.55:map?1.25:3))))
    const key=divisions.join()
    if(!cubes.has(key))cubes.set(key,new Fn(1,1,1,...divisions))
    const geo=cubes.get(key)
    const {position:p,normal:n}=geo.attributes
    const out=batch(map,p.count),base=out.position.length/3
    const tint=palette.color.setHex(color)
    for(const j of geo.index.array)out.indices.push(base+j)
    for(let i=0;i<p.count;i++){
      const u=x+w*p.getX(i),v=y+h*p.getY(i),q=z+d*p.getZ(i)
      const nx=n.getX(i),ny=n.getY(i),nz=n.getZ(i)
      out.position.push(u,v,q)
      out.normal.push(nx,ny,nz)
      if(map==='court')out.uv.push(p.getX(i)+.5,p.getZ(i)+.5)
      else out.uv.push((nx?q:u)/1.9,(ny?q:v)/1.9)
      let light=ny<0?.37:ny>0?.91:nx?.62:nz<0?.72:.8
      if(map){
        let best=0
        for(const [lx,ly,lz] of lights){
          const dist=(u-lx)**2+(q-lz)**2
          if(dist>19||ly<v-.8)continue
          best=Math.max(best,1/(1+dist/(ly>5?9:3.5)))
        }
        light*=.4+.72*best
      }
      if(ny>0&&v<.03&&map){
        let gap=.84
        for(const b of shadows){
          const dx=Math.abs(u-b.x)-b.w/2,dz=Math.abs(q-b.z)-b.d/2
          if(dx<gap&&dz<gap)gap=Math.max(0,dx,dz)
        }
        light*=.51+.49*Math.sqrt(gap/.84)
      }
      if(!ny)light*=Math.min(1,.52+v*.51)
      if(map==='light')light=1.85
      out.color.push(tint.r*light,tint.g*light,tint.b*light*1.025)
    }
  }
  for(const {x,y,z,width,h,side,label} of plan.signs){
    const out=batch('atlas',4),base=out.position.length/3
    const index=labels.indexOf(label),dx=[1,0,-1,0][side],dz=[0,-1,0,1][side]
    for(const [a,b] of [[0,0],[1,0],[1,1],[0,1]]){
      out.position.push(x+(a-.5)*width*dx,y+(b-.5)*h,z+(a-.5)*width*dz)
      out.normal.push(-dz,0,dx)
      out.color.push(.9,.9,.9)
      out.uv.push((index%4+.01+a*.98)/4,1-(Math.floor(index/4)+.04+(1-b)*.92)/16)
    }
    out.indices.push(base,base+1,base+2,base+2,base+3,base)
  }
  for(const key of batches.keys())flush(key)
  palette.dispose()
  for(const geo of cubes.values())geo.dispose()
  const finish=[0x965e37,0xb47e4c,0x313d42,0xe2b65e].map(color=>new Jn({color}))
  for(const {x,z,width,across} of plan.doors){
    const group=new In()
    group.position.set(x,0,z)
    function part(u,y,w,h,depth,index){
      const mesh=new pt(new Fn(across?w:depth,h,across?depth:w),finish[index])
      mesh.position.set(across?u:0,y,across?0:u)
      group.add(mesh)
    }
    part(0,1.19,width,2.38,.09,0)
    part(0,1.25,width-.18,2.01,.099,1)
    part(width/2-.24,1.17,.12,.68,.125,2)
    part(width/2-.24,1.17,.047,.48,.213,3)
    part(0,.16,width,.24,.12,2)
    doors.push(group)
    scene.add(group)
  }
  return [...materials.values(),...finish]
}
export {gymFinish,gymSigns}
