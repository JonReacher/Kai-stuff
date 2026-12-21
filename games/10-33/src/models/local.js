import * as THREE from 'three'
import { distantStock, stockLight } from './shelves.js'
import { bindSheet } from './textures.js'
import { wrappers, projectedUV, worn, litStore } from './store-materials.js'

// Optional local exports retain material IDs, original UVs and triangle indices.
// The FBX files share a lot of geometry. Only the extra furniture is placed.
const sources = { map: 'six-twelve', rifle: 'patrol-rifle' }
const palette = {
  Asphalt: 0x887995, AsphaltDamaged: 0x3b3b52, Ground: 0x26253e, Road: 0x27283e,
  Brick: 0x544557, BrickSmallPainted: 0x888375, Concrete: 0xbcb4a3, Concrete_01: 0x5d5772,
  Sign: 0x139f9e, Plaster: 0xc6c4ac, Office_Ceiling: 0xbfae9c, Tiles: 0xc3c7b7,
  Tiles_01: 0x9b9dad, MetalPlates: 0x947885, Roof_tiles: 0x454659, Metal: 0x57506a,
  Metal_01: 0x92998a, Metal_02: 0x303148, Metal_03: 0x424259, Fuel_pump: 0x249ba2,
  Light: 0xfff4c4, spotlight: 0xffd484, Glass: 0x88c5dd, Shelving: 0xa9a898, Marble: 0x252134,
  ICE: 0xb9d2ed, Fridge: 0x92c6c5, Deposit: 0xa97147, Coffee_machine: 0x241d2c, Trash: 0x324055,
  Carpet: 0x635254, Carpet_01: 0x754142, Door: 0x826d65, Door_01: 0x70595c,
  '6twelve.001': 0x183744, '6twelve_Sign': 0x279d9c,
}
const cache = new Map()
function surface(name, rifle) {
  const key = /Foods|Sweets/.test(name) ? 'labels' : /Tiles|Ceiling|Concrete|Brick/.test(name) ? name : 'grain'
  if (!cache.has(key)) {
    const tex = key === 'labels' ? wrappers() : worn(key)
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping
    cache.set(key,tex)
  }
  const map = cache.get(key)
  if (name === 'Glass') return new THREE.MeshBasicMaterial({
    color: 0x719d9b, transparent: true, opacity: .13, side: THREE.DoubleSide, depthWrite: false,
  })
  const options = { vertexColors: true, side: THREE.DoubleSide, map }
  if (rifle) return new THREE.MeshPhongMaterial({ ...options, flatShading: true, shininess: 23, specular: 0x404345 })
  if (name === 'Light' || name === 'spotlight') return new THREE.MeshBasicMaterial({color:0xfff7d6})
  if (/^Foods/.test(name)) return new THREE.MeshBasicMaterial(options)
  return litStore(new THREE.MeshBasicMaterial(options),name)
}

function tint(object, material, center, normal, index) {
  const { x, y, z } = center
  if (material.startsWith('ak47')) {
    const wood = material === 'ak47_stocks' || object.includes('Grip') ||
      (material === 'ak47_body' && z < -.117 && z > -.297 && y < .032)
    return new THREE.Color(wood ? 0x8e4727 : Math.abs(normal.y) > .7 ? 0x646678 : 0x303338)
  }
  const snack = /Foods|Sweets|lighters/.test(material)
  let ink = snack ? 0xffffff : palette[material] ?? 0x716d64
  if (snack && normal.y > .8) ink = 0xc6bda8
  if (material === 'Fuel_pump' && y > 1 && y < 2.5) ink = 0x263047
  if (material === 'Light' || material === 'spotlight') return new THREE.Color(ink)
  const light = 1.05
  const color = new THREE.Color(ink)
  color.multiplyScalar(light * (1 + .32 * normal.y - .16 * normal.x))
  return color
}

// Bake color per triangle and batch by material. The 900+ groceries don't
// each need their own draw call. Moving parts remain separate.
export function unpack(rows, id) {
  const root = new THREE.Group()
  const batches = new Map()
  const rifle = id === 'rifle'
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3()
  const normal = new THREE.Vector3(), middle = new THREE.Vector3(), light = new THREE.Color()
  const shelves=[]
  for (const [index, [name, material, points, indices]] of rows.entries()) {
    const stock = !rifle && /^Foods/.test(material)
    const door = !rifle && /^(?:Toilet_cubicles_)?Door(?:_\d+)?$/.test(name)
    const key = rifle ? name : door ? name+'::'+material
      : stock ? material+'_'+Math.round((points[2]+15)/3) : material
    if (!batches.has(key)) batches.set(key, { xyz: [], uv: [], original: [], rgb: [], material, door:door && name,
      stock: stock ? distantStock() : null })
    const batch = batches.get(key)
    batch.stock?.add(points,index)
    const project = projectedUV(points,index,/Foods|Sweets/.test(material))
    for (let i = 0; i < indices.length; i += 3) {
      a.fromArray(points, indices[i]*5)
      b.fromArray(points, indices[i+1]*5)
      c.fromArray(points, indices[i+2]*5)
      THREE.Triangle.getNormal(a, b, c, normal)
      middle.copy(a).add(b).add(c).multiplyScalar(1 / 3)
      const color = tint(name, material, middle, normal, index)
      if (stock) color.multiply(stockLight(middle,light))
      for (let j = 0; j < 3; j++) {
        const p = indices[i+j]*5
        batch.xyz.push(points[p], points[p+1], points[p+2])
        batch.original.push(points[p+3], points[p+4])
        if (rifle) batch.uv.push(points[p+3], points[p+4])
        else batch.uv.push(...project(p,normal))
        batch.rgb.push(color.r, color.g, color.b)
      }
    }
  }
  for (const [name, data] of batches) {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(data.xyz, 3))
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(data.uv, 2))
    geo.setAttribute('color', new THREE.Float32BufferAttribute(data.rgb, 3))
    if (rifle) geo.computeVertexNormals()
    const mesh = new THREE.Mesh(geo, surface(data.material, rifle))
    mesh.name = name
    if (data.door) mesh.userData.door=data.door
    if (!rifle) {
      // Draw foreground occluders before distant walls, ceilings and ground.
      if (/^(Tiles|Plaster|Office_Ceiling|Brick)/.test(data.material)) mesh.renderOrder=2
      if (/^(Ground|Road|AsphaltDamaged)$/.test(data.material)) mesh.renderOrder=4
      if (/Foods|Sweets|Shelving|Sanitary|Bathrooms|Management/.test(data.material)) {
        mesh.layers.disable(0)
        mesh.layers.enable(1)
      }
      if (/Foods|Sweets/.test(data.material)) mesh.material.side = THREE.FrontSide
    }
    if (data.material !== 'Glass') bindSheet(data.material, mesh, data.original)
    if (data.stock) shelves.push(data.stock.finish(mesh))
    root.add(mesh)
  }
  if (shelves.length) root.updateStock = (camera,full) => { for(const update of shelves) update(camera,full) }
  root.name = sources[id]
  return root
}

export async function localModel(id) {
  if (!sources[id]) return null
  const res = await fetch('/models/' + sources[id] + '.json')
  if (!res.ok || res.headers.get('Content-Type')?.includes('text/html')) return null
  return unpack(await res.json(), id)
}
