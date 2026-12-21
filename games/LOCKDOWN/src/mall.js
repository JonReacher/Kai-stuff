import {visibility} from './visibility.js'
import * as T from 'three'
import {Reflector} from 'three/examples/jsm/objects/Reflector.js'
import {V,geo,maps,mat,canvasMap,restoreSun} from './assets.js'
import {Space,H,W,D} from './space.js'

const names=['M A I S O N','PULSE','L U C E','FORM & CO.','CAFFÈ LUNA','FRESH','STACK','FLOUR','BOUND','NOVA','É L A N','STEREO','WESTBRIDGE','↑   EXIT','↓  Food Court      |      North Arcade  ↑','↑   EXIT      |      South Arcade  ↓','PARKING   P','SALE','UPPER LEVEL','MOTOR SHOW','W','50% OFF','PALM COURT','INFORMATION','CENTRAL PLAZA','02','01','ATELIER','ORBIT','BLOOM','THE DAILY','RIVET','vista','MARKET','GRILL','GRAIN','PAPER','pixel','AURA','Studio 12']
function signAtlas(){
 const atlas=canvasMap(2048,1280,(c,w,h)=>{
  for(let i=0;i<names.length;i++){
   const x=i%4*512,y=Math.floor(i/4)*128
   c.fillStyle='#fff';c.textAlign='center';c.textBaseline='middle'
   const f=i%4===0 || i===2?'normal 80px Georgia':i%4===1?'italic bold 92px Barlow':'bold 84px Cond'
   c.font=i>=12&&i<27?'600 78px Barlow':f
   if(i===20){
    c.save();c.translate(x+256,y+65);c.scale(3.65,1.65);c.fillText('W',0,0);c.restore()
   }else c.fillText(names[i],x+256,y+65,480)
  }
 })
 // The lettering is white. Store the original coverage in one channel.
 const src=atlas.image,ctx=src.getContext('2d'),pixels=ctx.getImageData(0,0,2048,1280)?.data
 if(!pixels?.length)return atlas
 const alpha=new Uint8Array(2048*1280)
 for(let i=0;i<alpha.length;i++)alpha[i]=pixels[4*i+3]
 src.width=src.height=1;atlas.dispose()
 const map=new T.DataTexture(alpha,2048,1280,T.RedFormat)
 map.flipY=true;map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipMapLinearFilter
 map.generateMipmaps=true;map.anisotropy=4;map.needsUpdate=true
 return map
}
// Static objects share geometry and materials. Instance buckets along the concourse allow frustum culling.
export function mall(scene,renderer){
 let seed=71817
 const rand=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296)
 const space=new Space(),groups=new Map(),materials={},quads={}
 const basic=new T.MeshBasicMaterial(),lit=new T.MeshLambertMaterial(),glass=new T.MeshPhongMaterial({transparent:true,opacity:.21,depthWrite:false,side:T.DoubleSide,shininess:45})
 const plane=new T.PlaneGeometry(),cube=new T.BoxGeometry(),rod=new T.CylinderGeometry(1,1,1,12),round=new T.CylinderGeometry(1,1,1,32)
 const signs=new T.MeshBasicMaterial({map:signAtlas(),alphaTest:.24}),ad=new T.MeshBasicMaterial({map:maps.Retail})
 signs.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
   'diffuseColor *= texture2D(map, vMapUv).r;')
 }
 const shadowMap=canvasMap(128,128,c=>{let g=c.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'#fff');g.addColorStop(.45,'#ffffff99');g.addColorStop(1,'#ffffff00');c.fillStyle=g;c.fillRect(0,0,128,128)})
 const shadow=new T.MeshBasicMaterial({map:shadowMap,transparent:true,opacity:.63,depthWrite:false}),halo=new T.MeshBasicMaterial({map:shadowMap,transparent:true,opacity:.32,blending:T.AdditiveBlending,depthWrite:false})
 const obj=new T.Object3D()
 function put(g,m,c,x,y,z,w,h,d,ry=0,rx=0,rz=0){
  let sector=m===lit||m===basic||m===ad||m===glass?Math.floor((z+60)/30):0
  const key=(m===ad||m===signs?'atlas':g.id)+':'+m.id+':'+sector
  if(!groups.has(key))groups.set(key,{g,m,list:[]})
  obj.position.set(x,y,z);obj.scale.set(w,h,d);obj.rotation.set(rx,ry,rz,'YXZ');obj.updateMatrix()
  groups.get(key).list.push([obj.matrix.clone(),new T.Color(c),g])
 }
 function box(x,y,z,w,h,d,c,m=lit,ry=0,rx=0,rz=0){put(cube,m,c,x,y,z,w,h,d,ry,rx,rz)}
 function solid(x,y,z,w,h,d,c,m=lit,type){box(x,y,z,w,h,d,c,m);space.add(x,y,z,w,h,d,type)}
 function cyl(x,y,z,r,h,c,m=lit){put(r>.35?round:rod,m,c,x,y,z,r,h,r)}
 function prop(k,x,y,z,s=1,ry=0,c=0xffffff){
  let m=materials[k]??=mat(k)
  put(geo[k],m,c,x,y,z,s,s,s,ry)
 }
 function panel(id,x,y,z,w,h,ry=0,c=0xffffff,poster=false){
  const key=(poster?'p':'s')+id
  if(!quads[key]){
   let g=plane.clone(),u=g.attributes.uv
   for(let j=0;j<u.count;j++)u.setXY(j,(id%4+.009+.982*u.getX(j))/4,1-(Math.floor(id/4)+.991-.982*u.getY(j))/(poster?4:10))
   quads[key]=g
  }
  put(quads[key],poster?ad:signs,c,x,y,z,w,h,1,ry)
 }
 function ao(x,y,z,w,d){put(plane,shadow,0x130c09,x,y+.016,z,w,d,1,0,-Math.PI/2)}
 function glow(x,y,z,w,h,ry=0,c=0xffb366){put(plane,halo,c,x,y,z,w,h,1,ry)}
 const cream=0xd6c6ac,dark=0x24282a,steel=0x666b6d,wood=0x80513a,amber=0xffc374,white=0xf9eee1,brass=0xb28c5a
 // The original skylight pass is baked into the level at full precision.
 const sunlight=new T.OrthographicCamera(-36,36,58,-58,.5,166)
 sunlight.position.set(-11,64,-52);sunlight.lookAt(0,2,0);sunlight.updateMatrixWorld()
 const sunDepth=new T.DataTexture(null,2048,3072,T.RedFormat,T.FloatType)
 const shadowUniforms={sunDepth:{value:sunDepth},sunMatrix:{value:new T.Matrix4().multiplyMatrices(sunlight.projectionMatrix,sunlight.matrixWorldInverse)}}
 const occlusion=`
 uniform sampler2D sunDepth;
 uniform mat4 sunMatrix;
 float lightAt(vec3 point){
 vec3 proj=(sunMatrix*vec4(point,1.)).xyz*.5+.5;
 vec2 px=vec2(.00048828,.00032552);
 float z=proj.z-.00065;
 vec4 depths=vec4(texture2D(sunDepth,proj.xy+px*vec2(.7,.6)).x,
 texture2D(sunDepth,proj.xy+px*vec2(-.7,-.6)).x,
 texture2D(sunDepth,proj.xy+px*vec2(-.6,.7)).x,
 texture2D(sunDepth,proj.xy+px*vec2(.6,-.7)).x);
 return dot(smoothstep(vec4(z-.00022),vec4(z+.00022),depths),vec4(.25));
 }`
 lit.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,shadowUniforms)
  shader.vertexShader='varying vec3 wp;\n'+shader.vertexShader.replace('#include <project_vertex>',`
  wp=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
  #include <project_vertex>`)
  shader.fragmentShader=occlusion+'\nvarying vec3 wp;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
  float sun=lightAt(wp);
  float ceiling=1.-smoothstep(4.,5.7,mod(wp.y,5.6));
  float trim=smoothstep(0.,.42,mod(wp.y+.02,5.6));
  float side=smoothstep(9.,15.,abs(wp.x));
  float glow=exp(-pow(abs(mod(wp.z+2.,4.)-2.)*.87,2.))*side*(1.-ceiling);
  outgoingLight*=mix(vec3(.46,.52,.61),vec3(1.55,1.24,.84),sun)*(.75+.25*trim);
  outgoingLight+=diffuseColor.rgb*(.17*side+glow*vec3(.85,.48,.19));
  #include <opaque_fragment>`)
 }
 const floorShader={...Reflector.ReflectorShader,uniforms:{...Reflector.ReflectorShader.uniforms,...shadowUniforms,marble:{value:null},shine:{value:1}},vertexShader:`
 uniform mat4 textureMatrix;varying vec4 vUv;varying vec3 wp;
 void main(){wp=(modelMatrix*vec4(position,1.)).xyz;vUv=textureMatrix*vec4(position,1.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:occlusion+`
 uniform sampler2D tDiffuse;uniform sampler2D marble;uniform float shine;varying vec4 vUv;varying vec3 wp;
 float line(float a,float w){float d=abs(fract(a-.5)-.5);return smoothstep(w,w+max(.001,fwidth(a)),d);}
 void main(){
 vec2 p=wp.xz;vec2 uv=vUv.xy/vUv.w;vec3 stone=texture2D(marble,p*.31).rgb;
 vec2 grid=p/1.6;float edge=.71+.29*line(grid.x,.002)*line(grid.y,.002);
 float band=1.-smoothstep(.19,.21,abs(abs(p.x)-8.6));
 band+=1.-smoothstep(.03,.04,abs(abs(p.x)-8.21));
 float sun=.18+.82*lightAt(wp);
 vec2 bars=vec2(p.x*.43+.3,p.y*.32+p.x*.1);
 sun*=.83+.17*line(bars.x,.022)*line(bars.y,.027);
 float sky=1.-smoothstep(5.,12.,abs(p.x));
 sun*=1.-smoothstep(43.,50.,abs(p.y));sun*=smoothstep(1.,6.,abs(p.y+2.));
 vec3 base=mix(vec3(.095,.093,.089),vec3(.179,.161,.142),sky)+sun*vec3(.76,.47,.214);
 base*=mix(vec3(1.),vec3(.22,.26,.28),band);
 base*=.7+stone*.45;
 vec2 s=vec2(.002,.003)+stone.r*.002;
 vec3 ref=texture2D(tDiffuse,uv).rgb*.32;
 ref+=.17*(texture2D(tDiffuse,uv+s).rgb+texture2D(tDiffuse,uv-s).rgb+texture2D(tDiffuse,uv+vec2(-s.x,s.y)).rgb+texture2D(tDiffuse,uv+vec2(s.x,-s.y)).rgb);
 float fres=pow(1.-normalize(cameraPosition-wp).y,3.);
 vec3 color=mix(base,ref*(.94+stone*.25),shine*(.12+.42*fres))*edge;
 gl_FragColor=vec4(mix(color,vec3(.54,.46,.37),smoothstep(20.,140.,length(cameraPosition-wp))*.46),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`}
 const floor=new Reflector(new T.PlaneGeometry(48,120),{textureWidth:640,textureHeight:360,multisample:0,shader:floorShader,clipBias:.002})
 Object.assign(floor.material.uniforms,shadowUniforms);floor.material.uniforms.marble.value=maps.Marble;floor.rotation.x=-Math.PI/2;scene.add(floor)
 const renderMirror=floor.onBeforeRender
 const target=floor.getRenderTarget()
 if(renderer.extensions&&!renderer.extensions.has('EXT_color_buffer_float')&&!renderer.extensions.has('EXT_color_buffer_half_float'))target.texture.type=T.UnsignedByteType
 let lastPass=-Infinity
 const lastPosition=V(),lastRotation=new T.Quaternion()
 let lastFov=0,aspect=0
 function mirror(r,s,c){
  // Reuse the last planar projection for at most one short interval.
  // The texture matrix stays paired with its own reflected image.
  const now=performance.now()
  if(now-lastPass<30&&c.position.distanceToSquared(lastPosition)<.0016&&Math.abs(c.quaternion.dot(lastRotation))>.99995&&Math.abs(c.fov-lastFov)<.26&&aspect===c.aspect)return
  lastPosition.copy(c.position);lastRotation.copy(c.quaternion)
  lastFov=c.fov;aspect=c.aspect;lastPass=now
  renderMirror.call(floor,r,s,c)
 }
 space.add(0,-.2,0,48,.4,120,'floor')
 function reflections(on){
  lastPass=-Infinity
  floor.material.uniforms.shine.value=+on;floor.onBeforeRender=on?mirror:()=>{}
  if(!on)target.dispose()
 }
 reflections(true)
 scene.background=new T.Color(0xffedc7)
 scene.fog=new T.FogExp2(0xe9c99e,.0143)
 scene.add(new T.HemisphereLight(0xfff3ea,0xbfafa9,1.66))
 const light=new T.DirectionalLight(0xffdfb0,2.15);light.position.copy(sunlight.position);scene.add(light)
 const cool=new T.DirectionalLight(0xb0d9ff,.95);cool.position.set(12,5,21);scene.add(cool)
 // Glazed barrel vault
 const skyTex=canvasMap(512,512,c=>{
  let grd=c.createLinearGradient(0,0,0,512)
  grd.addColorStop(0,'#75a2c0');grd.addColorStop(.5,'#d8e3e7');grd.addColorStop(1,'#ffdfab')
  c.fillStyle=grd;c.fillRect(0,0,512,512)
  for(let i=0;i<360;i++){
   c.fillStyle='rgba(255,255,255,.055)';c.beginPath()
   c.ellipse(rand()*512,rand()*512,rand()*65,rand()*9,0,0,7);c.fill()
  }
 })
 const skyM=new T.MeshBasicMaterial({map:skyTex,side:T.DoubleSide,color:new T.Color(1.5,1.38,1.25)})
 put(plane,skyM,0xffffff,0,16.6,0,32,124,1,0,Math.PI/2)
 for(let i=-6;i<=6;i++){
  let a=i*.152
  box(12*Math.sin(a),3.72+12*Math.cos(a),0,.095,.16,120,0x586269)
 }
 for(let z=-60;z<=60;z+=3){
  for(let i=-6;i<6;i++){
   let a=(i+.5)*.152
   box(12*Math.sin(a),3.64+12*Math.cos(a),z,1.87,z%12===0?.32:.085,z%12===0?.25:.075,0x4a5053,lit,0,0,-a)
  }
  if(z%12===0){
   box(0,11.18,z,20,.15,.15,steel)
   for(let x=-8;x<=8;x+=4){let h=Math.sqrt(144-x*x)-7.56;box(x,11.2+h/2,z,.055,h,.055,steel)}
  }
 }
 function rail(x,z,w,d){
  let along=w>d
  box(x,H+.57,z,w,1.07,d,0x81cde0,glass)
  box(x,H+1.12,z,w+.044,.085,d+.044,steel)
  box(x,H+.075,z,w,.14,d,steel)
  let length=Math.max(w,d),n=Math.ceil(length/2)
  for(let i=0;i<=n;i++)box(x+(along?length*(i/n-.5):0),H+.56,z+(along?0:length*(i/n-.5)),.055,1.12,.055,steel)
  // The transparent panel still blocks walking. Keep the steel handrail
  // and sill solid for line of sight and shots.
  space.add(x,H+.57,z,w,1.07,d,'glass')
  space.add(x,H+1.12,z,w+.044,.085,d+.044,'rail')
  space.add(x,H+.075,z,w,.14,d,'rail')
 }
 const storeColors=[0x342b28,0x182533,0x80543f,0x202224,0x134944,0x4a643b,0xa43320,0x99623f,0x294150,0x202631,0x89514a,0x203727]
 function shop(s,z,y,k){
  let x=15.7*s,rot=-s*Math.PI/2,n=k%12,trim=storeColors[n],tc=n%3===1?amber:0xfff6e6
  solid(s*19.8,y+2.42,z-5,8.5,4.84,.18,cream)
  solid(s*23.93,y+2.45,z,.14,5,10,trim)
  box(s*19.8,y+4.75,z,8.3,.24,10,0x504c46)
  for(let j=-1;j<=1;j++){
   panel(n,s*23.81,y+1.96,z+j*3.26,3.23,3.85,rot,0xffffff,true)
   box(s*23.64,y+.18,z+j*3.26,.34,.36,3.25,dark)
   box(s*22.93,y+4.53,z+j*3.26,.25,.1,2.7,0xffddab,basic)
  }
  solid(x,y+4.2,z,.55,1.24,10,trim)
  panel(k<12?n:n+27,s*15.401,y+4.24,z,6.4,1.08,rot,tc)
  box(15.55*s,y+3.56,z,.54,.055,9.6,tc,basic)
  for(let j of [-1,1]){
   const b=z+j*3.53
   solid(x,y+1.8,z+j*4.84,.54,3.6,.35,trim)
   solid(x,y+1.8,b,.1,3.56,2.56,0xa6ced4,glass,'glass')
   box(x-.08*s,y+1.8,b-j*1.25,.14,3.6,.07,dark)
   box(x,y+.145,b,.28,.29,2.6,trim)
   box(x,y+3.1,b,.095,.08,2.6,brass)
   if(j===1){
    panel(12+n%4,x+.09*s,y+1.88,b,2.36,3.12,rot,0xffffff,true)
    panel(n%2?17:21,x+.065*s,y+.89,b,1.83,.59,rot)
   }else{
    prop('Shelving',17*s,y,b,1,rot)
    space.add(17*s,y+.82,b,.68,1.64,2.42)
    panel(n,16.65*s,y+.89,b,2.31,1.37,rot,0xffffff,true)
   }
   let a=s*20.65
   solid(a,y+.48,z+j*2.8,2.7,.96,1.13,trim)
   box(a,y+.97,z+j*2.8,2.76,.09,1.19,cream)
   if(n>=4&&n<=7){
    prop(j===1?'Coffee_machine':'ice_slush_machine',a,1+y,z+j*2.8,.95,rot)
    prop('Candy',a+.83,1+y,z+j*2.8,.9,rot)
   }else{
    for(let v=-1;v<=1;v++)box(a+v*.72,y+1.16,z+j*2.8,.53,.34+.14*v,.54,v===0?brass:0xb3a69a)
   }
   ao(a,y,z+j*2.8,5,2.6)
  }
  ao(s*15.7,y,z,4.7,11)
  if(k%3===0)prop('Camera',s*15.05,y+3.34,z+4.64,1.25,rot)
 }
 for(let s of [-1,1]){
  for(let n=0;n<12;n++)for(let l=0;l<2;l++)shop(s,n*10-55,l*H,(n*(s>0?5:7)+(s>0?3:8)+l*13)%24)
  solid(s*16.5,H-.32,0,15,.64,120,cream,lit,'floor')
  box(s*16.5,10.96,0,15,.56,120,cream)
  for(let y of [H,11.25]){
   box(s*8.97,y-.34,0,.13,.12,120,amber,basic)
   box(s*8.94,y-.55,0,.095,.08,120,brass)
   box(s*12,y-.67,0,5.85,.06,120,0x988875)
   for(let z=-58;z<60;z+=4){
    for(let x of [10.15,14.3]){cyl(x*s,y-.745,z,.15,.07,white,basic)}
    glow(s*10.15,y-.86,z,1.12,.55,Math.PI/2)
   }
  }
  for(let t of [-1,1])rail(s*9,25*t,.11,44)
  for(let z=-50;z<=50;z+=10){
   cyl(s*10.9,5.33,z,.47,10.66,0xc9b69d);space.add(s*10.9,5.33,z,.92,10.66,.92)
   for(let y of [0,H]){
    cyl(s*10.9,y+.21,z,.495,.42,0x493d35)
    cyl(s*10.9,y+4.54,z,.61,.28,brass);cyl(s*10.9,y+4.35,z,.56,.11,amber,basic)
    ao(s*10.9,y,z,2.9,2.9)
   }
  }
  solid(0,H-.32,s*53.5,18,.64,13,cream,lit,'floor');rail(0,s*47,18,.11)
  box(0,H-.35,s*46.96,18,.1,.09,amber,basic)
  solid(0,6.3,s*60,48,12.6,.2,dark)
  for(let y of [0,H]){
   box(0,y+2.4,s*59.8,29,4.8,.1,0x989b94,basic)
   for(let j=-7;j<=7;j++){
    box(j*2,y+2.4,s*59.6,.095,4.8,.18,steel)
    box(j*2,y+.52,s*59.5,2,.12,.16,steel)
    box(j*2,y+3.5,s*59.5,2,.14,.16,steel)
   }
   box(0,y+3.68,s*59.19,5,1,.32,0x105447)
   panel(13,0,y+3.67,s*59,3.5,.95,s>0?Math.PI:0)
  }
  box(0,10.48,s*57,15,2.35,.42,dark)
  panel(12,0,10.48,s*56.75,12,1.94,s>0?Math.PI:0)
 }
 // Central pedestrian bridge and four accessible escalator banks
 solid(0,H-.31,0,18,.62,6,cream,lit,'floor')
 for(let t of [-1,1]){
  let r=t>0?0:Math.PI
  rail(0,3*t,7.15,.1)
  box(0,H-.32,3.08*t,18,.12,.08,amber,basic)
  box(0,H+.12,3.18*t,6.6,1.7,.25,0x214039)
  panel(12,0,H+.14,3.33*t,6.05,1.17,r)
  for(let s of [-1,1]){
   rail(s*8.55,3*t,.9,.1)
   for(let j=0;j<40;j++){
    let z=t*(14.85-j*.3),y=(j+.52)*H/40
    box(s*5.85,y-.13,z,4.44,.25,.31,0x343b40)
    box(s*5.85,y,z+t*.135,4.44,.024,.022,0xd4a746)
    space.add(s*5.85,y-.38,z,4.44,.59,.305,'ramp')
   }
   for(let x of [3.61,5.85,8.09]){
    const a=t*Math.atan(H/12),len=Math.hypot(12,H)
    box(s*x,H/2+.14,t*9,.18,1.55,len,steel,lit,0,a)
    box(s*x,H/2+1,t*9,.17,.12,len,dark,lit,0,a)
    box(s*x,H/2+.84,t*9,.19,.064,len,amber,basic,0,a)
    for(let j=0;j<12;j++)space.add(s*x,(j+.5)*H/12,t*(14.5-j),.21,2.1,1.01,'rail')
   }
   box(s*5.85,H/2-.59,t*9,4.55,.42,13.25,steel,lit,0,t*Math.atan(H/12))
   ao(s*5.85,0,t*9,7,17)
  }
 }
 // Palms made of curved, tapered fronds
 const leafMap=canvasMap(256,512,(c,w,h)=>{
  c.fillStyle='#90a44b';c.fillRect(125,0,5,512)
  for(let j=0;j<68;j++)for(let s of [-1,1]){
   let y=j*7.4,len=s*(.3+.7*Math.sin(Math.PI*j/67))*112
   c.fillStyle=['#547545','#67833f','#8b993b','#749347','#4d7338'][j%5]
   c.beginPath();c.moveTo(128,y);c.lineTo(128+len*.66,y+14);c.lineTo(128+len,y+39);c.lineTo(128+len*.52,y+24);c.lineTo(128,y+10);c.fill()
  }
 })
 const leaves=new T.MeshLambertMaterial({map:leafMap,alphaTest:.4,side:T.DoubleSide})
 const frond=new T.PlaneGeometry(1,1,2,10)
 for(let i=0;i<frond.attributes.position.count;i++){
  let a=frond.attributes.position,t=.5-a.getY(i)
  a.setXYZ(i,a.getX(i)*(.5+.56*Math.sin(t*3.14)),.27*Math.sin(t*3.9)-.05*Math.abs(a.getX(i)),t)
 }
 frond.computeVertexNormals()
 function palm(x,z,height){
  cyl(x,.44,z,1.49,.86,cream);cyl(x,.89,z,1.51,.12,brass)
  cyl(x,.96,z,1.39,.055,0x34291d);cyl(x,.13,z,1.52,.14,dark)
  space.add(x,.46,z,2.66,.93,2.66);space.add(x,height/2,z,.44,height,.44)
  prop('Bush',x,.9,z,.43)
  ao(x,0,z,6,6);ao(x+1,0,z+1,7.6,11)
  let n=Math.floor(height*3.2)
  for(let j=0;j<n;j++)cyl(x,(j+.5)*height/n,z,.238-.052*j/n+.02*rand(),height/n+.006,j%2?0x624432:0x523b2f)
  for(let j=0;j<24;j++)put(frond,leaves,0xffffff,x,height,z,1.02+rand()*.45,3+rand(),2+rand()*1.7,j*2.41,-.94+(j/24)*1.63,rand()*.4)
 }
 function bench(x,z,rot){
  const a=rot?Math.PI/2:0
  for(let j=-2;j<=2;j++)box(x+(rot?j*.15:0),.52,z+(rot?0:j*.15),3.25,.1,.135,wood,lit,a)
  for(let j of [-1,1])box(x+(rot?0:j*1.24),.27,z+(rot?j*1.24:0),.13,.5,.72,dark,lit,a)
  space.add(x,.28,z,rot?.8:3.26,.56,rot?3.26:.8);ao(x,0,z,rot?1.75:4.6,rot?4.6:1.75)
 }
 for(let s of [-1,1]){
  for(let z of [-41,-19,19,41]){
   palm(s*6.1,z,7.5+rand()*2.7);bench(s*6.1,z+Math.sign(z)*2.5,0)
  }
  palm(s*7.42,0,4.12)
  for(let z of [-31,31]){
   bench(10.9*s,z-4,1)
   const x=s*8.45
   solid(x,1.54,z,1.78,3.08,.4,0x292b2b);ao(x,0,z,3.8,1.66)
   for(let t of [-1,1]){
    panel(12+(s+t+2)/2+(z>0?0:1),x,1.68,z+.21*t,1.6,2.6,t>0?0:Math.PI,0xffffff,true)
    panel(17,x,.74,z+.225*t,1.24,.45,t>0?0:Math.PI)
   }
  }
  for(let z of [-34,34,-25,25]){
   const x=s*7.45
   box(x,8.36,z,2.19,4.91,.065,z<0?0x90502a:0x294948)
   box(x,10.97,z,2.39,.14,.13,brass)
   for(let t of [-1,1]){
    let a=t>0?0:Math.PI
    panel(20,x,9.12,z+.05*t,1.89,1.79,a,0xffd798)
    panel(12,x,7.8,z+.05*t,1.98,.37,a)
    panel(17,x,6.78,z+.05*t,1.38,.56,a,0xffd798)
   }
  }
 }
 for(let z of [-45,25]){
  for(let x of [-3.9,3.9])box(x,8.83,z,.04,5.15,.04,dark)
  box(0,5.85,z,8.7,1.11,.32,0x19292e)
  box(0,5.32,z,8.7,.048,.36,amber,basic)
  for(let t of [-1,1])panel(t>0?14:15,0,5.84,z+.17*t,8,.91,t>0?0:Math.PI)
 }
 function kiosk(x,z,k){
  solid(x,.57,z,4.5,1.14,2.47,k?wood:0x264344)
  box(x,1.15,z,4.69,.09,2.63,cream);box(x,.18,z,4.56,.1,2.51,amber,basic)
  for(let s of [-1,1]){
   box(x+s*2.1,2.04,z,.13,2.03,.14,brass)
   panel(k?4:5,x,.68,z+s*1.25,2.31,.62,s>0?0:Math.PI)
  }
  solid(x,3.22,z,4.65,.72,2.7,k?0x332926:0x182c31)
  for(let s of [-1,1])panel(k?4:5,x,3.22,z+s*1.36,3.42,.72,s>0?0:Math.PI,0xffe5be)
  box(x,2.84,z,4.52,.06,2.59,0xffdb9e,basic)
  for(let i=0;i<5;i++)prop(['Checker','Candy',k?'Coffee_machine':'ice_slush_machine','Others','Gadgets'][i],x-1.62+.8*i,1.2,z+.24,1)
  space.add(x,1.66,z+.24,4.18,.95,.78);ao(x,0,z,7.45,4.5)
  prop('Boxs_001',x+2.73,.02,z,.61);space.add(x+2.73,.46,z,.9,.9,.9)
  prop('Trash',x-2.9,0,z,1.07);ao(x-2.9,0,z,1.6,1.6)
 }
 kiosk(-2.55,33,1);kiosk(1.51,-40,0);kiosk(-.6,-3,1)
 for(let [x,z,id,r] of [[-2.7,-25,'Car02',1.1],[3.8,-31,'Car01',-.58]]){
  cyl(x,.12,z,3.13,.24,steel);cyl(x,.18,z,3.15,.06,amber,basic)
  prop(id,x,.245,z,.79,r);space.add(x,.85,z,5.1,1.72,4.2)
  ao(x,.25,z,5.4,4.5);ao(x,0,z,9.6,9.6)
 }
 // Supply desk at the rear entry
 solid(0,.51,54,2.79,1.02,.88,0x283337)
 box(0,1.04,54,2.83,.07,.92,steel)
 panel(23,0,.61,53.535,2.32,.56,Math.PI)
 const ammoMat=mat('Ammo')
 const front=plane.clone(),uv=front.attributes.uv
 for(let i=0;i<4;i++)uv.setXY(i,.181+.64*uv.getX(i),.414+.298*uv.getY(i))
 for(let j=0;j<15;j++){
  let x=(j%5-2)*.25,z=53.78+Math.floor(j/5)*.22
  box(x,1.126,z,.234,.095,.16,0x9dabad)
  put(front,ammoMat,0xffffff,x,1.126,z-.081,.235,.098,1,Math.PI)
 }
 // Scattered flyers
 for(let i=0;i<172;i++){
  let x=rand()*26-13,z=rand()*106-53
  put(plane,lit,i%5?0xd2c9b9:0xc09267,x,.022+rand()*.01,z,.205,.287,1,rand()*6,-Math.PI/2)
 }
 for(let {g,m,list} of groups.values()){
  if(m===ad||m===signs){
   let p=[],uv=[],c=[],indices=[]
   for(let [matrix,color,geom] of list){
    let base=p.length/3
    for(let j=0;j<4;j++){
     V().fromBufferAttribute(geom.attributes.position,j).applyMatrix4(matrix).toArray(p,p.length)
     color.toArray(c,c.length)
    }
    uv.push(...geom.attributes.uv.array)
    for(let i of geom.index.array)indices.push(base+i)
   }
   let geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
   geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
   geo.setAttribute('color',new T.Float32BufferAttribute(c,3))
   geo.setIndex(indices);m.vertexColors=true
   scene.add(new T.Mesh(geo,m));continue
  }
  let mesh=new T.InstancedMesh(g,m,list.length)
  for(let [i,[matrix,color]] of list.entries()){mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color)}
  mesh.computeBoundingSphere();scene.add(mesh)
 }
 if(!renderer.cpu)visibility(scene,floor)
 space.finalize()
 // Static geometry never changes transform. Actors update once per tick,
 // rather than traversing every skeleton again in the reflection pass.
 scene.updateMatrixWorld(true);scene.matrixWorldAutoUpdate=false
 const localTextures=[signs.map,shadowMap,skyTex,leafMap,sunDepth]
 let active=false
 function activate(){
  if(active)return
  if(!renderer.cpu)restoreSun(sunDepth,renderer)
  active=true;lastPass=-Infinity
 }
 function release(){
  if(!active)return
  active=false;target.dispose()
  for(const map of localTextures)map.dispose()
 }
 return {space,reflections,shadowMap,activate,release,cpu:!!renderer.cpu}
}
