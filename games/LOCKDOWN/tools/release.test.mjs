import fs from 'node:fs'
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {createHash} from 'node:crypto'
const html=fs.readFileSync(new URL('../Lockdown.html',import.meta.url),'utf8')
test('The offline release matches the verified incident build',()=>{
 assert.equal(createHash('sha256').update(html).digest('hex'),'d9628a4fc2f6df7435391fe3698ba4ed5f691e031703035e44f266ce1bbdf470')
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
