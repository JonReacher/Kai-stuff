import {visibility} from './visibility.js'
import * as T from 'three'
import {canvasMap,geo,mat,maps,V} from './assets.js'
import {Space,clamp} from './space.js'

// Only this scene is drawn before the entrance transition. It owns its instance
// buffers, decals, facade, collision grid and doors. Shared car meshes survive.
export function parking(){
 const scene=new T.Scene(),space=new Space(()=>0),bins=new Map(),moving=[]
 const sun=new T.DirectionalLight(0xffd29d,2.92)
 sun.position.set(-28,21,9)
 scene.add(sun,new T.HemisphereLight(0xfff1df,0x9b8993,1.45))
 scene.fog=new T.FogExp2(0xebb48d,.0105)
 const sky=new T.Mesh(new T.SphereGeometry(119,40,24),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,
  vertexShader:`varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec3 dir;
   float hash(vec2 p){return fract(sin(dot(p,vec2(75.31,187.19)))*41784.13);}
   float noise(vec2 p){vec2 a=floor(p);vec2 t=fract(p);t=t*t*(3.-2.*t);return mix(mix(hash(a),hash(a+vec2(1,0)),t.x),mix(hash(a+vec2(0,1)),hash(a+vec2(1,1)),t.x),t.y);}
   void main(){
    vec3 v=normalize(dir);float h=clamp(v.y,0.,1.);
    vec3 sky=mix(vec3(1.,.56,.305),vec3(.097,.222,.42),smoothstep(.02,.68,h));
    vec2 p=(v.xz/(h+.043))*vec2(1.8,3.8);float n=noise(p)*.52+noise(p*2.4)*.31+noise(p*5.)*.16+noise(p*11.)*.08;
    sky=mix(sky,vec3(1.,.73,.55),smoothstep(.49,.8,n)*.64);
    float l=length(v-normalize(vec3(-.72,.25,-.63)));sky+=vec3(1.,.52,.18)*(.16/(l+.015)+(1.-smoothstep(.034,.046,l)));
    gl_FragColor=vec4(sky,1.);
    #include <colorspace_fragment>
   }`
 }))
 sky.renderOrder=900;scene.add(sky)
 const boxGeo=new T.BoxGeometry(),plane=new T.PlaneGeometry(),post=new T.CylinderGeometry(1,1,1,10)
 const wall=new T.MeshLambertMaterial(),lit=new T.MeshBasicMaterial(),tmp=new T.Object3D()
 const trim=0x252c34,cream=0xd6c8b2,gold=0xffad56,edge=0x525458,light=0xffe5af
 function place(g,m,c,x,y,z,w,h,d,ry=0,rx=0,rz=0){
  const key=g.id+'/'+m.id
  if(!bins.has(key))bins.set(key,{g,m,instances:[]})
  tmp.position.set(x,y,z);tmp.rotation.set(rx,ry,rz,'YXZ');tmp.scale.set(w,h,d);tmp.updateMatrix()
  bins.get(key).instances.push([tmp.matrix.clone(),new T.Color(c)])
 }
 function box(x,y,z,w,h,d,c,m=wall,yaw=0){place(boxGeo,m,c,x,y,z,w,h,d,yaw)}
 function column(x,y,z,r,h,c,m=wall){place(post,m,c,x,y,z,r,h,r)}
 function graphic(x,y,z,w,h,tex,ry=0){
  place(plane,new T.MeshBasicMaterial({map:tex,alphaTest:.17}),0xffffff,x,y,z,w,h,1,ry)
 }
 function decal(text,width=1024,height=164,font='600 118px Barlow',color='#fff3d9',bg=''){
  return canvasMap(width,height,(c,w,h)=>{
   if(bg){c.fillStyle=bg;c.fillRect(0,0,w,h)}
   c.font=font;c.textAlign='center';c.textBaseline='middle';c.fillStyle=color;c.fillText(text,w/2,h*.48,w*.95)
  })
 }
 const soft=canvasMap(128,128,c=>{
  const g=c.createRadialGradient(64,64,0,64,64,64)
  g.addColorStop(0,'white');g.addColorStop(.48,'#ffffffcd');g.addColorStop(1,'#ffffff00')
  c.fillStyle=g;c.fillRect(0,0,128,128)
 })
 const shade=new T.MeshBasicMaterial({map:soft,transparent:true,opacity:.85,depthWrite:false})
 const halo=new T.MeshBasicMaterial({map:soft,transparent:true,opacity:.44,depthWrite:false,blending:T.AdditiveBlending})
 const shadow=(x,z,w,d,y=.018)=>place(plane,shade,0x130e12,x,y,z,w,d,1,0,-Math.PI/2)
 const glow=(x,y,z,w,h)=>place(plane,halo,0xffac53,x,y,z,w,h,1)
 const road=maps.lotAsphalt
 road.repeat.set(14,12)
 box(0,-.097,1,62,.19,55,0x827b79,new T.MeshLambertMaterial({map:road}))
 const concrete=maps.lotConcrete;concrete.repeat.set(18,2)
 box(0,.022,-17.3,55,.08,7.3,0xc9b99f,new T.MeshLambertMaterial({map:concrete}))
 box(0,.045,-13.65,55,.116,.19,0xe5ac44)
 for(let x=-24;x<=24;x+=2.4)box(x,.067,-17.3,.024,.01,7.28,0x69615c)
 space.add(0,6,-21.1,52,12,.46)
 space.add(0,0,23,50,1,.3)
 for(let s of [-1,1])space.add(23*s,0,0,.4,2,60)
 const carTypes=['Car01','Car02','lot3','lot4','lot7','lot8']
 const paints=carTypes.map(id=>mat(id))
 for(let s of [-1,1])for(let i=0;i<3;i++){
  const cx=s*(5.85+i*6.6)
  for(let j=0;j<9;j++){
   const z=-5.8+j*3.08
   box(cx,.004,z-1.54,5.52,.01,.094,0xe8dabd)
   if((i*7+j*3+s+6)%5===0&&i>0||j===4&&s===1&&i===0)continue
   let k=(i*2+j+(s+1)*2)%6
   if(!i&&j===3)k=s>0?1:0
   const id=carTypes[k],size=geo[id].boundingBox.getSize(V())
   const scale=(k===5?4.99:4.64)/size.z
   const x=cx+Math.sin(j*34+i)*.15
   place(geo[id],paints[k],0xffffff,x,.01,z,scale,scale,scale,s*(j%3===0?-1:1)*Math.PI/2+.023*Math.sin(j*32+s))
   shadow(x+.38,z-.08,7.05,3.8)
   shadow(x,z,5.77,2.8)
   space.add(x,size.y*scale/2,z,4.59,size.y*scale,size.x*scale)
  }
  box(cx,.005,20.38,5.52,.01,.094,0xe8dabd)
 }
 for(let i=-4;i<=4;i++)box(0,.008,-10.65+i*.647,3.8,.014,.348,0xe7dfcd)
 for(let s of [-1,1])for(let i=0;i<6;i++)box(s*(4+i*3.7),.009,-10.61,2.24,.013,.083,0xecad46)
 for(let j=0;j<4;j++)for(let s of [-1,1])box(s*2.58,.004,2.7+j*4,.076,.008,2.19,0xffc855)
 // Cladding and the glazed entrance beneath a cantilevered canopy
 box(0,7,-21.8,63,14,1.71,0xb59f86)
 box(0,6.7,-20.92,21,13.44,.44,0x33383a)
 box(0,13.37,-20.66,21.5,.19,.66,edge)
 for(let s of [-1,1]){
  for(let x=11;x<31;x+=3){
   box(s*x,6.87,-20.875,.084,13.76,.14,0x72665d)
   box(s*x,3.54,-20.6,.16,7,.53,edge)
  }
  for(let y=1;y<14;y+=1.57)box(s*20.2,y,-20.91,20,.048,.1,0x8b8076)
  box(s*10.6,6.9,-20.34,1.07,13.82,1.62,cream)
  box(s*10.6,6.91,-19.5,.09,13.78,.085,gold,lit)
  box(s*16,4.21,-20.54,8.9,8.45,.6,trim)
  box(s*16,4.31,-20.18,8.24,7.92,.28,edge)
  // Posters reuse the retail atlas from the interior.
  const ad=plane.clone(),uv=ad.attributes.uv
  for(let v=0;v<4;v++)uv.setXY(v,(uv.getX(v)*.98+.01+(s<0?0:1))/4,(uv.getY(v)*.98+.01)/4)
  place(ad,new T.MeshBasicMaterial({map:maps.Retail}),0xffffff,s*16,4.3,-20,8,7.7,1)
  box(s*16,.89,-19.92,8,.96,.08,trim)
  graphic(s*16,.92,-19.85,6.7,.74,decal(s>0?'P U L S E':'M A I S O N'))
 }
 box(0,10.35,-20.55,19.81,5.93,.43,0x282f35)
 for(let i=-43;i<=43;i++)box(i*.222,10.34,-20.31,.05,5.79,.061,0x434347)
 graphic(0,10.47,-20.18,17,2.33,decal('W E S T B R I D G E',2048,232,'600 192px Barlow'))
 graphic(0,8.75,-20.18,6,.78,decal('S H O P P I N G    C E N T R E',1024,150,'600 91px Barlow','#ffcc8d'))
 box(0,7.4,-20.33,19.9,.09,.13,gold,lit)
 const glass=canvasMap(1024,512,(c,w,h)=>{
  const g=c.createLinearGradient(0,0,0,h)
  for(let [p,col] of [[0,'#425668'],[.34,'#7e8790'],[.56,'#c4a18a'],[.68,'#655b51'],[1,'#263140']])g.addColorStop(p,col)
  c.fillStyle=g;c.fillRect(0,0,w,h)
  for(let j=0;j<60;j++){
   let v=258+Math.sin(j*1.13)*28
   c.fillStyle='#111e2a9e';c.fillRect(j*18,v,18,355-v)
  }
  for(let i=0;i<18;i++){
   c.fillStyle='#ffce917e';c.fillRect(i*64+8,198,45,3)
   c.fillStyle='#18232836';c.fillRect(i*64,0,4,512)
  }
 })
 const glazing=new T.MeshBasicMaterial({map:glass,color:0xbac9d6})
 for(let s of [-1,1]){
  box(s*6.1,2.4,-20.64,7.68,4.8,.15,0xf2f3ff,glazing)
  for(let j=0;j<=4;j++)box(s*(2.25+j*1.91),2.42,-20.5,.124,4.84,.2,trim)
  for(let y of [.24,1.3,3.63,4.39])box(6*s,y,-20.46,7.68,.098,.16,trim)
  box(s*6.13,1.36,-20.35,7.66,.064,.05,gold,lit)
  box(s*4.1,2.3,-20.31,1.52,3.12,.09,0x19423e)
  graphic(s*4.1,2.3,-20.23,1.46,2.98,decal('01',230,370,'228px Anton'))
 }
 for(let i=-6;i<=6;i++)box(i*1.52,6.03,-20.44,1.45,2.28,.1,0xa5b1bc,glazing)
 box(0,4.91,-18.69,20.3,.56,4.47,trim)
 box(0,4.84,-16.42,20.38,.112,.15,light,lit)
 box(0,4.53,-18.52,19.8,.08,3.78,0x76503c)
 for(let x=-9;x<=9;x+=1.5){
  column(x,4.438,-17.1,.137,.104,light,lit)
  glow(x,4.41,-16.94,1.18,.86)
 }
 box(0,3.96,-20.02,6.18,.95,.46,0x15272d)
 graphic(0,3.95,-19.76,5.94,.81,decal('SOUTH  ENTRANCE',1024,130,'600 105px Cond'))
 box(0,1.84,-20.72,4.46,3.59,.31,0x080d11,lit)
 for(let s of [-1,1]){
  const door=new T.Group()
  function part(x,y,z,w,h,d,m){
   let o=new T.Mesh(boxGeo,m)
   o.position.set(x,y,z);o.scale.set(w,h,d)
   door.add(o)
  }
  const metal=new T.MeshLambertMaterial({color:0x212b31}),stripe=new T.MeshBasicMaterial({color:gold})
  part(0,1.82,0,2.21,3.49,.077,glazing)
  for(let i of [-1,1])part(i*1.068,1.82,.042,.078,3.5,.1,metal)
  for(let y of [.14,1.11,3.49])part(0,y,.045,2.2,.114,.08,metal)
  part(0,1.36,.064,2.17,.063,.03,stripe)
  part(-s*.86,1.13,.128,.05,.74,.06,metal)
  door.position.set(s*1.11,0,-20.14);scene.add(door);moving.push(door)
 }
 space.add(0,1.5,-20.6,22,3,1)
 space.add(0,1.5,-19.91,4.46,3,1.35)
 for(let s of [-1,1]){
  for(let i=0;i<5;i++){
   let x=s*(2.97+i*1.86)
   column(x,.55,-14.68,.142,.98,trim);column(x,.951,-14.68,.15,.091,gold,lit)
   shadow(x,-14.68,1.48,.7,.075)
   space.add(x,.49,-14.68,.33,1.03,.33)
  }
  for(let x of [8.61,12.4,20.4]){
   const z=x<10?-18.28:-15.23
   box(x*s,.58,z,2.34,1.1,1.46,cream)
   box(x*s,1.11,z,2.42,.15,1.55,edge)
   place(geo.Bush,mat('Bush'),0x887e72,x*s,1.08,z,.389,.396,.24)
   space.add(x*s,.92,z,2.39,1.84,1.56);shadow(x*s,z,5,3,.086)
  }
  for(let z of [-8,7.9,20.6]){
   let x=s*9.22
   column(x,3.52,z,.088,7.05,edge);column(x,.49,z,.26,.98,trim)
   box(x,7,z,3,.113,.14,edge)
   for(let j of [-1,1]){
    box(x+j*1.44,6.92,z,.78,.15,.42,trim)
    box(x+j*1.44,6.82,z,.66,.051,.39,light,lit)
    glow(x+j*1.44,6.74,z+.25,2.07,1.28)
   }
   space.add(x,3.5,z,.41,7,.41)
  }
 }
 // Low skyline and planting along the edge of the parking lot.
 const trees=mat('Bush',0x4b573f)
 for(let i=-9;i<=9;i++){
  for(let s of [-1,1]){
   let x=s*(36+Math.abs(i%3)*5),z=i*5
   box(x,0,z,9,8+Math.abs(17*Math.sin(i*1.38+s)),6,0x4a5560)
   place(geo.Bush,trees,0xffffff,24*s,0,z,1.42,1.3+.5*Math.sin(i),1.4)
  }
  place(geo.Bush,trees,0xffffff,i*4,0,25,1,1.43,1.3)
  box(i*6,0,37,6,9+8*Math.abs(Math.sin(i)),6,0x525863)
 }
 for(const {g,m,instances} of bins.values()){
  const inst=new T.InstancedMesh(g,m,instances.length)
  for(const [i,[mx,c]] of instances.entries()){inst.setMatrixAt(i,mx);inst.setColorAt(i,c)}
  inst.computeBoundingSphere();scene.add(inst)
 }
 space.finalize()
 visibility(scene)
 bins.clear()
 const shared=new Set(Object.entries(geo).filter(([k])=>!k.startsWith('lot')).map(([,g])=>g))
 const sharedMaps=new Set(Object.values(maps))
 function dispose(){
  const disposed=new Set()
  function free(resource){
   if(resource&&!disposed.has(resource)){
    resource.dispose();disposed.add(resource)
    if(resource.isCanvasTexture)resource.image.width=resource.image.height=1
   }
  }
  scene.traverse(o=>{
   if(o.isInstancedMesh)free(o)
   if(!shared.has(o.geometry))free(o.geometry)
   if(!sharedMaps.has(o.material?.map))free(o.material?.map)
   free(o.material)
  })
  scene.onBeforeRender=()=>{};scene.clear();space.grid.clear();space.blocks.length=0
 }
 return {space,scene,dispose,slide(t){
  const f=clamp(t*1.7);moving.forEach((o,i)=>o.position.x=(i*2-1)*(1.11+2.19*f*f*(3-2*f)))
 }}
}
