import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {unzipSync} from 'fflate'
import * as T from 'three'
import {restaurantSpace} from './release/restaurant/space.mjs'
import {chooseBarricade,patrolBarricade} from './release/restaurant/mission.mjs'
import {boardedWindows,kitchenShutter} from './release/restaurant/scene.mjs'

// Test the actual scene triangles and hinges without decoding textures or
// requiring a GPU. The browser loads the same buffer views on deployment.
function loadRestaurant(room) {
  const data=readFileSync(new URL('./release/restaurant/restaurant.bin',import.meta.url))
  const files=unzipSync(data,{filter:file=>['scene.json','mesh.bin'].includes(file.name)})
  const {pivots,meshes}=JSON.parse(new TextDecoder().decode(files['scene.json']))
  const {buffer,byteOffset}=files['mesh.bin']
  const scene=new T.Scene(),material=new T.MeshBasicMaterial({side:T.DoubleSide})
  const doors=pivots.map(pivot=>{
    const door=new T.Group()
    door.position.fromArray(pivot)
    scene.add(door)
    return door
  })
  for(const [id,part,start,vertices,indices] of meshes){
    const geo=new T.BufferGeometry(),offset=start+byteOffset
    geo.setAttribute('position',new T.BufferAttribute(new Float32Array(buffer,offset,3*vertices),3))
    geo.setIndex(new T.BufferAttribute(new Uint16Array(buffer,offset+32*vertices,indices),1))
    const mesh=new T.Mesh(geo,material)
    mesh.userData={materialId:id,glass:id===26}
    if(part<0)scene.add(mesh)
    else{
      mesh.position.copy(doors[part].position).multiplyScalar(-1)
      doors[part].add(mesh)
    }
  }
  if(room)scene.add(...boardedWindows(T))
  if(room?.door===3)scene.add(kitchenShutter(T))
  return {scene,doors}
}
function interact(space,p) {
  space.update(p,.01,true)
  for(let i=0;i<25;i++)space.update(p,.03,false)
}

test('The barricade can be in any of four rooms and never repeats on the next deployment',()=>{
  const rooms=[3,4,5,6]
  for(const last of [null,...rooms]){
    const eligible=rooms.filter(n=>n!==last)
    assert.deepEqual(eligible.map((_,i)=>chooseBarricade(last,()=>(i+.5)/eligible.length).door),eligible)
  }
})

test('Each suspect is behind a working door, out of sight until the room is breached',()=>{
  for(const [i,[x,z]] of [[-11.3,4.84],[-12.23,14.8],[-11.72,14.8],[-.5,17.8]].entries()){
    const room=chooseBarricade(null,()=>i/4),lot=loadRestaurant(room)
    const space=restaurantSpace(lot,T.Raycaster,room)
    const suspect={...room,y:.005},p={x,y:0,z}
    assert.ok(space.indoors(suspect))
    assert.ok(!space.blocked(x,z,0)&&!space.blocked(room.x,room.z,0))
    for(const point of [space.spawn,{x:-14,y:0,z:.5},{x:-8,y:0,z:0},p]){
      assert.ok(!space.clear(suspect,point,1.39,1.61))
    }
    assert.equal(space.update(p,.02,false),'[F]  Force door')
    assert.equal(space.update(p,.02,true),'Forcing door…')
    for(let j=0;j<20;j++)space.update(p,.05,true)
    assert.ok(space.clear(suspect,p,1.39,1.61))
    assert.equal(space.update(p,.02,false),'[F]  Close door')
    interact(space,p)
    assert.equal(space.update(p,.02,false),'[F]  Open door')
    assert.ok(!space.clear(suspect,p,1.39,1.61))
    interact(space,p)
    const [dx,dz]=[[1.7,0],[-1.7,0],[1.7,0],[0,-1.6]][i]
    space.move(p,dx,dz)
    assert.ok(Math.hypot(p.x-x,p.z-z)>1.2)
    assert.ok(Math.hypot(p.x-room.x,p.z-room.z)<2.8)
    assert.ok(space.clear(p,suspect,1.63,.8))
  }
})

test('Drive-through boards block the old sightline and shots in missions only',()=>{
  const room=chooseBarricade(null,()=>0)
  const sandbox=restaurantSpace(loadRestaurant(),T.Raycaster)
  const mission=restaurantSpace(loadRestaurant(room),T.Raycaster,room)
  const officer={x:2.4,y:0,z:3.9},suspect={...room,y:.005}
  assert.ok(sandbox.clear(officer,suspect,1.61,1.39))
  assert.ok(!mission.clear(officer,suspect,1.61,1.39))
  assert.ok(!mission.clear(suspect,officer,1.39,1.61))
  for(const z of [3.016,4.01,10.768,11.762]){
    assert.ok(sandbox.ray(2.4,1.52,z,-1,0,0,2,true)>1.2)
    assert.ok(mission.ray(2.4,1.52,z,-1,0,0,2,true)<1.1)
    const p={...officer,z}
    mission.move(p,-2,0)
    assert.ok(p.x>1.7)
  }
})

test('Patrol paths clear the door sweep, react to a breach and pause for orders or handoff',()=>{
  for(let i=0;i<4;i++){
    const room=chooseBarricade(null,()=>i/4),lot=loadRestaurant(room)
    const space=restaurantSpace(lot,T.Raycaster,room)
    const a={x:room.x,z:room.z,y:.005,yaw:0,reloadTime:0}
    const s={lot,space,barricade:room,enemy:a,p:{...space.spawn}}
    const door=lot.doors[room.door].position
    const distance=p=>Math.hypot(a.x-p.x,a.z-p.z)
    const step=()=>{
      patrolBarricade(s,.05,()=>.2)
      assert.ok(space.indoors(a)&&!space.blocked(a.x,a.z,a.y))
      assert.ok(distance(door)>1.249+.052+.31)
    }
    let cover=false,flank=false
    for(let tick=0;tick<250;tick++){
      step()
      cover||=distance(room.cover)<.01
      flank||=distance(room.flank)<.01
    }
    assert.ok(cover&&flank)
    const [x,z]=[[-11.3,4.84],[-12.23,14.8],[-11.72,14.8],[-.5,17.8]][i]
    s.p={x,z,y:0}
    assert.ok(!space.clear(s.p,a,1.61,1.39))
    space.update(s.p,.05,true)
    step()
    assert.ok(a.alert>0)
    for(let tick=0;tick<32;tick++){
      space.update(s.p,.05,false)
      step()
    }
    assert.ok(space.clear(s.p,a,1.61,1.39))
    a.target=s.p
    a.see=.05
    step()
    const sighted={x:a.x,z:a.z}
    a.see=1
    s.command=.5
    for(let tick=0;tick<30;tick++)step()
    assert.equal(distance(sighted),0)
    s.command=0
    a.alarmed=true
    for(let tick=0;tick<28;tick++)step()
    assert.ok(distance(sighted)>.3)
    s.post={downed:true}
    const downed={x:a.x,z:a.z}
    for(let tick=0;tick<40;tick++)step()
    assert.equal(distance(downed),0)
  }
})

test('The restaurant spawn faces the double doors. A held key operates both leaves once.',()=>{
  const lot=loadRestaurant(),space=restaurantSpace(lot,T.Raycaster)
  const sounds=[]
  space.onDoor=key=>sounds.push(key)
  const p={...space.spawn}
  assert.equal(space.indoors(p),false)
  assert.equal(space.blocked(p.x,p.z,p.y),false)
  space.move(p,8,0)
  assert.ok(p.x<-15.85)
  assert.equal(space.indoors(p),false)
  assert.equal(space.update(p,.01,false),'[F]  Open doors')
  for(let i=0;i<30;i++)space.update(p,.04,true)
  assert.deepEqual(sounds,['latch'])
  assert.equal(lot.doors[0].rotation.y,Math.PI/2)
  assert.equal(lot.doors[1].rotation.y,-Math.PI/2)
  assert.equal(space.update(p,.01,false),'[F]  Close doors')
  space.move(p,-15.5443-p.x,0)
  interact(space,p)
  assert.equal(space.blocked(p.x,p.z,p.y),false)
  assert.equal(space.update(p,.01,false),'[F]  Close doors')
  assert.deepEqual(sounds,['latch']) // no slam when a closing door yields
  space.move(p,2,0)
  assert.ok(p.x>-14)
  assert.equal(space.indoors(p),true)
})

test('Side, kitchen, restroom and rear doors track the geometry for movement and ray hits',()=>{
  const space=restaurantSpace(loadRestaurant(),T.Raycaster)
  for(const [x,z,dx,dz] of [[-.5,.43,-2.2,0],[-11.25,4.87,2,0],[-12.4,14.8,-1.8,0],
      [-11.5,14.8,1.8,0],[-.56,18.2,0,-2.3]]){
    const p={x,y:0,z}
    const ray=()=>space.ray(x,1.52,z,dx,0,dz,1)
    assert.equal(space.near(p),true)
    assert.ok(ray()<1)
    assert.equal(space.hitDoor,true)
    interact(space,p)
    assert.equal(ray(),1)
    assert.equal(space.hitDoor,false)
    space.move(p,dx,dz)
    assert.ok(Math.hypot(p.x-x-dx,p.z-z-dz)<.001)
    assert.equal(space.near(p),true)
    space.move(p,-dx,-dz)
    interact(space,p)
    assert.ok(ray()<1)
  }
})

test('A pane blocks movement but allows shots through. The adjoining wall stops both.',()=>{
  const space=restaurantSpace(loadRestaurant(),T.Raycaster)
  for(const z of [-6.4,-4]){
    const p={x:-16.7,y:0,z}
    const solid=space.ray(p.x,1.5,z,1,0,0)
    const shot=space.ray(p.x,1.5,z,1,0,0,160,true)
    assert.ok(solid<1.2)
    if(z===-6.4)assert.ok(shot>10)
    else assert.equal(shot,solid)
    space.move(p,3,0)
    assert.ok(p.x<-15.8)
    assert.equal(space.near(p),false)
  }
})
