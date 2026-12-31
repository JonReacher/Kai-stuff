import {edit} from './edit.mjs'
import {mallLight, shadeTiles} from './light.mjs'

// The existing sun depth texture covers the whole building. Use one tap for
// small architectural surfaces. Keep the four-tap filter on the main floor.
const shadowFilter = `
 // Interpolate visibility rather than depth to avoid stairsteps along
 // the skylight ribs. Shadow samples remain in the original light space.
 const vec2 dim=vec2(2048.,3072.);
 vec2 cell=proj.xy*dim-.5;
 vec2 uv=(floor(cell)+.5)/dim;
 vec2 delta=fract(cell);
 vec2 px=1./dim;
 vec4 depth=vec4(texture2D(sunDepth,uv).r,texture2D(sunDepth,uv+vec2(px.x,0.)).r,
                 texture2D(sunDepth,uv+vec2(0.,px.y)).r,texture2D(sunDepth,uv+px).r);
 vec4 lit=smoothstep(vec4(proj.z-.001),vec4(proj.z-.0003),depth);
 vec2 row=mix(lit.xz,lit.yw,delta.x);
 return mix(row.x,row.y,delta.y);
 `

const surfaces = `
  vec3 proj=(sunMatrix*vec4(wp,1.)).xyz*.5+.5;
  bool gallery=abs(wp.y-5.6)<.002;
  float sun=gallery?lightAt(wp):smoothstep(-.00025,.00025,texture2D(sunDepth,proj.xy).x-proj.z+.00065);
  float h=mod(wp.y+.025,5.6);
  float side=smoothstep(8.,15.,abs(wp.x));
  float dx=abs(abs(wp.x)-12.225)-2.075;
  vec2 offset=vec2(dx,mod(wp.z,4.)-2.);
  float glow=max(0.,1.-dot(offset,offset)*.32);
  glow=glow*glow*smoothstep(2.7,4.85,h);
  float trim=.61+.39*smoothstep(0.,.66,h);
  outgoingLight*=mix(vec3(.36,.50,.67),vec3(1.46,1.26,1.02),sun)*trim;
  outgoingLight+=diffuseColor.rgb*(side*vec3(.095,.09,.085)+glow*vec3(.97,.51,.20));
  // Carry the stone pattern and contact lighting up onto the gallery.
  if(gallery){
    vec2 uv=wp.xz/vec2(48.,120.)+.5;
    vec3 lamps=texture2D(mallLight,uv).rgb;
    vec2 tile=wp.xz/1.6;
    vec2 d=abs(fract(tile-.5)-.5);
    vec2 seam=smoothstep(vec2(.002),vec2(.003)+fwidth(tile),d);
    outgoingLight+=lamps.b*vec3(.29,.17,.075);
    outgoingLight*=(.74+.26*seam.x*seam.y)*(1.-.61*lamps.g);
  }
  `

// Approximate the broad highlight of the skylight on honed stone. The soft
// edges depend on the viewing angle, even when live reflections are disabled.
const stone = `
 float sun=lightAt(wp);
 vec2 bars=vec2(p.x*.43+.3,p.y*.32+p.x*.1);
 sun*=.80+.20*line(bars.x,.022)*line(bars.y,.027);
 float sky=1.-smoothstep(6.,12.,abs(p.x));
 sky*=1.-smoothstep(43.,50.,abs(p.y));
 sky*=smoothstep(1.,6.,abs(p.y+2.));
 vec3 lamps=texture2D(mallLight,p/vec2(48.,120.)+.5).rgb;
 vec3 base=mix(vec3(.075,.091,.12),vec3(.17,.22,.28),sky);
 base+=sun*sky*vec3(.84,.55,.29)+lamps.b*vec3(.30,.175,.078);
 base*=mix(vec3(1.),vec3(.18,.24,.32),band);
 base*=.57+stone*.67;
 vec3 eye=cameraPosition-wp;
 float grazing=1.-clamp(eye.y/length(eye),0.,1.);
 vec2 roof=p-eye.xz*(13./max(.3,eye.y));
 float panel=(1.-smoothstep(6.,13.,abs(roof.x)))*(1.-smoothstep(38.,61.,abs(roof.y)));
 float sheen=(.32+stone.r)*grazing*grazing;
 base+=vec3(.27,.38,.52)*panel*sheen*sky;
 base+=vec3(.12,.075,.04)*lamps.b*sheen;
 edge*=1.-.61*lamps.r;
 `

// A baked falloff on the original facade and a broad highlight along the
// crosswalk. No shadow map or second scene in the parking lot.
function parkingLight(material, road) {
  material.customProgramCacheKey = () => road ? 'asphalt' : 'facade'
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 lotPos;\n' + shader.vertexShader.replace('#include <project_vertex>',
      'lotPos=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;\n#include <project_vertex>')
    const lighting = road ? `
      vec2 p=lotPos.xz;
      float lane=1.-smoothstep(1.,5.,abs(p.x));
      float pool=1.-smoothstep(0.,6.,abs(p.y+10.6));
      outgoingLight*=vec3(.71,.94,1.32)*(.58+.42*lane);
      outgoingLight+=diffuseColor.rgb*vec3(.32,.21,.11)*pool;
      float stripe=1.-smoothstep(.0,2.8,abs(p.x-.17*p.y));
      outgoingLight+=vec3(.061,.041,.023)*stripe*pool;
    ` : `
      float shade=smoothstep(.1,2.6,lotPos.y);
      outgoingLight*=mix(vec3(.51,.68,.89),vec3(1.02,1.,1.04),shade);
      if(lotPos.z< -16. && abs(lotPos.x)<10.5){
        float lamp=max(0.,1.-abs(mod(lotPos.x+.75,1.5)-.75)*1.25);
        float wash=max(0.,1.-abs(lotPos.y-4.3)*.38);
        wash*=max(0.,1.-abs(lotPos.z+17.1)*.45);
        outgoingLight+=vec3(.18,.085,.025)*wash*wash*lamp;
        outgoingLight+=vec3(.043,.021,.006)*max(0.,1.-abs(lotPos.y-7.4));
      }
    `
    shader.fragmentShader = 'varying vec3 lotPos;\n' + shader.fragmentShader.replace(
      '#include <opaque_fragment>', lighting + '\n#include <opaque_fragment>')
  }
}

export function patchLighting(source) {
  const {replace, block, finish} = edit(source)
  replace('function V0(A,e){', [mallLight, shadeTiles, parkingLight, 'function V0(A,e){'].join('\n'))
  replace('H={sunDepth:{value:Se}', 'H={mallLight:{value:null},sunDepth:{value:Se}')
  replace(' uniform sampler2D sunDepth;', ' uniform sampler2D mallLight;\n uniform sampler2D sunDepth;')
  replace('const Fe=[m.map,u,we,lt,Se];', `const Fe=[m.map,u,we,lt,Se];
  const baked=mallLight(i.blocks)
  if(e.cpu)Y._floorLight=baked
  else {
    const tex=new $i(baked.data,baked.width,baked.height)
    tex.magFilter=tex.minFilter=dn
    tex.needsUpdate=true
    H.mallLight.value=tex
    Fe.push(tex)
  }
  `)
  replace('t.tiles(P,k(rn.Marble)),t.mip(P)', 't.tiles(P,k(rn.Marble)),shadeTiles(n.buffer,P,N._floorLight),t.mip(P)')
  block(' vec2 px=vec2(.00048828,.00032552);', '}`;a.onBeforeCompile', shadowFilter)
  block('  float sun=lightAt(wp);', '#include <opaque_fragment>', surfaces)
  block(' float sun=.18+.82*lightAt(wp);', 'vec2 s=vec2(.002,.003)', stone)
  replace('vec3(.54,.46,.37),smoothstep(20.,140.,length(cameraPosition-wp))*.46',
    'vec3(.37,.45,.54),smoothstep(24.,140.,length(eye))*.42')
  // Glass panes are closed thin boxes. One front face avoids a second Phong
  // pass, with less milky glass over shop displays and people.
  replace('new Ks({transparent:!0,opacity:.21,depthWrite:!1,side:Ft,shininess:45})',
    'new Ks({transparent:true,opacity:.26,depthWrite:false,side:qn,shininess:65})')
  replace('new er(15321502,.0143),A.add(new Ia(16774122,12562345,1.66))',
    'new er(0xbbcbda,.0096),A.add(new Ia(0xe0efff,0xa39286,1.55))')
  replace('new Js(16768944,2.15)', 'new Js(0xffe1b2,2.48)')
  replace('new Js(11590143,.95)', 'new Js(0x99caff,1.09)')
  replace('color:new Ke(1.5,1.38,1.25)', 'color:new Ke(1.04,1.15,1.27)')
  // Tint static surfaces for the CPU path without adding per-pixel shader work.
  replace('new Ke(F),D])}function v(D,U', 'e.cpu&&U===a?new Ke(F).multiplyScalar(.96).multiply(coolStone):new Ke(F),D])}function v(D,U')
  replace('function V0(A,e){let t=71817', 'function V0(A,e){const coolStone=new Ke(.79,1,1.31);let t=71817')
  replace('shininess:14,specular:1907998,side:Ft});for(let i in fA.meshes)',
    `shininess:28,specular:0x343b48,side:Ft})
    n.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
        'float rim=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);' +
        'outgoingLight+=vec3(.045,.067,.09)*rim*rim;\\n#include <opaque_fragment>')
    };for(let i in fA.meshes)`)
  replace('new Ia(16773855,10790313,1.94)', 'new Ia(0xdcecff,0xa19692,1.8)')
  replace('16767661,3.25],[[2,.7,1],13690111,2.14','0xffdaaa,3.72],[[2,.7,1],0xb1d8ff,2.42')
  replace('new Js(16765597,2.92)', 'new Js(0xffd497,3.48)')
  replace('new Ia(16773599,10193299,1.45)', 'new Ia(0xd8eaff,0x867284,1.63)')
  replace('R.repeat.set(14,12),C(0,-.097,1,62,.19,55,8551289,new Jn({map:R}));',
    `const asphalt=new Jn({map:R})
     parkingLight(a,false)
     parkingLight(asphalt,true)
     R.repeat.set(14,12),C(0,-.097,1,62,.19,55,0x8b909c,asphalt);`)
  // The reflector stores the projection at capture, so it can be re-used
  // for nearby frames. Retain full-size mirrors and MSAA in Original.
  replace('textureWidth:640,textureHeight:360,multisample:0',
    'textureWidth:It.engine==="Original"?640:400,textureHeight:It.engine==="Original"?360:225,multisample:0')
  replace('Ae-ne<30&&F.position.distanceToSquared(de)<.0016&&Math.abs(F.quaternion.dot(ue))>.99995',
    'Ae-ne<85&&F.position.distanceToSquared(de)<.25&&Math.abs(F.quaternion.dot(ue))>.998')
  return finish()
}
