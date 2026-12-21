import { beam } from '../torch.js'
import * as THREE from 'three'
import { texture, randomStream } from '../scenery/paint.js'

// Labels share a small atlas. The original exports reference unpacked atlases
// so we assign each product a complete face rather than a random piece of one.
const brands = ['RIDGE','Golden','PIER 9','NORTH','MILLS','ORIGINAL','OAK','Deli']
const papers = ['#842320','#c6a14a','#21444b','#b8b8a4','#50432d','#6d3228','#394e38','#a5805a']
export function wrappers() {
  return texture(1024,512,ctx=>{
    for(let i=0;i<8;i++){
      ctx.save()
      ctx.translate((i%4)*256, i<4?0:256)
      ctx.fillStyle=papers[i]
      ctx.fillRect(0,0,256,256)
      const ink = i%2?'#27241e':'#eee6cf'
      ctx.fillStyle=ink
      ctx.fillRect(0,10,256,4)
      ctx.fillRect(0,235,256,6)
      ctx.fillRect(18,133,220,2)
      ctx.textAlign='center'
      ctx.font='600 22px "Barlow Condensed"'
      ctx.fillText('•    CLASSIC    •',128,51)
      ctx.font='900 75px "Barlow Condensed"'
      ctx.fillText(brands[i],128,115,222)
      ctx.font='600 19px "Barlow Condensed"'
      ctx.fillText(i%2?'ORIGINAL RECIPE':'NATURAL FLAVOR',128,162)
      for(let j=0;j<5;j++)ctx.fillRect(37,178+j*7,171-j*4,3)
      const shade = ctx.createLinearGradient(0,0,256,0)
      shade.addColorStop(0,'#0f101393')
      shade.addColorStop(.24,'#fffdee19')
      shade.addColorStop(.75,'#ffffff00')
      shade.addColorStop(1,'#04050784')
      ctx.fillStyle=shade
      ctx.fillRect(0,0,256,256)
      ctx.restore()
    }
  })
}

export function projectedUV(points, index, food) {
  const limits = new THREE.Box3(),v = new THREE.Vector3()
  if(food) for (let p=0;p<points.length;p+=5) limits.expandByPoint(v.fromArray(points,p))
  const span = limits.getSize(new THREE.Vector3())
  return (p,normal) => {
    const x=points[p],y=points[p+1],z=points[p+2]
    const side = Math.abs(normal.x)>Math.abs(normal.z)
    if (!food) return [(side && Math.abs(normal.y)<.7 ? z:x)*.42,(Math.abs(normal.y)>.7 ? z:y)*.42]
    const u = side ? (z-limits.min.z)/(span.z || 1) : (x-limits.min.x)/(span.x || 1)
    const v = (y-limits.min.y)/(span.y || 1)
    const reverse = side ? normal.x>0 : normal.z<0
    return [(index%4+.01+.98*(reverse?1-u:u))/4,(1-(index>>2)%2+.01+.98*v)/2]
  }
}

export function worn(name) {
  const random = randomStream(829)
  const tile = /Tiles|Ceiling/.test(name)
  const brick = /Concrete|Brick/.test(name)
  return texture(512,512,(ctx,w,h)=>{
    ctx.fillStyle = '#cfcfcf'
    ctx.fillRect(0,0,w,h)
    if (tile || brick) {
      const dx = brick ? 96 : 64, dy = brick?32:64
      ctx.fillStyle = '#74736e'
      ctx.fillRect(0,0,w,h)
      for (let y=0;y<h;y+=dy) for(let x=(y/dy%2 && brick ? -dx/2:0);x<w;x+=dx){
        const l = 182+random()*42|0
        ctx.fillStyle='rgb('+l+','+l+','+(l-4)+')'
        ctx.fillRect(x+1,y+1,dx-2,dy-2)
        ctx.fillStyle='#ffffff45'
        ctx.fillRect(x+1,y+1,dx-2,1)
      }
    }
    for (let j=0;j<160;j++){
      const x=random()*w,y=random()*h,r=1+random()**2*54
      const g=ctx.createRadialGradient(x,y,0,x,y,r)
      g.addColorStop(0,random()>.7?'#fffbed11':'#1416110e')
      g.addColorStop(1,'#16171400')
      ctx.fillStyle=g
      ctx.fillRect(x-r,y-r,r*2,r*2)
    }
    const pixels=ctx.getImageData(0,0,w,h)
    for(let i=0;i<pixels.data.length;i+=4){
      const value = (random()-.5)*(brick?29:tile?9:18)
      for(let j=0;j<3;j++) pixels.data[i+j]+=value
    }
    ctx.putImageData(pixels,0,0)
  })
}

// Bake the horizontal lighting terms into 256 KiB instead of recalculating
// them for every fragment. Height, reflections and police lights stay live.
let lightMap
function roomLight() {
  if (lightMap) return lightMap
  const size=256, bytes=new Uint8Array(size*size*4)
  const smooth=THREE.MathUtils.smoothstep
  const mod=THREE.MathUtils.euclideanModulo
  for(let j=0;j<size;j++) for(let i=0;i<size;i++) {
    const x=(i+.5)/16-3, z=(j+.5)/16-28
    const u=(mod(x-.04,2.57)-1.285)*.64
    const v=(mod(z+19.5,4.25)-2.125)*.41
    const tube=Math.max(0,1-Math.hypot(u,v))
    const wall=Math.min(x+1.33,10.42-x,-14.34-z,z+24.72)
    const shadow=.32+.68*smooth(wall,-.1,1.4)
    const shelf=Math.max(Math.abs(x-2.95)-2.43,Math.min(Math.abs(z+17.56),Math.abs(z+20.69))-.56)
    const k=(j*size+i)*4
    bytes[k] = Math.round(127.5*shadow*(.6+tube*1.04))
    bytes[k+1] = Math.round(255*(.16+.84*smooth(shelf,0,.78)))
    bytes[k+2] = Math.round(255*smooth(x,1.5,8))
    bytes[k+3] = Math.round(255*shadow)
  }
  lightMap = new THREE.DataTexture(bytes,size,size)
  lightMap.magFilter = lightMap.minFilter = THREE.LinearFilter
  lightMap.needsUpdate=true
  return lightMap
}

export const siren = { value: 0 }
export function litStore(material,name) {
  material.userData.plaster = { value: name==='Plaster' ? 1 : 0 }
  material.onBeforeCompile = shader=>{
    shader.uniforms.room = {value:roomLight()}
    shader.uniforms.plaster = material.userData.plaster
    shader.uniforms.siren = siren
    shader.uniforms.torch = beam
    shader.vertexShader = 'varying vec3 site;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nsite = (modelMatrix*vec4(position,1.)).xyz;')
    shader.fragmentShader = 'uniform sampler2D room; uniform float plaster; uniform float siren; uniform float torch; varying vec3 site;\n'+shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 p = site;
      float base = smoothstep(0.1,1.8,p.y);
      if (p.z < -14.32 && p.x < 10.5 && p.x > -1.55) {
        vec4 lighting = texture2D(room,(p.xz+vec2(3.,28.))*.0625);
        float falloff = lighting.r*(1.08+.92*base);
        if (p.y<.24) falloff *= lighting.g;
        vec3 fluorescent = mix(vec3(.50,.75,.84),vec3(1.,.82,.67),lighting.b);
        outgoingLight *= fluorescent*(.12+falloff);
        if (plaster>.5) {
          if(p.y<1.17) outgoingLight *= vec3(.13,.36,.36);
          if(abs(p.y-1.24)<.028) outgoingLight *= vec3(.82,.19,.08);
          if(abs(p.y-1.32)<.027) outgoingLight *= vec3(.078,.32,.30);
        }
        if(p.y<.15) {
          vec2 bounce = (cameraPosition.xz-p.xz)/(cameraPosition.y-.12);
          vec2 uv = p.xz - bounce*3.8;
          vec2 lamp = abs(mod(uv-vec2(.04,-19.5),vec2(2.57,4.25))-vec2(1.285,2.125));
          outgoingLight += vec3(.11,.15,.13)*lighting.a*exp(-dot(lamp*vec2(4.,1.4),lamp*vec2(4.,1.4)));
        }
      } else {
        float entry = exp(-.055*dot(p.xz-vec2(6.,-14.),p.xz-vec2(6.,-14.)));
        float roof = smoothstep(1.,4.3,p.y);
        float flash = exp(-.029*dot(p.xz-vec2(2.4,-7.),p.xz-vec2(2.4,-7.)));
        vec3 wash = mix(vec3(.97,.065,.035),vec3(.045,.21,1.25),siren);
        outgoingLight *= vec3(.12,.19,.25)+vec3(.11,.29,.27)*roof+entry*vec3(.89,.59,.34)+flash*wash*.95;
        outgoingLight *= .49+.51*base;
      }
      if (torch>.5) outgoingLight*=1.+3.1*smoothstep(.9,.992,-normalize((viewMatrix*vec4(site,1.)).xyz).z);
      #include <opaque_fragment>
    `)
  }
  return material
}
