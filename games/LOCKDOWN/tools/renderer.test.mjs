import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const module=new WebAssembly.Module(readFileSync(new URL('../src/fast.wasm',import.meta.url)))
function setup(){
 const api=new WebAssembly.Instance(module).exports
 let ptr=api.__heap_base.value
 api.memory.grow(300)
 function put(Type,values){
  const p=ptr
  new Type(api.memory.buffer,p,values.length).set(values)
  ptr=(p+Type.BYTES_PER_ELEMENT*values.length+15)&~15
  return p
 }
 const vec=x=>put(Float32Array,x)
 const camera=vec([1,0,0,0,0,1,0,0,0,0,-1,-1,0,0,0,0])
 const position=z=>vec([1,0,0,0,0,1,0,0,0,0,1,0,0,0,z,1])
 const triangle=(tip=0)=>put(Uint32Array,[vec([-1,-1,0,1,-1,0,0,1,tip]),0,0,0,0,0,put(Uint16Array,[0,1,2]),3,3])
 const mesh=triangle()
 const red=()=>api.add(mesh,vec(Array(18).fill(0)),0,position(-2),9,1,1,0,0,1,1)
 const green=(depth,g=mesh)=>api.model(g,0,position(depth),0,9,1,0,1,0)
 const frame=(offset=0)=>{
  new Float32Array(api.memory.buffer,camera,16)[12]=offset
  api.begin(64,64,camera,0,0)
 }
 const center=()=>new Uint32Array(api.memory.buffer,api.pixels(),4096)[32*64+32]&0xffffff
 api.reset(0,0,0)
 return {api,red,green,frame,center,triangle,cache:()=>api.cache(api.__heap_base.value+65536)}
}
test('Fast renderer works entirely offline with no imported functions or memory',()=>{
 assert.deepEqual(WebAssembly.Module.imports(module),[])
})
test('Static frame reuse preserves depth, keeps actors dynamic and invalidates on camera moves',()=>{
 const {api,red,green,frame,center,cache}=setup()
 red();cache()
 frame();assert.equal(center(),0xff)
 assert.equal(api.visible(0,0,-4,.1),0)
 assert.equal(api.visible(0,0,-1,.1),1)
 frame();green(-1);assert.equal(center(),0xff00)
 frame();green(-4);assert.equal(center(),0xff)
 frame(2);assert.notEqual(center(),0xff)
 frame();assert.equal(center(),0xff)
 api.reset(1,0,0);frame();assert.notEqual(center(),0xff)
})
test('A triangle crossing the camera plane still draws its visible portion',()=>{
 const {green,frame,center,triangle}=setup()
 frame();green(-1,triangle(1.2));assert.equal(center(),0xff00)
})
