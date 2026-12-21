import * as THREE from 'three'

export function group(parent, x = 0, y = 0, z = 0, yaw = 0) {
  const object = new THREE.Group()
  object.position.set(x, y, z)
  object.rotation.y = yaw
  parent.add(object)
  return object
}

export function texture(width, height, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  draw(canvas.getContext('2d'), width, height)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.minFilter = map.magFilter = THREE.NearestFilter
  map.generateMipmaps = false
  return map
}

const cube = new THREE.BoxGeometry()
const faceColors = []
for (const value of [.68, .52, 1.18, .36, 1, .71]) {
  for (let j = 0; j < 4; j++) faceColors.push(value, value, value)
}
cube.setAttribute('color', new THREE.Float32BufferAttribute(faceColors, 3))
const colors = new Map()
export function box(parent, color, x, y, z, w, h, d, yaw = 0) {
  if (!colors.has(color)) colors.set(color, new THREE.MeshBasicMaterial({ color, vertexColors: true }))
  const obj = new THREE.Mesh(cube, colors.get(color))
  obj.position.set(x, y, z)
  obj.rotation.y = yaw
  obj.scale.set(w, h, d)
  parent.add(obj)
  return obj
}

// Collapse the hundreds of painted blocks in a stationary prop into one draw call.
export function batch(root) {
  root.updateWorldMatrix(true, true)
  const inverse = root.matrixWorld.clone().invert()
  const cubes = []
  root.traverse(obj => { if (obj.geometry === cube) cubes.push(obj) })
  const mesh = new THREE.InstancedMesh(cube, new THREE.MeshBasicMaterial({ vertexColors: true }), cubes.length)
  cubes.forEach((obj, i) => {
    mesh.setMatrixAt(i, obj.matrixWorld.clone().premultiply(inverse))
    mesh.setColorAt(i, obj.material.color)
    obj.removeFromParent()
  })
  root.add(mesh)
  return mesh
}

export function panel(parent, map, x, y, z, width, height, yaw = 0) {
  const material = new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: .08, side: THREE.DoubleSide, forceSinglePass: true })
  const obj = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material)
  obj.position.set(x, y, z)
  obj.rotation.y = yaw
  parent.add(obj)
  return obj
}

export function label(text, ink, paper = null, font = '900 68px "Barlow Condensed"') {
  return texture(text.length * 40 + 15, 80, (ctx, w, h) => {
    if (paper) {
      ctx.fillStyle = paper
      ctx.fillRect(0, 0, w, h)
    }
    ctx.font = font.replace('24px','72px')
    ctx.fillStyle = ink
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(text, w / 2, h / 2 - 2, w - 8)
  })
}

let halo
export function glow(parent, color, x, y, z, w, h, intensity = .55) {
  halo ??= texture(64, 64, ctx => {
    const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
    for (const [r, a] of [[0, 1], [.1, .77], [.27, .37], [.53, .12], [1, 0]]) {
      grad.addColorStop(r, 'rgba(255,255,255,' + a + ')')
    }
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 64, 64)
  })
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: halo, color, blending: THREE.AdditiveBlending, transparent: true,
    depthWrite: false, fog: false, opacity: intensity,
  }))
  sprite.position.set(x, y, z)
  sprite.scale.set(w, h, 1)
  parent.add(sprite)
  return sprite
}

export function cable(parent, points, color, radius = .025) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)))
  const geo = new THREE.TubeGeometry(curve, 16, radius, 4)
  parent.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color })))
}

export function randomStream(seed) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
}
