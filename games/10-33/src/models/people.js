import * as THREE from 'three'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { bindSheet } from './textures.js'
import { texture, randomStream, box, group, batch } from '../scenery/paint.js'

export async function loadPeople() {
  const embedded = document.getElementById('packed-people')
  if (embedded) return JSON.parse(embedded.textContent)
  try {
    const r = await fetch('/models/people.json')
    if (r.ok && r.headers.get('Content-Type')?.includes('json')) return await r.json()
  } catch (error) { console.warn('Local character pack unavailable.', error) }
  return []
}

// Each FBX is stored in its own bind pose, in metres, with its original UVs.
// A local diffuse texture can replace the wardrobe without changing the rig.
const outfits = {
  Character_15: [0x353637,0x47535b,0xc79175,0x291f1b],
  Character_16: [0x2d303b,0x55543b,0xcf9975,0x703a23],
  Character_03: [0x354565,0x927452,0xcf9d7d,0x392b1f],
  Character_14: [0x3d3b3a,0x897957,0x965738,0x33201c],
  Character_06: [0x883832,0xb1a480,0xc99776,0x30221c],
  Character_Female_01: [0x484045,0x334865,0xdeaa90,0x773c27],
  Character_Female_05: [0x597184,0x353639,0xd6a47d,0x473129],
  Character_17_Police: [0x263043,0x242736,0xc59174,0x3a2d21],
}
function fabric(skin,hair,shirt) {
  const rng = randomStream(253)
  const map = texture(512,512,c=>{
    c.fillStyle='#eeeae3'
    c.fillRect(0,0,512,512)
    // Front of the head, centered on the nose bridge.
    const oval = (x,y,w,h,fill)=>{
      c.fillStyle=fill
      c.beginPath()
      c.ellipse(x,y,w,h,0,0,Math.PI*2)
      c.fill()
    }
    const shade = (x,y,w,h,col)=>{
      c.save()
      c.translate(x,y)
      c.scale(w,h)
      const g=c.createRadialGradient(0,0,0,0,0,1)
      g.addColorStop(0,col); g.addColorStop(1,'#13090700')
      c.fillStyle=g;c.fillRect(-1,-1,2,2)
      c.restore()
    }
    const css = value => '#' + value.toString(16).padStart(6,'0')
    c.fillStyle=css(hair)
    c.fillRect(0,0,256,256)
    c.fillStyle=css(skin)
    c.beginPath()
    c.moveTo(43,132)
    c.lineTo(68,63)
    c.quadraticCurveTo(99,53,163,61)
    c.lineTo(193,69)
    c.lineTo(215,126)
    c.lineTo(209,252)
    c.lineTo(48,252)
    c.closePath()
    c.fill()
    for (const side of [-1,1]) {
      const x = 128+side*34
      shade(x,116,42,31,'#42251bd4')
      shade(x+side*14,157,34,30,'#b062485e')
      oval(x,116,15,5,'#49382e')
      oval(x,117,13,3.7,'#cab5a1')
      oval(x-1,116,5,5,'#241718')
      oval(x-2,115,1.1,1.1,'#fff')
      c.fillStyle='#2b201c'
      c.beginPath()
      c.moveTo(x-21*side,106); c.lineTo(x+6*side,97); c.lineTo(x+23*side,102)
      c.lineTo(x+5*side,104); c.lineTo(x-19*side,111); c.fill()
      shade(128+side*10,137,10,23,'#652e2099')
      oval(128+side*8,148,4,2,'#6b4238')
    }
    shade(128,173,32,12,'#7a352ace')
    oval(128,173,22,1.7,'#52352a')
    shade(128,188,19,8,'#77533f57')
    c.fillStyle = css(shirt)
    c.fillRect(0,229,256,27)
    for(let i=0;i<120;i++){
      const x=265+rng()*233,y=258+rng()*250
      shade(x,y,6+rng()*73,2+rng()*6,'#12161a35')
    }
    const data=c.getImageData(0,0,512,512)
    for(let i=0;i<data.data.length;i+=4){
      const l = (rng()-.5)*33
      for(let k=0;k<3;k++)data.data[i+k]+=l
    }
    c.putImageData(data,0,0)
  })
  map.magFilter=THREE.LinearFilter
  map.minFilter=THREE.LinearMipmapLinearFilter
  map.generateMipmaps=true
  return map
}

function characterMesh(data) {
  const {name,position,weights,joints,faces,uv} = data
  const [shirt,pants,skin,hair] = outfits[name]
  const shortSleeve = /_06|_14|Police/.test(name)
  const female=name.includes('Female')
  const geo = new THREE.BufferGeometry()
  const colors=[], mapUV=[], vertex=[], js=[], ws=[]
  const shared=new Map(), indices=[], sheets=[]
  const bones=data.bones.map(([name])=>{const b=new THREE.Bone();b.name=name;return b})
  const base=data.bones.map(row=>new THREE.Vector3(...row.slice(2)))
  for (const [i,[,parent]] of data.bones.entries()) {
    bones[i].position.copy(base[i])
    if (parent>=0) {
      bones[i].position.sub(base[parent])
      bones[parent].add(bones[i])
    }
  }
  const head = base[bones.findIndex(b=>b.name==='Head')]
  const top = Math.max(...position.filter((_,i)=>i%3===1))
  const h = head.y + (female?.077:.084)
  const averaged = new THREE.BufferGeometry()
  averaged.setAttribute('position',new THREE.Float32BufferAttribute(position,3))
  averaged.setIndex(faces)
  averaged.computeVertexNormals()
  const normals = []
  const center = new THREE.Vector3(), v = new THREE.Vector3()
  for (let k=0;k<faces.length;k+=3) {
    center.setScalar(0)
    for (let j=0;j<3;j++) center.add(v.fromArray(position,faces[k+j]*3))
    center.multiplyScalar(1/3)
    const {x,y,z}=center
    const bone = bones[joints[faces[k]*4]].name
    const arm = /Arm|Hand/.test(bone)
    const face = y>head.y-.039 && Math.abs(x)<.105 && z>head.z+.018
    let ink = shirt
    if (arm) {
      if (/Hand/.test(bone) || (shortSleeve && /ForeArm/.test(bone))) ink = skin
    } else if (y>head.y-.04 && Math.abs(x)<.105) {
      ink = y>top-.056 || (z<head.z+.026 && y>head.y+.003) ? hair : skin
      if (face) ink = 0xffffff
    } else if (y<.14 || /Foot|Toe/.test(bone)) ink=0x242323
    else if (/Leg/.test(bone) || y<base[0].y-.035) ink=pants
    else if (y<base[0].y+.009) ink=0x242020
    else if (Math.abs(x)<.09 && z>.012 && /Female_05|_15/.test(name)) ink = name.endsWith('15')?0x514e49:0xd9d3c9
    const color=new THREE.Color(ink)
    for(let j=0;j<3;j++) {
      const i=faces[k+j]
      // Share skinned vertices only across corners with identical UVs and
      // fabric. UV seams remain intact when a local texture is loaded.
      const u=uv[(k+j)*2], w=uv[(k+j)*2+1]
      const key=i+'_'+ink+'_'+u+'_'+w+'_'+face
      const prior=shared.get(key)
      if (prior!==undefined) {
        indices.push(prior)
        continue
      }
      indices.push(shared.size)
      shared.set(key,shared.size)
      sheets.push(u,w)
      v.fromArray(position,i*3)
      vertex.push(v.x,v.y,v.z)
      const n=averaged.attributes.normal
      normals.push(n.getX(i),n.getY(i),n.getZ(i))
      const shade = THREE.MathUtils.clamp(.91+n.getY(i)*.25 + Math.sin(v.y*57)*.041,.48,1.16)
      colors.push(color.r*shade,color.g*shade,color.b*shade)
      if (face) mapUV.push(THREE.MathUtils.clamp(128+v.x*1000,3,252)/512,
        1-THREE.MathUtils.clamp(117+(h-v.y)*1010,3,252)/512)
      else mapUV.push(.51+Math.abs(v.x+v.z*.4)*.87,.03+Math.abs((v.y*1.3)%.44))
      for (let n=0;n<4;n++) { js.push(joints[i*4+n]); ws.push(weights[i*4+n]) }
    }
  }
  geo.setIndex(indices)
  geo.setAttribute('position',new THREE.Float32BufferAttribute(vertex,3))
  geo.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3))
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3))
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(mapUV,2))
  geo.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(js,4))
  geo.setAttribute('skinWeight',new THREE.Float32BufferAttribute(ws,4))
  const mat=new THREE.MeshPhongMaterial({map:fabric(skin,hair,shirt),vertexColors:true,shininess:9,specular:0x151615})
  const mesh=new THREE.SkinnedMesh(geo,mat)
  mesh.name=name
  mesh.add(bones[0])
  mesh.bind(new THREE.Skeleton(bones))
  mesh.normalizeSkinWeights()
  // Conservative bound includes both raised hands, the crouch and stride.
  mesh.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,top*.5,0),1.46)
  mesh.userData.height=top
  bindSheet(name,mesh,sheets)
  return mesh
}

const v = new THREE.Vector3(), q = new THREE.Quaternion(), zero = new THREE.Quaternion()

const templates = new WeakMap()
// Register the full wardrobe before the texture picker becomes usable.
// A later call can feature someone who was absent from the first scene.
export function preparePeople(pack) {
  for (const data of pack) if (!templates.has(data)) templates.set(data,characterMesh(data))
}
export function person(data,armed) {
  if (!templates.has(data)) templates.set(data,characterMesh(data))
  const mesh=clone(templates.get(data))
  const joint = Object.fromEntries(mesh.skeleton.bones.map(b=>[b.name,b]))
  const hip=joint.Hips.position.clone()
  const grip = group(joint.RightHand,0,-.083,.022)
  grip.name = 'Sidearm'
  box(grip,0x262629,0,-.012,0,.036,.122,.05)
  box(grip,0x212123,0,.054,.044,.042,.046,.219)
  box(grip,0x55595b,0,.074,.05,.041,.009,.21)
  box(grip,0x0d0e0f,0,.055,.157,.023,.023,.017)
  box(grip,0x191b1a,0,.084,.129,.009,.013,.014)
  batch(grip)
  const flare=new THREE.Mesh(new THREE.OctahedronGeometry(.074),new THREE.MeshBasicMaterial({color:0xffde95}))
  flare.position.set(0,.055,.246)
  flare.scale.z=2.2
  grip.add(flare)
  grip.visible=armed
  let stride=0
  // Rest axes differ between outfits. Swing each segment toward an anatomical
  // direction in actor space, then cancel the parent rotation at the joint.
  const axes={}
  for (const bone of mesh.skeleton.bones) axes[bone.name]=bone.position.clone().normalize()
  function aim(bone,end,x,y,z,parent=zero) {
    const node=joint[bone]
    node.quaternion.setFromUnitVectors(axes[end],v.set(x,y,z).normalize()).premultiply(q.copy(parent).invert())
    return node.quaternion
  }
  const upper=new THREE.Quaternion(), lower=new THREE.Quaternion()
  function pose(npc,dt,time) {
    const up = npc.state==='yielding' || npc.state==='surrender'
    const draw = npc.shooting && (!npc.target || npc.drawTime<.81)
    const low = npc.lower || 0
    const running = !!(npc.moving && npc.alert)
    const wave = npc.moving ? 1 : 0
    stride += dt*(running?9.6:5.8)
    const blend = 1-Math.exp(-dt*14)
    npc.reach = THREE.MathUtils.lerp(npc.reach || 0,draw?1:0,blend)
    npc.raised = THREE.MathUtils.lerp(npc.raised || 0,up?1:0,blend)
    npc.gait = THREE.MathUtils.lerp(npc.gait || 0,wave,blend)
    const motion=npc.gait, reach=npc.reach, hands=npc.raised
    joint.Hips.position.copy(hip)
    joint.Hips.position.y += .005*Math.sin(time*2.8)-low*.445-motion*(.024+.02*Math.cos(2*stride))
    joint.Hips.position.z -= low*.14
    joint.Spine.rotation.x = low*.22 + motion*.09 + (npc.stagger || 0)*.58
    joint.Head.rotation.x = (npc.armed ? -.09 : .25)*low-.05
    joint.Head.rotation.y = npc.look ? 0 : Math.sin(time*1.64)*.3
    const torso=joint.Spine.quaternion
    grip.visible=armed && npc.role!=='vest' && npc.state==='watch' && (npc.goal!=='crouch' || reach>.1)
    flare.visible=!!npc.flash
    for(const side of [-1,1]){
      const limb=side<0?'Right':'Left'
      const swing=side*Math.sin(stride)*motion*(running?.54:.32)
      const knee = low*(side<0?1.45:.67)
      const ankle = low*(side<0?.54:1.39)
      const bend = Math.max(0,-side*Math.cos(stride))*motion*.75
      upper.copy(aim(limb+'UpLeg',limb+'Leg',side*(.08+low*.18),-Math.cos(knee+swing),Math.sin(knee+swing)))
      lower.copy(aim(limb+'Leg',limb+'Foot',side*.03,-Math.cos(ankle+bend-swing),-Math.sin(ankle+bend-swing),upper)).premultiply(upper)
      joint[limb+'Foot'].quaternion.copy(lower).invert()
      if(low>.1 && side>0) joint[limb+'Foot'].rotateX(low*1.14)
      const right=side<0
      const cower = low>.1 && (!armed || npc.goal==='crouch')
      const back = npc.state==='secured'
      const aimPitch = npc.target ? -.2 : .04
      const ax = side*(.14+hands*.84+(cower?.35:0)-reach*.34)
      const ay = -1+hands*.97+reach*(right?.86:.37)
      const az = back ? -.55 : .1-swing*.65+reach*(right?1:.72)+(cower?.6:0)
      upper.copy(aim(limb+'Arm',limb+'ForeArm',ax,ay,az,torso)).premultiply(torso)
      const fx = side*(.03 - hands*.22 - reach*(right?.31:.44) - (cower?.68:0))
      const fy = back ? .02 : -.96+hands*2 + reach*(right?1.16+aimPitch:1.51)+(cower?1.82:0)+running*.42
      const fz = back ? -.7 : .29+reach*.75+hands*.07-swing*.32
      lower.copy(aim(limb+'ForeArm',limb+'Hand',fx,fy,fz,upper)).premultiply(upper)
      aim(limb+'Hand',limb+'HandIndex1',fx,fy,fz,lower)
      if (right) {
        q.multiplyQuaternions(lower,joint.RightHand.quaternion)
        grip.position.copy(axes.RightHandIndex1).multiplyScalar(.092)
        grip.quaternion.copy(q).invert()
        grip.rotateX((1-reach)*1.18 - reach*aimPitch + (npc.flash||0)*2)
        joint.RightHandIndex1.rotation.x=armed && !hands ? 1.13:0
      }
    }
  }
  return { mesh, pose }
}
