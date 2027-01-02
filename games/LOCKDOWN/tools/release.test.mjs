import fs from 'node:fs'
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {unpackEffects} from './release/incident/audio.mjs'
import {catalog} from './release/armory/catalog.mjs'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
const html=fs.readFileSync(new URL('../Lockdown.html',import.meta.url),'utf8')
test('The offline release matches the verified MP7 A1 build',()=>{
 assert.equal(createHash('sha256').update(html).digest('hex'),'293af8a30459d61e79d45f886dcbbb90d19c889bc03e2591c1042ada7b197968')
})
test('The embedded effects bank has distinct, audible, non-overlapping PCM clips',()=>{
 const bank=fs.readFileSync(new URL('./release/incident/weapons.wav',import.meta.url))
 const clips=JSON.parse(fs.readFileSync(new URL('./release/incident/weapons.json',import.meta.url)))
 assert.ok(html.includes(unpackEffects.toString()))
 const packed=Buffer.from(html.match(/const effectData="([^"]+)"/)[1],'base64')
 const pcm=unpackEffects(unzipSync(packed).delta)
 assert.ok(bank.equals(Buffer.from(pcm.buffer,pcm.byteOffset,pcm.byteLength)))
 assert.ok(html.includes('const weaponClips = '+JSON.stringify(clips)))
 assert.equal(bank.toString('ascii',0,4),'RIFF')
 assert.equal(bank.toString('ascii',8,16),'WAVEfmt ')
 assert.equal(bank.readUInt32LE(16),16)
 assert.equal(bank.readUInt16LE(20),1)
 assert.equal(bank.readUInt16LE(22),1)
 assert.equal(bank.toString('ascii',36,40),'data')
 assert.equal(bank.readUInt32LE(40),bank.length-44)
 assert.equal(bank.readUInt16LE(34),16)
 const rate=bank.readUInt32LE(24)
 assert.equal(rate,44100)
 let end=0
 for(const [key,[offset,length]] of Object.entries(clips)){
   const start=Math.round(offset*rate)
   assert.ok(start>=end,key)
   end=start+Math.round(length*rate)
   assert.ok(44+2*end<=bank.length,key)
   let peak=0
   for(let i=start;i<end;i++)peak=Math.max(peak,Math.abs(bank.readInt16LE(44+2*i)))
   assert.ok(peak>10000&&peak<32767,key)
 }
})
test('Suppressed reports keep a strong attack with less energy in the tail',()=>{
 const bank=fs.readFileSync(new URL('./release/incident/weapons.wav',import.meta.url))
 const clips=JSON.parse(fs.readFileSync(new URL('./release/incident/weapons.json',import.meta.url)))
 const rate=bank.readUInt32LE(24)
 function rms(key,time,duration){
   const start=Math.round((clips[key][0]+time)*rate),frames=Math.round(duration*rate)
   let sum=0
   for(let i=start;i<start+frames;i++)sum+=(bank.readInt16LE(44+i*2)/32768)**2
   return Math.sqrt(sum/frames)
 }
 for(const family of ['pistol','heavy','rifle','shotgun']){
   for(const suffix of ['','2']){
     const stock=family+suffix,can=family+'Can'+suffix
     assert.ok(rms(can,0,.09)>.72*rms(stock,0,.09),family)
     assert.ok(rms(can,.11,.18)<rms(stock,.11,.18)*.65,family)
   }
 }
})
test('The HUD has no compass, location strip, stance indicator or crosshair, and the tiny dot starts hidden',()=>{
 const hud=html.slice(html.indexOf('<section id="hud"'),html.indexOf('</section>'))
 assert.doesNotMatch(hud,/id="(location|area|compass|tape|soundMark|stance|reticle)"/)
 assert.match(hud,/id="aimDot" hidden/)
 assert.match(hud,/id="mapBtn"/)
})
test('The debrief offers one deployment action',()=>{
 assert.ok(html.includes("ks('retry','Redeploy',true)"))
 assert.ok(!html.includes('Retry incident'))
 assert.ok(!html.includes('retrySame'))
})
test('Suspect profiles retain the new M1897 damage and original models and firing patterns',()=>{
 const section=(a,b)=>{
   const first=html.indexOf(a),end=html.indexOf(b,first)
   assert.ok(first>=0 && end>first)
   return createHash('sha256').update(html.slice(first,end)).digest('hex')
 }
 assert.equal(section('const ts={akm:','function Eh(A){'),'19f98e2bda5f71004763160402c7b911b4211efecaf6960c19b3b3d6aff28746')
 assert.ok(html.includes('capacity:6,reload:1.85,damage:56'))
 assert.equal(section('const ti={burst:',',Bc='),'d009f594e4320b0a431eec2360c51deb8a6b2f85f1fc2c73a98326ba3bd205d3')
 assert.equal(section('function tE(A){','const Tn=or*4'),'f6a442649751309a8dfd9885e24f0b3d284469c7f7746343b48fd8ce8a69f6d0')
})
test('Each selectable pack is embedded offline and loads independently on a host',()=>{
 const packs=[...html.matchAll(/<script type="text\/plain" id="(pack-([a-z0-9]+)-([a-f0-9]{12}))">([^<]+)<\/script>/g)]
 const ids=['gear','restaurant','house','gym',...catalog.guns.map(g=>g.id).filter(id=>id!=='revolver')]
 assert.deepEqual(packs.map(m=>m[2]),ids)
 for(const [,name,id,hash,base64] of packs){
   const data=Buffer.from(base64,'base64')
   const folder=id==='gym'||id==='house'||id==='restaurant'?id:id==='gear'?'armory':'armory/models'
   assert.equal(createHash('sha256').update(data).digest('hex').slice(0,12),hash)
   const master=fs.readFileSync(new URL('./release/'+folder+'/'+id+'.bin',import.meta.url))
   if(id==='gear'||id==='house'||id==='gym')assert.ok(data.equals(master))
   else{
     const files=unzipSync(data),original=unzipSync(master)
     if(id==='restaurant'){
       const lighting=unzipSync(fs.readFileSync(new URL('./release/restaurant/lighting.bin',import.meta.url)))
       assert.deepEqual(Object.keys(lighting).sort(),['ground.webp','light.rgb','tiles.webp'])
       Object.assign(original,lighting)
     }
     // Original retains each source file verbatim, including all index
     // buffers. Reject unknown additions, empty or out-of-bounds LODs.
     for(const [path,content] of Object.entries(original)){
       assert.ok(files[path]&&Buffer.from(files[path]).equals(content),id+'/'+path)
       delete files[path]
     }
     if(id!=='restaurant'){
       const {batches}=JSON.parse(new TextDecoder().decode(original.manifest))
       assert.ok(Object.keys(files).length>0,id)
       for(const [,,filename,count] of batches){
         const fast='fast/'+filename,bytes=files[fast]
         if(!bytes)continue
         assert.ok(bytes.length>0&&bytes.length%6===0)
         assert.ok(bytes.length<original[filename].length-16*count)
         assert.ok(new Uint16Array(bytes.buffer,bytes.byteOffset,bytes.length/2).every(i=>i<count))
         delete files[fast]
       }
     }
     assert.deepEqual(Object.keys(files),[])
   }
   if(fs.existsSync('dist/index.html'))assert.ok(data.equals(fs.readFileSync('dist/assets/'+name+'.bin')))
 }
})
test('The offline menu embeds one copy of the shared cover artwork',()=>{
 const cover=fs.readFileSync(new URL('../public/cover.webp',import.meta.url),'base64')
 const css=html.match(/<style>([\s\S]*?)<\/style>/)[1]
 assert.equal(css.split('data:image/webp;base64,'+cover).length-1,1)
 assert.ok(!css.includes('cover.webp'))
})
test('The offline asset pack still matches public/mall.bin',()=>{
 const pack=html.match(/id="baked">([^<]+)</)[1]
 assert.deepEqual(Buffer.from(pack,'base64'),fs.readFileSync(new URL('../public/mall.bin',import.meta.url)))
})
const wasm=Buffer.from(html.match(/application\/wasm;base64,([A-Za-z0-9+/=]+)/)[1],'base64')
const module=new WebAssembly.Module(wasm)
test('The embedded renderer has no imports and exposes worker and bounds support',()=>{
 assert.deepEqual(WebAssembly.Module.imports(module),[])
 const api=new WebAssembly.Instance(module).exports
 assert.equal(typeof api.band,'function')
 assert.equal(typeof api.boxes,'function')
})
function scene(lo,hi){
 const a=new WebAssembly.Instance(module).exports
 let ptr=a.__heap_base.value
 a.memory.grow(16)
 function put(Type,values){
  const p=ptr
  new Type(a.memory.buffer,p,values.length).set(values)
  ptr=(p+Type.BYTES_PER_ELEMENT*values.length+15)&~15
  return p
 }
 const vec=x=>put(Float32Array,x),w=129,h=101
 const view=vec([1,0,0,0,0,1,0,0,0,0,-1,-1,0,0,0,0])
 const position=z=>vec([1,0,0,0,0,1,0,0,0,0,1,0,0,0,z,1])
 const triangle=tip=>put(Uint32Array,[vec([-1,-1,0,1,-1,0,0,1,tip]),0,0,0,0,0,put(Uint16Array,[0,1,2]),3,3])
 const mesh=triangle(0),clip=triangle(1.1)
 a.reset(0,0,0)
 a.add(mesh,vec(Array(18).fill(0)),0,position(-2),9,1,1,0,0,1,1)
 const start=ptr;ptr+=w*h*16
 a.buffers(start,start+w*h*8,w*h)
 if(lo!=null)a.band(lo,hi)
 return function run(z,tip=false,x=0){
  new Float32Array(a.memory.buffer,view,16)[12]=x
  a.begin(w,h,view,0,0)
  a.model(tip?clip:mesh,0,position(z),0,9,1,0,1,0)
  a.finish()
  const p=new Uint32Array(a.memory.buffer,a.pixels(),w*h)
  return p.slice((lo||0)*w,(hi||h)*w)
 }
}
test('Worker bands agree with full frames through clipping, depth changes and cache reuse',()=>{
 const full=scene(),bands=[scene(0,39),scene(39,69),scene(69,101)]
 for(const f of [[-1],[-3],[-1,true],[-1,true,.21],[-3,false,.21],[-3],[-1]]){
  const pixels=full(...f),p=new Uint32Array(pixels.length)
  let j=0
  for(const run of bands){const b=run(...f);p.set(b,j);j+=b.length}
  assert.deepEqual(p,pixels)
  if(!f[1])assert.equal(p[50*129+64]&0xffffff,f[0]===-1?0xff00:0xff)
 }
})
