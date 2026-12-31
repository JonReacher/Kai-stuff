// Paint small shared textures on scene creation. These use local seeds,
// independent of both the actor simulation and the mall layout.
function palmBark(ctx,w,h){
  const img=ctx.createImageData(w,h)
  let seed=48512
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const fibers=Array.from({length:w},()=>rand()-.5)
  for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
    const angle=x*2*Math.PI/w
    const band=y/h*29+.045*Math.sin(angle*3+y*.094)+.026*Math.cos(angle*9+y*.033)
    const f=band-Math.floor(band)
    const ridge=21*Math.exp(-12*f)-34*Math.exp(-10*(1-f))
    const t=82+ridge+13*fibers[x]+22*(rand()-.5)+6*Math.cos(angle*13+band)
    img.data[i]=t*1.14
    img.data[i+1]=t*.9
    img.data[i+2]=t*.68
    img.data[i+3]=255
  }
  ctx.putImageData(img,0,0)
}

function palmLeaves(ctx,w,h){
  let seed=78352
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const center=w/2
  for(let i=0;i<42;i++)for(const sign of [-1,1]){
    const t=i/42, y=t*(h-28)+rand()*5
    const width=sign*(.15+.85*Math.sin(Math.PI*t)**.72)*w*(.405+.07*rand())
    const droop=25+rand()*18
    const tint=ctx.createLinearGradient(center,y,center+width,y+droop)
    tint.addColorStop(0,'#365e38')
    tint.addColorStop(.45,['#668a47','#567d3d','#7d974c','#648745'][i%4])
    tint.addColorStop(1,'#a7ad55')
    ctx.fillStyle=tint
    ctx.beginPath()
    ctx.moveTo(center,y)
    ctx.quadraticCurveTo(center+width*.69,y+5,center+width,y+droop)
    ctx.quadraticCurveTo(center+width*.54,y+19,center,y+10+rand()*3)
    ctx.fill()
    ctx.strokeStyle='#e7ec9d44'
    ctx.beginPath()
    ctx.moveTo(center,y+5)
    ctx.quadraticCurveTo(center+width*.55,y+10,center+width*.93,y+droop-2)
    ctx.stroke()
  }
  ctx.fillStyle='#899449'
  ctx.fillRect(center-2,0,4,h)
}

function shopPanels(ctx,w,h){
  // Lighting falls from the track near the ceiling onto the wall panels.
  const wall=ctx.createLinearGradient(0,0,0,h)
  for(const [t,color] of [[0,'#392f2c'],[.14,'#836e5b'],[.56,'#746c63'],[.94,'#504c48'],[1,'#282826']]){
    wall.addColorStop(t,color)
  }
  ctx.fillStyle=wall
  ctx.fillRect(0,0,w,h)
  for(let x=w/8;x<w;x+=w/4){
    ctx.save()
    ctx.translate(x,h*.19)
    ctx.scale(1,2.1)
    const glow=ctx.createRadialGradient(0,0,0,0,0,w*.158)
    glow.addColorStop(0,'#ffdfaaaa')
    glow.addColorStop(.38,'#ffda9c60')
    glow.addColorStop(1,'#e7c18f00')
    ctx.fillStyle=glow
    ctx.fillRect(-w*.17,-h*.2,w*.34,h*.5)
    ctx.restore()
  }
  for(let x=0;x<w;x+=w/12){
    ctx.fillStyle='#2e242599'
    ctx.fillRect(x,0,1,h)
    ctx.fillStyle='#f2dfc037'
    ctx.fillRect(x+1,0,1,h)
  }
  ctx.fillStyle='#272522'
  ctx.fillRect(0,h-13,w,13)
  ctx.fillStyle='#b39464'
  ctx.fillRect(0,h-14,w,1)
}

export function patchFinishes({replace,block}){
  const init='function V0(A,e){'
  replace(init,[palmBark,palmLeaves,shopPanels,init].join('\n'))
  replace('function at(D,U,F,Ae){let Q=15.7*D',`
  const cladding=new Mt({map:FA(384,256,shopPanels)})
  function at(D,U,F,Ae){let Q=15.7*D`)
  replace('y(D*19.8,F+2.42,U-5,8.5,4.84,.18,k)',
    'y(D*19.8,F+2.42,U-5,8.5,4.84,.18,16777215,cladding)')
  block('const lt=FA(256,512,(D,U,F)=>','for(let D=0;D<w.attributes.position.count;D++)',`
    const bark=new Jn({map:FA(128,512,palmBark)})
    const trunk=new di(.185,.246,1,12,1,true)
    const lt=FA(256,512,palmLeaves),T=new Jn({map:lt,alphaTest:.39,side:Ft})
    const w=new Rn(1,1,2,e.cpu||vh==='Fast'?7:10);
  `)
  // A single tapered trunk replaces approximately 27 stacked capped
  // cylinders per tree. Retain the seeded frond layout and collision boxes.
  block('let Ae=Math.floor(F*3.2);for(let Q=0;Q<Ae;Q++)b(D,','for(let Q=0;Q<24;Q++)S(w,T,',`
    S(trunk,bark,16777215,D,F*.5,U,1,F,1)
    for(let q=0;q<Math.floor(F*3.2);q++)n()
  `)
  replace('const Fe=[m.map,u,we,lt,Se];','const Fe=[m.map,u,we,lt,Se,bark.map,cladding.map];')
  // Label both sides of the information desk with the existing sign atlas.
  const desk='M(23,0,.61,53.535,2.32,.56,Math.PI);'
  replace(desk,desk+'M(23,0,.57,54.454,2.17,.48,0,0xffe9bd);v(0,.94,54.447,2.76,.018,.026,se,l);')
}
