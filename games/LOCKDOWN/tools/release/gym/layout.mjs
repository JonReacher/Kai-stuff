// Remodel on the source wall axes. Keep the painted court and its five
// original openings, close the outer shell and give each suite a clear exit.
// Positions in the plan are GLB coordinates. Heights and props are metres.
export function gymLayout({walls:w, court}) {
  const scale=1.25
  const X=i=>(w[i][0]+w[i][2])/2,Z=i=>(w[i][1]+w[i][3])/2
  const [l,r,t,b]=[X(32),X(121),Z(8),Z(16)]
  const [west,east,north,south]=[X(7),w[2][2]-.1,Z(4),Z(0)]
  const [hall,entry,front]=[Z(14),X(137),X(122)]
  const bounds={minX:l*scale,maxX:r*scale,minZ:t*scale,maxZ:b*scale}
  const parts=[],solids=[],doors=[],rooms=[],signs=[],lamps=[]
  const box=(x,y,z,width,h,d,color,kind='',map='')=>{
    const item={x:x*scale,y,z:z*scale,w:width,h,d,color,kind,map}
    if(kind)solids.push(item)
    parts.push(item)
    return item
  }
  function slab(x,z,u,v,y,h,color,kind,map){
    return box((x+u)/2,y,(z+v)/2,(u-x)*scale,h,(v-z)*scale,color,kind,map)
  }
  function sign(x,y,z,width,h,side,label,style='navy'){
    signs.push({x:x*scale,y,z:z*scale,width,h,side,label,style})
  }
  const navy=0x16364a,blue=0x206180,teal=0x16807e,amber=0xec9636,ivory=0xe0e1d8
  const dark=0x1c2730,steel=0x576775,oak=0xbd8653,red=0xb83629
  const tile=0x889297,roof=3.65,high=7.7
  slab(l,t,r,b,-.105,.21,tile,'floor','tile')
  // The ceiling slabs meet at the tall court walls without covering the
  // upper half of the sports hall or leaving gaps above adjoining rooms.
  for(const [x,z,u,v,y] of [[l,t,r,north,roof],[l,south,r,b,roof],[l,north,west,south,roof],
    [east,north,r,south,roof],[west,north,east,south,high]]){
    slab(x,z,u,v,y+.09,.18,y===roof?0xc4cbca:0x394952,'ceiling','ceiling')
  }
  function wall(axis,line,start,end,height,accent,openings=[]){
    const across=axis==='x'
    function run(a,c,y,h,depth,color,kind='',map=''){
      if(c<=a)return
      const mid=(a+c)*.5,length=(c-a)*scale
      box(across?mid:line,y,across?line:mid,across?length:depth,h,across?depth:length,color,kind,map)
    }
    function section(a,c){
      run(a,c,height/2,height,.25,0xd1d4c9,'wall','block')
      run(a,c,.54,1.08,.267,accent,'','block')
      run(a,c,1.17,.063,.27,accent===blue?amber:teal)
      run(a,c,.07,.14,.278,dark)
    }
    let last=start
    for(const [center,width,label] of openings){
      const a=center-width/2,c=center+width/2
      section(last,a)
      run(a,c,(height+2.42)/2,height-2.42,.25,ivory,'wall','block')
      run(a-.07,c+.07,2.42,.12,.34,navy)
      for(const j of [a,c])run(j-.035,j+.035,1.2,2.4,.34,navy)
      if(label){
        const x=across?center:line,z=across?line:center
        doors.push({x:x*scale,z:z*scale,across,width:width*scale,label})
        for(const s of [-1,1])sign(x+(across?0:s*.11),2.79,z+(across?s*.11:0),
          Math.max(1.8,width*scale),.42,across?(s>0?0:2):(s>0?1:3),label)
      }
      last=c
    }
    section(last,end)
  }
  const row=(line,start,end,openings,accent=navy,h=roof)=>wall('x',line,start,end,h,accent,openings)
  const col=(line,start,end,openings,accent=navy,h=roof)=>wall('z',line,start,end,h,accent,openings)
  row(t,l,r);row(b,l,r);col(l,t,b);col(r,t,b)
  function room(name,x,z,u,v,type,limit=4){
    const rect={name,l:x*scale,t:z*scale,r:u*scale,b:v*scale,limit,type}
    rooms.push(rect)
    const floor=type==='weights'||type==='mat'?0x354450:type==='office'?0x737672:0xa6a9a3
    if(type!=='court')slab(x+.09,z+.09,u-.09,v-.09,.001,.002,floor,'','tile')
  }
  const gym='Main court'
  room(gym,west,north,east,south,'court')
  slab(...court,.005,.008,0xfff6ed,'','court')
  const gap=(i,j)=>(w[i][2]+w[j][0])/2
  row(south,west,east,[[gap(0,1),2,gym],[gap(1,3),1.8,gym],[gap(3,2),1.6,gym]],blue,high)
  row(north,west,east,[[-16.5,1.38,'Kit room'],[-9.6,1.45,'Strength'],[gap(6,5),1.65,'Recovery'],
    [gap(5,4),1.62,'Spin studio'],[18.6,1.33,'Medical']],blue,high)
  col(west,north,south,[[-11,1.55,'West wing']],blue,high)
  col(east,north,south,[[-13.8,1.55,'East wing']],blue,high)
  const northXs=[west,X(12),X(13),5.85,X(11),east]
  col(west,t,north);col(east,t,north)
  for(const [i,name] of ['Kit room','Strength','Recovery','Spin studio','Medical'].entries()){
    const x=northXs[i],u=northXs[i+1]
    if(i)col(x,t,north,[],teal)
    room(name,x,t,u,north,['store','weights','mat','cardio','clinic'][i],i===0||i===4?2:4)
  }

  // West and east corridors replace the unfinished passages and half walls.
  const westHall=-21.7,eastHall=w[105][0]+.1
  const units=[
    [l,westHall,[t,Z(62),Z(64),Z(68),Z(77),Z(76),b],
      ['Laundry','Locker A','Locker B','Training','Security','Team room'],
      ['store','locker','locker','mat','office','office']],
    [eastHall,r,[t,Z(102),Z(104),Z(105),Z(106),Z(107),Z(108),Z(118),Z(120),b],
      ['Conditioning','Coach','Physio','Equipment','Lockers','Showers','Records','Staff','Maintenance'],
      ['cardio','office','clinic','store','locker','locker','office','office','store']]
  ]
  for(const [x,u,levels,names,types] of units){
    const openings=[]
    for(const [i,name] of names.entries()){
      const z=levels[i],v=levels[i+1]
      if(i)row(z,x,u,[],teal)
      openings.push([(z+v)/2,1.29,name])
      room(name,x,z,u,v,types[i],v-z<4?2:4)
    }
    col(x===l?u:x,t,b,openings,teal)
  }
  row(north,westHall,west,[[ -20.15,1.6,'West hall']])
  row(north,east,eastHall,[[22.9,1.7,'East hall']])
  const southXs=[X(30),X(18),X(20),X(21),X(29),entry],southDoors=[]
  for(const [i,name] of ['Free weights','Changing','Studio B','Storage','First aid'].entries()){
    const x=southXs[i],u=southXs[i+1]
    col(x,hall,b)
    southDoors.push([(x+u)/2,1.5,name])
    room(name,x,hall,u,b,['weights','locker','mat','store','clinic'][i])
  }
  row(hall,southXs[0],entry,southDoors)
  // A protected entry for deployment replaces the stairwell.
  col(entry,hall,b);col(front,hall,b)
  row(hall,entry,front,[[13.08,1.72,'Concourse']])
  col(east,hall,b)
  row(hall,front,east,[[19.2,1.45,'Dispatch']])
  room('Dispatch',front,hall,east,b,'office',3)
  for(const [x,z,u,v] of [[westHall,t,west,north],[east,t,eastHall,north]]){
    room(x===westHall?'West annex':'East annex',x,z,u,v,'store',2)
  }
  room('Registration',east,hall,eastHall,b,'office',3)
  row(hall,east,eastHall,[[22.9,1.63,'Registration']])
  // Open corridors link all wings. No hostiles start in the entry vestibule.
  room('West hall',westHall,north,west,south,'hall',3)
  room('East hall',east,north,eastHall,hall,'hall',3)
  room('Concourse',westHall,south,east,hall,'hall')
  room('West lobby',westHall,hall,X(30),b,'hall',3)
  room('Reception',entry,hall,front,b,'lobby',0)

  function bench(x,z){
    box(x,.46,z,2.1,.095,.52,oak,'furniture')
    for(const k of [-.65,.65])box(x+k,.22,z,.13,.44,.43,steel,'furniture')
  }
  function cabinets(x,z,n){
    for(let j=0;j<n;j++){
      const q=x+j*.43
      box(q,1,z,.525,2,.6,navy,'furniture')
      box(q,1,z+.245,.485,1.94,.035,j%4?0x467485:0xa06539)
      for(let i=0;i<3;i++)box(q,1.78-i*.065,z+.262,.24,.028,.015,dark)
      box(q+.126,1,z+.27,.045,.18,.035,ivory)
    }
  }
  function desk(x,z){
    box(x,.42,z,2,.84,.8,oak,'furniture')
    box(x,.88,z,2.12,.085,.87,ivory,'furniture')
    box(x-.35,1.22,z,.69,.41,.08,dark,'furniture')
    box(x-.35,1.03,z,.09,.25,.1,steel)
    box(x+.33,1,z,.38,.15,.26,navy)
    box(x,.43,z+.83,.54,.09,.5,dark,'furniture')
    box(x,.72,z+1,.54,.65,.09,steel,'furniture')
    box(x,.21,z+.83,.19,.42,.19,steel)
  }
  function racks(x,z){
    box(x,.13,z,2.2,.26,.74,dark,'furniture')
    for(const k of [-.77,.77])box(x+k,.62,z,.12,1.2,.55,steel,'furniture')
    for(const h of [.5,1.04]){
      box(x,h,z,2.1,.095,.56,steel,'furniture')
      for(let j=-2;j<=2;j++){
        box(x+j*.31,h+.15,z,.31,.044,.05,ivory)
        for(const a of [-.098,.098])box(x+j*.31+a,h+.15,z,.115,.24,.25,j?dark:amber)
      }
    }
  }
  function bed(x,z){
    box(x,.43,z,2.14,.82,.88,steel,'furniture')
    box(x,.9,z,2.2,.15,.93,0xbddcdb,'furniture')
    box(x-.61,1.035,z,.46,.13,.68,ivory)
    sign(x,1.85,z-.49,1.4,.53,0,'+   FIRST AID','green')
  }
  function crate(x,z,j){
    box(x,.45+j*.9,z,1.1,.89,.87,j?0xaa8158:0xc39e71,'furniture')
    box(x,.45+j*.9,z,.15,.9,.88,0xe4cfaa)
    box(x+.2,.62+j*.9,z+.35,.27,.16,.01,ivory)
  }
  function treadmill(x,z){
    box(x,.15,z+.48,.94,.3,2.05,steel,'furniture')
    box(x,.3,z+.51,.73,.025,1.91,dark)
    box(x,1.28,z,.88,.35,.28,dark,'furniture')
    box(x,1.3,z+.12,.4,.19,.03,teal)
    for(const k of [-.31,.31])box(x+k,.77,z,.08,1.04,.11,steel,'furniture')
  }
  function furnish(a){
    const x=a.l/scale,u=a.r/scale,v=a.b/scale,mid=(x+u)/2
    const z=a.t/scale+(a.t===hall*scale?2.45:0)
    const size=u-x,wide=size>6
    switch(a.type){
      case 'office':
        desk(a.name==='Dispatch'?mid-.35:mid,z+.78)
        if(v-z>5)cabinets(x+.58,v-.57,Math.min(6,Math.floor(size*1.6)))
        break
      case 'store':
        for(let j=0;j<Math.min(4,Math.floor(size-1));j++){
          const q=x+.68+j*.94
          crate(q,z+.55,0)
          if(j%2===0)crate(q,z+.55,1)
        }
        if(v-z>5)cabinets(x+.57,v-.58,5)
        break
      case 'clinic':bed(mid,z+.61);if(v-z>6)desk(mid,v-2.2);break
      case 'locker':
        cabinets(x+.46,z+.48,Math.floor((size-.57)/.43))
        if(v-z>4)bench(mid,v-1.4)
        if(wide)bench(x+1.6,v-3)
        break
      case 'weights':
        for(let i=x+1.4;i<u-.8;i+=2.48)racks(i,z+.8+(z>0?2:0))
        if(v-z>6){bench(mid,v-2);racks(x+1.45,v-1)}
        break
      case 'mat':
        for(let i=x+1;i<u-.7;i+=1.46)for(let k=z+1.8;k<v-1;k+=2.35){
          box(i,.012,k,.86,.019,2,teal)
          box(i,.101,k-.7,.88,.18,.19,navy)
        }
        if(a.name!=='Recovery')bench(mid,v-.72)
        break
      case 'cardio':
        for(let i=x+1;i<u-.7;i+=1.4)treadmill(i,z+1)
        if(v-z>6)bench(mid,v-1.1)
        break
    }
  }
  rooms.forEach(furnish)
  // Front desk, backlit directory, benches and return bins.
  desk(15.7,8.45);bench(13,14.72)
  cabinets(11.78,6,1)
  sign(15.62,1.94,hall+.11,3.08,1,0,'WESTBRIDGE','club')
  sign(front-.11,1.82,11.4,3.6,1.54,3,'SPORTS CENTRE','directory')
  sign(entry+.11,1.78,10,3.4,1.56,1,'16   /   RA','club')
  for(const x of [-16,-2.2,6.34]){
    box(x,1.8,2.43,.75,3.6,.86,navy,'wall')
    box(x,1.18,2.43,.76,.125,.87,amber)
  }
  for(const x of [-11.7,-1,6.2])bench(x,2.57)
  for(const x of [-12,-5,3,10])sign(x,2.5,south+.112,2.84,.73,0,'16   /   RA','club')
  for(const [x,z] of [[-20.58,14.82],[22.65,1.25],[-20.07,-6.5]])bench(x,z)
  // Open basketball floor, retractable stands, wall padding and scorers' tables.
  const cz=(north+south)/2
  for(const x of [-16.7,18.43]){
    for(const z of [-7.3,-1.9]){
      box(x,.52,z,1.66,1.04,4.8,navy,'furniture')
      box(x,1.07,z,1.7,.09,4.84,oak)
      for(let i=-1;i<=1;i++)box(x,1.31,z+i*1.26,.76,.44,.91,blue,'furniture')
    }
  }
  for(const x of [-10,-1,6.2])bench(x,.98)
  for(const x of [-5,-.4,7])box(x,1.14,north+.22,3.18,2.28,.27,navy,'furniture')
  for(const [x,side,k] of [[west,1,1],[east,3,-1]]){
    sign(x+k*.11,5.6,cz,5,1.57,side,'HOME      GUEST','score')
    const hoop=x+k*5.15
    box(hoop,3.52,cz,.11,1.28,2.25,ivory,'furniture')
    box(hoop+k*.06,3.46,cz,.055,.63,.89,red)
    box(hoop+k*.09,3.46,cz,.03,.535,.8,ivory)
    box(hoop,5.84,cz,.14,3.55,.14,steel,'furniture')
    const rim=hoop+k*.34
    for(let j=0;j<16;j++){
      const angle=j*Math.PI/8,q=rim+.195*Math.cos(angle),z=cz+.195*Math.sin(angle)
      box(q,3.05,z,.098,.043,.097,red)
      if(!(j%2))box(q,2.87,z,.018,.34,.018,ivory)
    }
    for(const z of [-14.43,-8.9,-4.7,-.27])box(x+k*.19,1.16,z,.2,2.31,2.85,navy,'furniture')
  }
  for(let i=0;i<7;i++){
    const x=-16.6+i*5.68
    box(x,7.38,cz,.24,.6,(south-north)*scale,steel)
    for(const z of [north,south]){
      const k=z===north?1:-1
      sign(x,5.17,z+k*.112,2.05,3.22,z===north?0:2,String(12+i),'banner')
    }
  }
  sign(.1,4.9,south-.114,8.05,1.64,2,'WESTBRIDGE','club')
  for(let x=l+2;x<r;x+=4.2)for(let z=t+1.47;z<b;z+=3.45){
    const court=x>west&&x<east&&z>north&&z<south
    const y=court?6.96:roof-.09
    const width=court?2.95:1.62
    box(x,y,z,width,.12,.44,steel)
    box(x,y-.072,z,width-.1,.03,.35,0xf6ffff,'','light')
    lamps.push([x*scale,y,z*scale])
  }
  return {bounds,rooms,parts,signs,solids,doors,lamps,spawn:{x:13.1*scale,y:0,z:12.87*scale,yaw:-.22,pitch:-.02}}
}
