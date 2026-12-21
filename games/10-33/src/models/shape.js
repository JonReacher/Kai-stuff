import * as THREE from 'three'

// The workshop uses millimeters. A model gets a single scale transform at
// its root. Each moving or swappable part is one flat-shaded triangle mesh.
export function model(name) {
  const root = new THREE.Group()
  root.name = name
  root.scale.setScalar(.001)
  return root
}

export function joint(parent, name, x = 0, y = 0, z = 0) {
  const node = new THREE.Group()
  node.name = name
  node.position.set(x, y, z)
  parent.add(node)
  return node
}

function grain() {
  const pixels = new Uint8Array(64 * 64 * 4)
  let seed = 3187
  for (let i = 0; i < pixels.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    const value = 202 + (seed >>> 24) % 54
    pixels.set([value, value, value, 255], i)
  }
  const map = new THREE.DataTexture(pixels, 64, 64)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.needsUpdate = true
  return map
}

const map = grain()
const materials = {}
for (const [type, specular, shininess] of [
  ['canvas', 0x101016, 8], ['steel', 0x47495c, 20], ['rubber', 0x1d1d29, 15],
]) {
  materials[type] = new THREE.MeshPhongMaterial({
    vertexColors: true, flatShading: true, side: THREE.DoubleSide, specular, shininess, map,
  })
}
materials.lit = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })
const vector = p => new THREE.Vector3(...p)
const ring = (count, fn) => Array.from({length: count}, (_, i) => fn(i * Math.PI * 2 / count, i))

export class Part {
  positions = []
  colors = []
  uvs = []

  face(color, points, shade = 1) {
    const tint = new THREE.Color(color).multiplyScalar(shade)
    const normal = new THREE.Triangle(...points.slice(0, 3).map(vector)).getNormal(new THREE.Vector3())
    const x = Math.abs(normal.x), y = Math.abs(normal.y), z = Math.abs(normal.z)
    for (let i = 2; i < points.length; i++) {
      for (const p of [points[0], points[i - 1], points[i]]) {
        this.positions.push(...p)
        this.colors.push(tint.r, tint.g, tint.b)
        this.uvs.push((x > y && x > z ? p[2] : p[0]) / 176, (y >= x && y > z ? p[2] : p[1]) / 176)
      }
    }
  }

  // Join matching cross sections, including both end faces.
  skin(color, rings) {
    this.face(color, rings[0].slice().reverse())
    for (let k = 1; k < rings.length; k++) {
      const a = rings[k - 1], b = rings[k]
      for (let i = 0; i < a.length; i++) {
        const j = (i + 1) % a.length
        this.face(color, [a[i], a[j], b[j], b[i]])
      }
    }
    this.face(color, rings.at(-1))
  }

  // Each section is [axis position, width, height/depth, offset X, offset Y/Z].
  // A bevel produces an eight-sided rectangle. Otherwise use an ellipse.
  profile(color, axis, sections, bevel = 0, sides = 10) {
    const rings = sections.map(([pos, width, depth, x = 0, offset = 0]) => {
      const w = width / 2, d = depth / 2
      const b = Math.min(w * .9, d * .9, bevel)
      const points = b ? [
        [w-b, d], [-w+b, d], [-w, d-b], [-w, -d+b],
        [-w+b, -d], [w-b, -d], [w, -d+b], [w, d-b],
      ] : ring(sides, a => [w * Math.cos(a), d * Math.sin(a)])
      if (axis === 'y') return points.map(([u, v]) => [x + u, pos, offset - v])
      return points.map(([u, v]) => [x + u, offset + v, pos])
    })
    this.skin(color, rings)
  }

  box(color, x, y, z, width, height, depth) {
    const w = width/2, h = height/2
    this.skin(color, [z - depth/2, z + depth/2].map(v =>
      [[x-w, y-h, v], [x+w, y-h, v], [x+w, y+h, v], [x-w, y+h, v]]))
  }

  rod(color, from, to, radius, endRadius = radius, sides = 8) {
    const axis = vector(to).sub(vector(from)).normalize()
    const u = new THREE.Vector3(0, 1, 0)
    if (Math.abs(axis.y) > .95) u.set(1, 0, 0)
    u.cross(axis).normalize()
    const v = axis.clone().cross(u)
    const circle = (p, r) => ring(sides, a => vector(p).addScaledVector(u, r * Math.cos(a))
      .addScaledVector(v, r * Math.sin(a)).toArray())
    this.skin(color, [circle(from, radius), circle(to, endRadius)])
  }

  build(parent, name, finish = 'canvas') {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3))
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3))
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2))
    geo.computeVertexNormals()
    const mesh = new THREE.Mesh(geo, materials[finish])
    mesh.name = name
    parent.add(mesh)
    return mesh
  }
}
