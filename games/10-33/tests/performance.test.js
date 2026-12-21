import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { renderBudget } from '../src/performance.js'
import { interiorCache } from '../src/scenery/interior.js'
import { distantStock } from '../src/models/shelves.js'
import { patrolControls } from '../src/controls.js'

test('Auto ignores an isolated hitch, backs off under load and recovers gradually', () => {
  const budget=renderBudget()
  assert.equal(budget.resize(1080,'Auto'),720)
  let time=0
  const advance=(n,ms,play=true)=>{
    let h
    for(let i=0;i<n;i++) h=budget.frame(time+=ms,play)
    return h
  }
  advance(8,16)
  advance(1,110)
  assert.equal(advance(22,16),720)
  assert.equal(advance(14,94),360)
  assert.equal(advance(18,16),360)
  assert.ok(advance(320,16)>360)
  assert.equal(advance(140,110),360)
  assert.equal(advance(140,33,false),360)
})

test('Fixed high and performance settings respect both buffer and viewport limits', () => {
  const budget=renderBudget()
  assert.equal(budget.resize(1440,'High'),930)
  for(let i=0;i<60;i++) assert.equal(budget.frame(100*i,true),930)
  assert.equal(budget.resize(1440,'Performance'),540)
  for(let i=1;i<12;i++) budget.frame(100*i,true)
  assert.equal(budget.frame(1200,true),300)
  assert.equal(budget.resize(240,'Auto'),240)
  assert.equal(budget.frame(1,true),240)
})

test('Cached geometry keeps dynamic objects live and invalidates on movement, zoom, resize or pause', () => {
  const scene=new THREE.Scene(), root=new THREE.Group()
  scene.add(root)
  const shelf=new THREE.Mesh(new THREE.BoxGeometry().translate(2,1,-18))
  const actor=new THREE.Mesh(new THREE.BoxGeometry())
  root.add(shelf)
  scene.add(actor)
  const camera=new THREE.PerspectiveCamera()
  camera.layers.enable(2)
  camera.position.set(1,1.6,-17)
  const mask=camera.layers.mask
  let target=null
  const passes=[]
  const renderer={
    domElement:{width:640,height:360},
    setRenderTarget(t) { target=t },
    render(world,view) {
      passes.push([!!target,view.layers.test(shelf.layers),view.layers.test(actor.layers)])
    },
  }
  const render=interiorCache(scene,root)
  const draw=(enable=true)=>{
    passes.length=0
    render(renderer,camera,enable)
    assert.equal(target,null)
    assert.equal(camera.layers.mask,mask)
    return passes
  }
  for(const change of [
    ()=>camera.position.x+=.01,
    ()=>camera.rotation.y+=.01,
    ()=>{camera.fov=46; camera.updateProjectionMatrix()},
    ()=>renderer.domElement.width++,
  ]) {
    for(let i=0;i<4;i++) draw()
    assert.deepEqual(draw(),[[false,false,true]])
    change()
    assert.deepEqual(draw(),[[false,true,true]])
  }
  draw()
  draw()
  assert.deepEqual(draw(),[[true,true,false],[false,false,true]])
  assert.deepEqual(draw(false),[[false,true,true]])
})

test('Shelf LOD uses hysteresis, retains close detail and respects original UV sheets', () => {
  const stock=distantStock()
  stock.add([-.5,0,-.5,0,0,.5,1,.5,1,1],1)
  const full=new THREE.BoxGeometry()
  const material=new THREE.MeshBasicMaterial({map:new THREE.Texture(),vertexColors:true})
  const mesh=new THREE.Mesh(full,material)
  const select=stock.finish(mesh), camera=new THREE.PerspectiveCamera(70)
  camera.position.z=6
  select(camera,false)
  assert.notEqual(mesh.geometry,full)
  camera.position.z=5.4
  select(camera,false)
  assert.notEqual(mesh.geometry,full)
  camera.fov=46
  select(camera,false)
  assert.equal(mesh.geometry,full)
  camera.position.z=15
  select(camera,true)
  assert.equal(mesh.geometry,full)
  material.map=new THREE.Texture()
  select(camera,false)
  assert.equal(mesh.geometry,full)
  assert.equal(mesh.material,material)
})

test('Quick taps fire once and Alt clears held buttons even without pointer lock', t => {
  const canvas=new EventTarget(), player={playing:true}
  globalThis.window=new EventTarget()
  globalThis.document=new EventTarget()
  t.after(()=>{delete globalThis.window; delete globalThis.document})
  const read=patrolControls(canvas,player)
  const press=button=>canvas.dispatchEvent(Object.assign(new Event('mousedown'),{button}))
  press(0)
  window.dispatchEvent(Object.assign(new Event('mouseup'),{button:0}))
  assert.equal(read().fire,true)
  assert.equal(read().fire,false)
  press(0)
  press(2)
  assert.equal(read().aim,true)
  window.dispatchEvent(Object.assign(new Event('keydown'),{key:'Alt',code:'AltLeft'}))
  assert.equal(read().fire,false)
  assert.equal(read().aim,false)
})
