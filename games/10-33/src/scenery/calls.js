import * as THREE from 'three'
import { box, batch, label, panel, glow, group, randomStream } from './paint.js'
import { Hinges } from '../doors.js'
import { CollisionWorld } from '../collision.js'
import { worn } from '../models/store-materials.js'
import { lightStation } from '../level.js'
import { beam } from '../torch.js'

const at=(x,z,y=0)=>new THREE.Vector3(x,y,z)
const night=0x202534, brass=0xcf9251, white=0xffedce, wood=0x81523c
let grain
// Pigment and pools of fluorescent light share a single pass per room.
// World-space coordinates keep the grain at the same scale across walls.
function finish(g) {
  const mesh=batch(g)
  grain ??= worn('grain')
  grain.wrapS=grain.wrapT=THREE.RepeatWrapping
  mesh.material.onBeforeCompile=s=>{
    s.uniforms.grain={value:grain}
    s.uniforms.torch=beam
    s.vertexShader='varying vec3 pt; varying vec3 norm;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      pt=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
      norm=abs(normalize(mat3(modelMatrix*instanceMatrix)*normal));`)
    s.fragmentShader='uniform sampler2D grain; uniform float torch; varying vec3 pt; varying vec3 norm;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 uv=norm.y>.55 ? pt.xz : vec2(norm.x>.55 ? pt.z : pt.x,pt.y);
      vec2 lamp=mod(pt.xz+vec2(2.5,2.),vec2(5.,4.))-vec2(2.5,2.);
      float light=1.23-.69*smoothstep(.25,3.6,length(lamp));
      float grit=texture2D(grain,uv*.41).r;
      outgoingLight *= (.36+grit)*light*(.67+.33*smoothstep(0.,1.3,pt.y));
      if (torch>.5) outgoingLight*=1.+3.1*smoothstep(.90,.992,-normalize((viewMatrix*vec4(pt,1.)).xyz).z);
      #include <opaque_fragment>`)
  }
  return mesh
}
const designs = [
  null,
  [0xc8ad8f,0x693444,0x423843,'MIRADOR   /   MOTOR LODGE'],
  [0xb3997f,0x5b4739,0x795c46,'422   WREN'],
  [0x626879,0x9a2a38,0x33364a,'K S L V   •   CHANNEL 8'],
  [0xc8d2c2,0x317075,0x8c9b95,'COUNTY GENERAL   /   EAST'],
  [0xb3aba3,0x7c4045,0xab967d,'CANYON PLAZA'],
  [0x9b8462,0x582b2d,0x463a34,'LOMA CHAPEL'],
  [0x818477,0x384557,0x434852,'TRAINING   /   01'],
]

export function buildCall(scene,id) {
  const root=group(scene), shell=group(root), solids=new THREE.Group(), doors=new Hinges()
  const [plaster,trim,floor,name]=designs[id]
  const random=randomStream(id*145)
  const zones=[], people=[], roles=[], pickups=[]
  const add=(x,z,role=null,y=0)=>{ people.push(at(x,z,y)); roles.push(role) }
  const paint=(color,x,y,z,w,h,d)=>box(shell,color,x,y,z,w,h,d)
  function solid(g,color,x,y,z,w,h,d) {
    box(solids,0,x,y,z,w,h,d)
    return box(g,color,x,y,z,w,h,d)
  }
  const block=(...args)=>solid(shell,...args)
  const sign=(text,x,y,z,w,h=.43,color='#28313b')=>panel(shell,label(text,'#fff0ce',color),x,y,z,w,h)
  function lamp(x,z,y=3.08) {
    paint(night,x,y-.08,z,2,.12,.53)
    paint(0xfff3d4,x,y-.155,z,1.92,.048,.465)
    glow(shell,id===3?0x6cabff:0xffd491,x,y-.26,z,3.7,1.7,.27)
  }
  function partition(x,z,w,y=0) {
    block(plaster,x,y+1.56,z,w,3.12,.17)
    paint(trim,x,y+.53,z,w,1.05,.184)
    paint(brass,x,y+1.09,z,w,.033,.193)
    paint(night,x,y+.07,z,w,.14,.201)
  }
  function entrance(x,z,w,title,y=0) {
    const gap=1.23
    for (const side of [-1,1]) {
      partition(x+side*(w+gap)/4,z,(w-gap)/2,y)
      paint(night,x+side*(gap/2+.04),y+1.21,z,.093,2.42,.235)
    }
    block(plaster,x,y+2.76,z,gap,.72,.17)
    paint(night,x,y+2.41,z,gap+.16,.096,.22)
    const leaf=new THREE.Group()
    box(leaf,trim,x,y+1.19,z,gap-.008,2.38,.086)
    for (const side of [-1,1]) {
      box(leaf,night,x,y+.21,z,1.13,.32,.1)
      box(leaf,brass,x+.46,y+1.03,z+side*.06,.081,.24,.046)
      box(leaf,white,x+.4,y+1.07,z+side*.09,.206,.036,.045)
      panel(leaf,label(title,'#fff2cd','#262939'),x,y+1.74,z+side*.048,.94,.236,side<0?Math.PI:0)
    }
    finish(leaf)
    return doors.add(root,leaf,title)
  }
  function desk(g,x,z,y,screen=true) {
    solid(g,wood,x,y+.44,z,2.01,.88,.74)
    box(g,0xceaa7f,x,y+.91,z,2.1,.075,.83)
    if (!screen) return
    box(g,night,x-.32,y+1.26,z,.77,.63,.52)
    box(g,id===3?0x558da6:0x263147,x-.32,y+1.27,z+.265,.684,.51,.035)
    for(let i=0;i<5;i++) box(g,0x92cfae,x-.45,y+1.43-i*.058,z+.29,.27+random()*.13,.013,.012)
    box(g,0x3c3f42,x+.4,y+.984,z+.28,.43,.069,.19)
  }
  function bed(g,x,z,y) {
    solid(g,night,x,y+.23,z,2.28,.46,1.42)
    box(g,white,x,y+.55,z,2.27,.235,1.42)
    box(g,id===4?0x55919a:trim,x+.29,y+.613,z,1.61,.183,1.44)
    box(g,0xfff3d9,x-.79,y+.745,z,.48,.17,1.04)
    box(g,wood,x-1.19,y+.6,z,.12,1.15,1.5)
  }
  function stock(g,x,z,y) {
    solid(g,night,x,y+1.05,z,2.2,2.1,.45)
    for(let j=0;j<4;j++) {
      box(g,brass,x,y+.23+j*.49,z,2.21,.046,.5)
      for(let k=-4;k<=4;k++) {
        const hue=[trim,0xfed68a,0x495174,0xa47655,0x8c3931][Math.floor(random()*5)]
        box(g,hue,x+k*.222,y+.444+j*.49,z+.11,.202,.36,.31)
        box(g,white,x+k*.222,y+.39+j*.49,z+.27,.166,.061,.02)
      }
    }
  }
  // Furniture alone may be hidden behind a closed opaque leaf. Walls, floors
  // and collision always exist, and the group is restored before the first swing.
  function room(title,x,z,w,d,kind,y=0) {
    const g=group(root)
    const door=entrance(x,z,w,title,y)
    partition(x,z-d,w,y)
    for(const side of [-1,1]) {
      block(plaster,x+side*w/2,y+1.56,z-d/2,.17,3.12,d)
      paint(trim,x+side*w/2,y+.4,z-d/2,.183,.8,d)
    }
    paint(floor,x,y+.008,z-d/2,w,.016,d)
    paint(plaster,x,y+3.13,z-d/2,w,.1,d)
    lamp(x,z-d*.51,y+3.08)
    const left=x-w/2+1.53, right=x+w/2-1.43, back=z-d+.92
    for(const side of [-1,1]) {
      box(g,night,x+side*1.48,y+2.06,z-d+.113,1.48,.76,.047)
      box(g,id===4?0x688792:0x614553,x+side*1.48,y+2.06,z-d+.149,1.34,.64,.046)
      box(g,0xc19d71,x+side*1.48,y+1.91,z-d+.18,1.34,.29,.02)
    }
    if (kind==='bed') {
      bed(g,left,back,y)
      desk(g,right,back,y)
      if (id===4) {
        box(g,0xc8c7b6,left+.94,y+1.2,back,.063,2.4,.063)
        box(g,0x87d8f6,left+.85,y+2.12,back,.22,.36,.13)
      }
    } else if (kind==='studio') {
      desk(g,left,back,y)
      for (let i=0;i<3;i++) for (let j=0;j<3;j++) {
        box(g,night,right+(i-1)*.78,y+1.2+.58*j,back-.38,.77,.57,.36)
        box(g,[0x5daec5,0x889daf,0x444960,0xc15b6a][(i+j)%4],right+(i-1)*.78,y+1.2+.58*j,back-.17,.68,.48,.068)
      }
      solid(g,0x38394b,right,y+.48,back+.34,2.47,.96,.77)
    } else if (kind==='shop') {
      stock(g,left,back-.41,y)
      stock(g,right,back-.41,y)
      desk(g,right,z-2.12,y,false)
    } else {
      desk(g,left,back,y,kind!=='chapel')
      stock(g,right,back-.35,y)
    }
    finish(g)
    zones.push({door,g,x,z,w,d,y})
  }
  function pew(x,z,w) {
    block(wood,x,.29,z,w,.58,.71)
    paint(0x653134,x,.6,z,w,.09,.69)
    block(wood,x,.75,z+.3,w,.61,.146)
  }
  function boundary(w,z1,z2,ceiling=true) {
    const depth=z2-z1, z=(z1+z2)/2
    block(floor,0,-.12,z,w,.24,depth)
    for (const side of [-1,1]) {
      block(plaster,side*w/2,1.57,z,.21,3.14,depth)
      paint(trim,side*w/2,.58,z,.23,1.16,depth)
      for (let i=z1+1;i<z2;i+=2.4) paint(night,side*(w/2-.14),1.55,i,.15,3.1,.14)
    }
    partition(0,z2,w)
    if (ceiling) paint(plaster,0,3.17,z,w,.16,depth)
    for(let i=z1+.1;i<z2;i+=.73) paint(0x3e3942,0,.002,i,w,.004,.012)
    for(let i=.365;i<w/2;i+=.73) for(const side of [-1,1]) paint(0x3e3942,i*side,.002,z,.012,.004,depth)
  }
  let spawn=at(0,6.9), focus=at(0,-7), officer
  if (id===1) {
    boundary(21,-9.7,9,false)
    for (let i=-1;i<=1;i++) {
      for (let j=0;j<=1;j++) {
        const x=i*6.8+1.98,y=j*3.24+1.5
        paint(night,x,y,-2.86,1.94,1.27,.08)
        for(let k=0;k<11;k++) paint(0x966c50,x,y+.54-k*.108,-2.79,1.83,.078,.08)
        paint(0xffcd85,x,y,-2.808,1.77,1.17,.048)
        paint(white,x-3.02,y+.51,-2.806,.23,.37,.17)
        glow(shell,0xff994b,x-3.02,y+.52,-2.61,2.1,2.5,.56)
      }
    }
    for (let j=0;j<2;j++) {
      const y=j*3.24
      for(const i of [-1,0,1]) room(String((j+1)*100+14+i),i*6.8,-3,6.8,6.4,'bed',y)
      block(0x837865,0,y+3.17,-4.83,20.8,.14,9.74)
      for (let i=-10;i<=10;i+=4) paint(trim,i,y+1.55,-.39,.19,3.1,.19)
    }
    // Walk up the exposed flight from the left of the courtyard.
    for (let i=0;i<20;i++) {
      const h=(i+1)*.162
      block(0x958777,-8+i*.36,h/2,1.02,.36,h,1.82)
      paint(brass,-8.146+i*.36,h+.005,1.02,.059,.01,1.83)
    }
    block(floor,-.06,3.15,1,1.96,.18,2.12)
    for (const side of [-1,1]) {
      block(trim,side*5.76,3.76,.025,9.3,1.04,.14)
      paint(brass,side*5.76,4.31,.025,9.37,.079,.16)
    }
    sign('M I R A D O R',0,5.97,-.22,5.6,.67,'#8d2634')
    sign('UPSTAIRS   ←',-4.7,3.76,.11,2.48)
    add(7.48,-6.4,['wary','nervous'])
    add(-5.86,-6.2)
    const fugitive=Math.floor(Math.random()*3)-1
    for(const i of [-1,0,1]) add(i*6.8+.93,-6.12,i===fugitive?['felon']:null,3.24)
    pickups.push(at(6.93,1.21))
  } else if (id===2) {
    boundary(12,-11,8)
    room('BEDROOM',-2.94,-4.45,5.88,6.15,'bed')
    room('STUDY',2.94,-4.45,5.88,6.15,'office')
    entrance(0,3.45,12,'422')
    pew(-3.45,.5,3.44)
    desk(shell,3.45,-2.34,0)
    for(const x of [-2.44,2.44]) {
      paint(wood,x,1.72,3.56,1.76,1.97,.13)
      paint(0x253343,x,1.72,3.638,1.5,1.62,.059)
      paint(wood,x,1.72,3.671,1.5,.08,.074)
      paint(wood,x,1.72,3.671,.08,1.62,.078)
      for(const side of [-1,1]) paint(trim,x+side*.76,1.64,3.768,.32,2.21,.11)
      glow(shell,0xec8c56,x,2.51,3.91,2.77,2.3,.25)
    }
    lamp(0,5.49); lamp(-2,-1); lamp(3,1.49)
    add(-3.74,-7.1,['volatile','nervous'])
    add(-1.62,-7.64)
    add(3.74,-7.17)
    officer=2
    add(3.81,.91,['wary','deceptive'])
    pickups.push(at(-4.6,5.2))
  } else if (id===3) {
    boundary(21,-13,9)
    for(const [i,n] of ['CONTROL','STUDIO A','TAPE ROOM'].entries()) room(n,(i-1)*6.9,-5.9,6.9,6.98,i===2?'shop':'studio')
    entrance(0,3.74,21,'NEWSROOM')
    for(const x of [-6,-3,3,6]) {
      desk(shell,x,-2.66,0)
      desk(shell,x,1.37,0)
      lamp(x,-.78)
    }
    lamp(0,6.1)
    sign('ON AIR',0,2.75,3.87,1.87,.42,'#b51021')
    add(-7.32,-9,['aggressive'])
    add(-1.56,-9.5)
    add(1.44,-8.7,['vest','defiant','felon'])
    add(7.55,-9.24)
    add(4.65,-.67,['nervous'])
    pickups.push(at(-4.36,5))
  } else if (id===4) {
    boundary(24,-9.1,8)
    for(let i=0;i<4;i++) room('WARD '+(12+i),-9+i*6,-2.21,5.96,6.63,'bed')
    for(const x of [-9,-3,3,9]) {
      lamp(x,.25); lamp(x,5.82)
      for (const i of [-1,1]) {
        const k=x+i*1.93
        paint(night,k,1.84,-2.07,1.06,1.17,.075)
        paint(0xe1d6ba,k,1.84,-2.023,.96,1.07,.036)
        for(let j=0;j<5;j++) paint(0x68837d,k,2.1-.085*j,-1.999,.49+random()*.24,.022,.014)
        paint(0x98413e,k,1.55,-1.997,.28,.077,.018)
        paint(0x98413e,k,1.55,-1.994,.077,.28,.018)
      }
      for(let i=0;i<3;i++) {
        const k=x+1.31*(i-1)
        paint(night,k,1.98,7.886,1.26,1.45,.09)
        paint(0x364960,k,1.98,7.83,1.19,1.3,.035)
      }
    }
    for(const x of [-4,4]) { desk(shell,x,3,0); pew(x*2,5.8,3.2) }
    sign('EMERGENCY   +',0,2.61,-2.08,3.43,.51,'#803335')
    add(-8.2,-5.79,['felon'])
    add(-3.84,-5.65)
    add(3.83,-5.83,['deceptive','volatile'])
    add(1.91,-5.6)
    add(8.53,-5.06)
    pickups.push(at(6.5,3.44))
    spawn=at(9.35,1.2);focus=at(-6,1)
  } else if (id===5) {
    boundary(32,-12,10)
    for(const [i,n] of ['CASSETTE','GOLD RUSH','SUNSET','CAMERA CO.'].entries()) room(n,(i-1.5)*8,-4.4,7.96,7.4,'shop')
    for(const x of [-12,-4,4,12]) {
      lamp(x,0); lamp(x,6.2)
      block(trim,x,.41,2.45,2.66,.82,2)
      for(let k=-1;k<=1;k++) paint(0x39544a,x+k*.7,1.18,2.45,.78,.85,.86)
      paint(trim,x,2.41,-4.28,6.67,.16,.48)
      pew(x,6.16,3.5)
    }
    desk(shell,0,1,0)
    sign('LAST CHANCE   /   50% OFF',0,2.66,.94,5.16,.7,'#9c2c39')
    add(-12.52,-.8,['aggressive']); add(13.47,-1.74,['aggressive'])
    add(-3.32,-7.26,['nervous','deceptive'])
    add(-11.32,-7.5);add(5.17,-7.28);add(-6,3.89);add(8.77,4.09)
    pickups.push(at(0,1.04,.95))
  } else if (id===6) {
    boundary(20,-15,9)
    room('ANNEX',-6.56,-8,6.55,6.56,'chapel')
    room('VESTRY',0,-8,6.55,6.56,'chapel')
    room('CHOIR',6.56,-8,6.55,6.56,'chapel')
    entrance(0,4.46,20,'NAVE')
    for(const x of [-4,4]) {
      for(let z=-3.6;z<3.68;z+=1.82) pew(x,z,5.15)
      lamp(x,-4.9); lamp(x,2.1)
    }
    for(const x of [-8.14,8.14]) for(let z=-6;z<4;z+=2.15) {
      block(wood,x,1.52,z,.31,3.04,.32)
      for(let j=-2;j<=2;j++) paint(j%2?0x783d35:0x3a5065,x*1.21,1.64,z+j*.235,.19,1.87-Math.abs(j)*.36,.218)
    }
    for (const x of [-2.2,2.2]) {
      paint(wood,x,1.55,4.57,.77,3.1,.23)
      paint(brass,x,1.76,4.7,.098,1.2,.053)
      paint(brass,x,2.06,4.7,.57,.092,.053)
      glow(shell,0xff964d,x,2.06,4.94,1.9,2.1,.39)
    }
    lamp(0,6.8)
    desk(shell,0,-5.65,0,false)
    add(-7.06,-11.22); add(-5.24,-11.52)
    add(.95,-11.3,['felon'])
    add(6.46,-11.3,['volatile','wary'])
    add(4.94,-10.5)
    add(-.85,-4.44,['aggressive'])
    pickups.push(at(6.9,6))
  } else {
    boundary(10,-8,8)
    room('PRACTICE',0,-.7,9.8,7,'office')
    lamp(0,3)
    add(-1.8,-3.67,['training']); add(1.88,-3.5)
    pickups.push(at(1.1,3.5))
  }
  if (id!==1) sign(name,0,2.75,id===2?3.57:id===3?-.42:id===6?4.59:-.57,Math.min(5,name.length*.278))
  finish(shell)
  const world=new CollisionWorld(solids)
  world.doors=doors
  scene.fog=new THREE.FogExp2(id===6?0x2c2022:0x212838,.03)
  scene.background=new THREE.Color(id===1?0x121e2e:0x282730)
  lightStation(scene,{spawn,focus})
  function visibility(p) {
    for(const {door,g,x,z,w,d,y} of zones) {
      g.visible=!!(door.opening || door.goal) || (p.y>=y && p.y<y+3.2 && Math.abs(p.x-x)<=w/2+.3 && p.z<=z+.3 && p.z>=z-d-.3)
    }
  }
  return {root,world,people,roles,pickups,spawn,focus,officer,visibility,upper:id===1,drill:id===7}
}
