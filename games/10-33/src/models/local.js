import * as THREE from 'three'
import { texture, randomStream } from '../scenery/paint.js'

// Optional local exports retain material IDs, original UVs and triangle indices.
// The FBX files share a lot of geometry. Only the extra furniture is placed.
const sources = { map: 'six-twelve', rifle: 'patrol-rifle' }
const palette = {
  Asphalt: 0x887995, AsphaltDamaged: 0x3b3b52, Ground: 0x26253e, Road: 0x27283e,
  Brick: 0x544557, BrickSmallPainted: 0xaba3a9, Concrete: 0x9f93a3, Concrete_01: 0x5d5772,
  Sign: 0x139f9e, Plaster: 0xbda799, Office_Ceiling: 0xbfae9c, Tiles: 0xe9d7bb,
  Tiles_01: 0x9b9dad, MetalPlates: 0x947885, Roof_tiles: 0x454659, Metal: 0x57506a,
  Metal_01: 0x998990, Metal_02: 0x303148, Metal_03: 0x424259, Fuel_pump: 0x249ba2,
  Light: 0xfff4c4, spotlight: 0xffd484, Glass: 0x88c5dd, Shelving: 0x887780, Marble: 0x252134,
  ICE: 0xb9d2ed, Fridge: 0x92c6c5, Deposit: 0xa97147, Coffee_machine: 0x241d2c, Trash: 0x324055,
  Carpet: 0x635254, Carpet_01: 0x754142, Door: 0x826d65, Door_01: 0x70595c,
  '6twelve.001': 0x183744, '6twelve_Sign': 0x279d9c,
}
const wrappers = [0xf4b631, 0x2d94bb, 0xee452c, 0xdee7cb, 0x76a950, 0x863652, 0xe57936, 0x29567f]

function surface(name, rifle) {
  const random = randomStream(829)
  const map = texture(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#f8f8fc'
    ctx.fillRect(0, 0, w, h)
    if (/Tiles|Ceiling|Brick/.test(name)) {
      ctx.fillStyle = '#ada9aa'
      for (let y = 0; y < 128; y += 16) {
        ctx.fillRect(0, y, w, 1)
        for (let x = 0; x < 128; x += 16) ctx.fillRect(x, y, 1, 16)
      }
    }
    if (/Foods|Sweets/.test(name)) {
      for (let i = 0; i < 8; i++) {
        ctx.fillStyle = '#513342'
        ctx.fillRect(0, i * 16, w, 3)
        ctx.fillStyle = '#9da2ac'
        for (let j = 0; j < 32; j++) ctx.fillRect(random()*128|0, i*16+5, 3, 4)
      }
    }
    for (let i = 0; i < 4200; i++) {
      const light = random() < .93
      ctx.fillStyle = rifle ? (light ? '#17162a27' : '#3c2e445b') : (light ? '#17162a0f' : '#3c2e4426')
      ctx.fillRect(random()*128|0, random()*128|0, rifle ? 1 : 2, rifle ? 1 + (random()*5|0) : 1)
    }
  })
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  if (name === 'Glass') return new THREE.MeshBasicMaterial({
    color: 0x8dbae6, transparent: true, opacity: .14, side: THREE.DoubleSide, depthWrite: false,
  })
  const options = { vertexColors: true, side: THREE.DoubleSide, map }
  return rifle ? new THREE.MeshPhongMaterial({ ...options, flatShading: true, shininess: 16, specular: 0x353446 })
    : new THREE.MeshBasicMaterial(options)
}

function tint(object, material, center, normal, index) {
  const { x, y, z } = center
  if (material.startsWith('ak47')) {
    const wood = material === 'ak47_stocks' || object.includes('Grip') ||
      (material === 'ak47_body' && z < -.117 && z > -.297 && y < .032)
    return new THREE.Color(wood ? 0xb35a2b : Math.abs(normal.y) > .7 ? 0x646678 : 0x383e4e)
  }
  const snack = /Foods|Sweets|lighters/.test(material)
  let ink = snack ? wrappers[index % wrappers.length] : palette[material] ?? 0x706779
  if (snack && normal.y > .8) ink = 0xffda83
  if (material === 'Fuel_pump' && y > 1 && y < 2.5) ink = 0x263047
  if (material === 'Light' || material === 'spotlight') return new THREE.Color(ink)
  const inside = z < -14.25 && x > -1.5 && x < 10.4 && z > -28.5
  const light = inside ? .73 : z < -12.9 && x < 12 ? .57 : .49
  const color = new THREE.Color(ink)
  color.multiplyScalar(light * (1 + .32 * normal.y - .16 * normal.x))
  if (!inside) color.multiply(new THREE.Color(0xb4bbff))
  return color
}

// Bake color per triangle and batch by material. The 900+ groceries don't
// each need their own draw call. Moving parts remain separate.
export function unpack(rows, id) {
  const root = new THREE.Group()
  const batches = new Map()
  const rifle = id === 'rifle'
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3()
  const normal = new THREE.Vector3(), middle = new THREE.Vector3()
  for (const [index, [name, material, points, indices]] of rows.entries()) {
    const key = rifle ? name : name === 'Door_03' ? 'Entry_' + material : material
    if (!batches.has(key)) batches.set(key, { xyz: [], uv: [], rgb: [], material })
    const batch = batches.get(key)
    for (let i = 0; i < indices.length; i += 3) {
      a.fromArray(points, indices[i]*5)
      b.fromArray(points, indices[i+1]*5)
      c.fromArray(points, indices[i+2]*5)
      THREE.Triangle.getNormal(a, b, c, normal)
      middle.copy(a).add(b).add(c).multiplyScalar(1 / 3)
      const color = tint(name, material, middle, normal, index)
      for (let j = 0; j < 3; j++) {
        const p = indices[i+j]*5
        batch.xyz.push(points[p], points[p+1], points[p+2])
        batch.uv.push(points[p+3], points[p+4])
        batch.rgb.push(color.r, color.g, color.b)
      }
    }
  }
  for (const [name, data] of batches) {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(data.xyz, 3))
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(data.uv, 2))
    geo.setAttribute('color', new THREE.Float32BufferAttribute(data.rgb, 3))
    geo.computeVertexNormals()
    const mesh = new THREE.Mesh(geo, surface(data.material, rifle))
    mesh.name = name
    root.add(mesh)
  }
  root.name = sources[id]
  return root
}

export async function localModel(id) {
  if (!sources[id]) return null
  const res = await fetch('/models/' + sources[id] + '.json')
  if (!res.ok || res.headers.get('Content-Type')?.includes('text/html')) return null
  return unpack(await res.json(), id)
}
