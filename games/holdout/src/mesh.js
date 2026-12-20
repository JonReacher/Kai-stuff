import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
export { T }
const boxGeo = new T.BoxGeometry(),
  sphereGeo = new T.SphereGeometry(0.5, 11, 8),
  foliageGeo = new T.SphereGeometry(0.5, 7, 5)
const mats = new Map(),
  cyls = new Map()
export function material(color) {
  if (color?.isMaterial) return color
  if (!mats.has(color))
    mats.set(color, new T.MeshStandardMaterial({ color, roughness: 0.67, metalness: 0.13 }))
  return mats.get(color)
}
export function group(parent, x = 0, y = 0, z = 0) {
  const o = new T.Group()
  parent.add(o)
  o.position.set(x, y, z)
  return o
}
export function mesh(p, geo, c, x, y, z) {
  const o = new T.Mesh(geo, material(c))
  o.position.set(x, y, z)
  p.add(o)
  return o
}
export function box(p, c, x, y, z, a, b, d, r = 0) {
  if (r) return mesh(p, new RoundedBoxGeometry(a, b, d, 1, r), c, x, y, z)
  const m = mesh(p, boxGeo, c, x, y, z)
  m.scale.set(a, b, d)
  return m
}
export function oval(p, c, x, y, z, a, b, d) {
  const o = mesh(p, p.userData.foliage ? foliageGeo : sphereGeo, c, x, y, z)
  o.scale.set(a, b, d)
  return o
}
export function cyl(p, c, x, y, z, r, h, axis = 'y', n = 12, ratio = 1) {
  const key = n + '_' + ratio
  if (!cyls.has(key)) cyls.set(key, new T.CylinderGeometry(ratio, 1, 1, n))
  const o = mesh(p, cyls.get(key), c, x, y, z)
  o.scale.set(r, h, r)
  if (axis === 'z') o.rotation.x = Math.PI / 2
  if (axis === 'x') o.rotation.z = Math.PI / 2
  return o
}
export function link(p, color, start, end, r, ratio = 1) {
  const a = new T.Vector3(...start),
    b = new T.Vector3(...end)
  const mid = a.clone().lerp(b, 0.5),
    o = cyl(p, color, ...mid, r, a.distanceTo(b), 'y', 10, ratio)
  o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.sub(a).normalize())
  return o
}
// Collapse static meshes into one vertex-colored buffer per surface map.
export function batch(p, shade = null) {
  p.updateWorldMatrix(true, true)
  const inv = p.matrixWorld.clone().invert(),
    buckets = new Map()
  const point = new T.Vector3(),
    normal = new T.Vector3(),
    color = new T.Color()
  p.traverse((o) => {
    if (!o.isMesh) return
    const m = o.material,
      k = m.map || (m.isMeshBasicMaterial ? 'unlit' : 'matte')
    if (!buckets.has(k)) buckets.set(k, { v: [], n: [], uv: [], c: [], i: [], mat: m })
    const b = buckets.get(k),
      base = b.v.length / 3,
      geo = o.geometry,
      a = geo.attributes
    const matrix = new T.Matrix4().multiplyMatrices(inv, o.matrixWorld),
      nm = new T.Matrix3().getNormalMatrix(matrix)
    for (let i = 0; i < a.position.count; i++) {
      point.fromBufferAttribute(a.position, i).applyMatrix4(matrix)
      normal.fromBufferAttribute(a.normal, i).applyNormalMatrix(nm)
      b.v.push(point.x, point.y, point.z)
      b.n.push(normal.x, normal.y, normal.z)
      color.copy(m.color)
      if (shade && !m.isMeshBasicMaterial) shade(point, normal, color)
      b.c.push(color.r, color.g, color.b)
      if (m.map) {
        const scale = m.map.userData.tile
        if (!scale) b.uv.push(a.uv.getX(i), a.uv.getY(i))
        else if (Math.abs(normal.y) > 0.6) b.uv.push(point.x / scale, point.z / scale)
        else b.uv.push((Math.abs(normal.x) > 0.6 ? point.z : point.x) / scale, point.y / scale)
      }
    }
    for (let i = 0; i < (geo.index?.count ?? a.position.count); i++)
      b.i.push(base + (geo.index ? geo.index.getX(i) : i))
  })
  p.clear()
  buckets.forEach((b) => {
    const geo = new T.BufferGeometry()
    for (const [name, v] of [
      ['position', b.v],
      ['normal', b.n],
      ['color', b.c],
      ['uv', b.uv],
    ])
      if (v.length) geo.setAttribute(name, new T.Float32BufferAttribute(v, name === 'uv' ? 2 : 3))
    geo.setIndex(b.i)
    const m = b.mat,
      props = { vertexColors: true, map: m.map, side: m.side, alphaTest: m.alphaTest }
    const mat = m.isMeshBasicMaterial
      ? new T.MeshBasicMaterial(props)
      : shade
        ? new T.MeshLambertMaterial(props)
        : new T.MeshStandardMaterial({ ...props, roughness: 0.59, metalness: 0.21 })
    mesh(p, geo, mat, 0, 0, 0)
  })
  return p
}
export function release(p) {
  p.removeFromParent()
  p.traverse((o) => {
    if (o.isMesh && o.geometry.attributes.color) {
      o.geometry.dispose()
      o.material.dispose()
    }
  })
}
export function painted(w, h, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d', { willReadFrequently: true }), w, h)
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  return tex
}
export function glowTexture() {
  return painted(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, 'white')
    g.addColorStop(0.36, '#ffffff96')
    g.addColorStop(1, '#ffffff00')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
}
export function lights(scene, key = 2) {
  scene.add(new T.HemisphereLight(0xfff5e9, 0x979baf, 1.54))
  const main = new T.DirectionalLight(0xffdab0, key)
  main.position.set(-6, 9, -7)
  scene.add(main)
  const rim = new T.DirectionalLight(0xaacffa, 1.2)
  rim.position.set(6, 4, 5)
  scene.add(rim)
}
