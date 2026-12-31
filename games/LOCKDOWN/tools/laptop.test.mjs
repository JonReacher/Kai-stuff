import {test} from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {Matrix4} from 'three'
import {resolutionControl, videoSettings} from './release/laptop/video.mjs'
import {mallLight, shadeTiles} from './release/laptop/light.mjs'

test('Auto limits the 3D workload at both ThinkPad display resolutions and high DPI', () => {
  for (const cpu of [true,false]) {
    for (const [w,h,dpr] of [[1600,900,1],[1920,1080,1],[1536,864,1.25],[960,540,2],[2560,1080,1],[750,1200,2]]) {
      const control = resolutionControl()
      const {ratio,maxPixels} = control.size(w,h,dpr,'Auto',cpu)
      assert.equal(maxPixels, 1280*720)
      assert.ok(ratio <= 1)
      assert.ok(Math.floor(w*ratio)*Math.floor(h*ratio) <= (cpu ? 1024*576 : 1152*648))
      if (w === 1920) assert.equal(Math.floor(w*ratio), cpu ? 1024 : 1152)
    }
  }
})

test('Auto drops quickly, ignores a cached stationary view and recovers with sustained movement', () => {
  const control = resolutionControl()
  const width = () => Math.round(1920*control.size(1920,1080,1,'Auto',false).ratio)
  const camera = new Matrix4()
  assert.equal(width(),1152)
  control.update(28,28)
  assert.equal(width(),1152)
  control.update(28,28)
  assert.equal(width(),1024)
  control.update(17,17)
  assert.equal(width(),800)
  for(let i=0;i<5;i++) control.update(12,12)
  assert.equal(width(),704)
  for(let i=0;i<8;i++) {
    for(let frame=0;frame<60;frame++) control.sample(camera)
    control.update(60,60)
  }
  assert.equal(width(),704)
  for(let i=0;i<28;i++) {
    for(let frame=0;frame<50;frame++) {
      camera.elements[12] += .04
      control.sample(camera)
    }
    control.update(50,50)
    if(i<3) assert.equal(width(),704)
    if(i===3) assert.equal(width(),800)
  }
  assert.equal(width(),1280)
})

test('Manual scales stay fixed, disabling the Auto memory reservation', () => {
  const control = resolutionControl()
  for (const [quality,ratio] of [['Native',2],['85%',1.7],['70%',1.4]]) {
    assert.deepEqual(control.size(900,600,2,quality,true), {ratio})
    assert.equal(control.update(9,9), false)
    assert.deepEqual(control.size(900,600,2,quality,true), {ratio})
  }
})

test('Migrate previous automatic defaults once and honor explicit settings', () => {
  const previous = {quality:'Native',engine:'Fast',reflections:false}
  videoSettings(previous)
  assert.equal(previous.quality,'Auto')
  const current = {quality:'Native',engine:'Fast',reflections:true,sensitivity:77}
  videoSettings(current)
  assert.deepEqual(current, {quality:'Auto',engine:'Fast',reflections:false,sensitivity:77,videoVersion:1})
  current.quality='Native'
  current.reflections=true
  videoSettings(current)
  assert.equal(current.quality,'Native')
  assert.equal(current.reflections,true)
  for (const engine of ['CPU','Original','Fast']) {
    const saved = {engine,quality:'70%',reflections:true}
    videoSettings(saved)
    assert.deepEqual(saved,{engine,quality:'70%',reflections:true,videoVersion:1})
  }
  const saved = {quality:'NaN',engine:'missing'}
  videoSettings(saved)
  assert.equal(saved.quality,'Auto')
  assert.equal(saved.engine,'Fast')
})

test('Contact shadows respect floor height, skip glass and shade CPU tiles only in bounds', () => {
  const box = {x:0,z:0,w:1,d:1,a:0,b:1}
  const map = mallLight([box,{...box,x:4,a:5.6,b:6.6},{...box,x:8,type:'glass'}])
  const mask = (x,level) => map.data[((map.width * 480 + 192 + x * 8) * 4) + level]
  assert.ok(mask(0,0)>0 && mask(4,1)>0)
  assert.equal(mask(0,1) + mask(4,0) + mask(8,0), 0)
  const buffer = new ArrayBuffer(16+6*3*4+1)
  new Uint32Array(buffer,0,3).set([16,6,3])
  const pixels = new Uint8Array(buffer,16).fill(120)
  shadeTiles(buffer,0,{width:2,height:1,data:[215,0,0,0,0,0,255,0]})
  assert.ok(pixels[0]<pixels[12])
  assert.equal(pixels.at(-1),120)
  assert.equal(pixels[3],120)
})

test('Hosted build uses the same module as the offline file', t => {
  if (!fs.existsSync('dist/index.html')) return t.skip('Run npm run build to generate dist')
  const name = fs.readFileSync('dist/index.html','utf8').match(/src="\.\/(assets\/index-[a-f0-9]+\.js)"/)[1]
  const offline = fs.readFileSync('Lockdown.html','utf8').split('<script type="module">')[1].split('</script>')[0]
  assert.ok(fs.readFileSync('dist/'+name,'utf8') === offline)
})
