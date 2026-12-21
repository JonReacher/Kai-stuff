import * as THREE from 'three'
import { MeshBVH } from 'three-mesh-bvh'

const stepUp = .21
const stepDown = .5
const radius = .27
const down = new THREE.Vector3(0, -1, 0)
const body = new THREE.Line3()
const bounds = new THREE.Box3()
const ray = new THREE.Ray()
const contact = new THREE.Vector3()
const trial = new THREE.Vector3()

// Bake positions only. A GLTF scene can mix indexed, non-indexed and
// instanced geometry. No changes are made to the render meshes.
function bakeTriangles(root, ignorePattern) {
  root.updateWorldMatrix(true, true)
  const parts = []
  let vertices = 0, indices = 0
  root.traverseVisible(mesh => {
    if (!mesh.isMesh || ignorePattern?.test(mesh.name)) return
    const { position } = mesh.geometry.attributes
    if (!position?.count) return
    const index = mesh.geometry.index
    const count = mesh.isInstancedMesh ? mesh.count : 1
    for (let i = 0; i < count; i++) {
      const matrix = mesh.matrixWorld.clone()
      if (mesh.isInstancedMesh) {
        const local = new THREE.Matrix4()
        mesh.getMatrixAt(i, local)
        matrix.multiply(local)
      }
      parts.push({ position, index, matrix })
      vertices += position.count
      indices += index?.count ?? position.count
    }
  })
  if (!indices) throw new Error('No collision geometry')
  const points = new THREE.BufferAttribute(new Float32Array(vertices * 3), 3)
  const triangles = new THREE.BufferAttribute(new Uint32Array(indices), 1)
  const v = new THREE.Vector3()
  let offset = 0, cursor = 0
  for (const { position, index, matrix } of parts) {
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).applyMatrix4(matrix)
      points.setXYZ(offset + i, v.x, v.y, v.z)
    }
    for (let i = 0; i < (index?.count ?? position.count); i++) {
      triangles.setX(cursor++, offset + (index ? index.getX(i) : i))
    }
    offset += position.count
  }
  return new THREE.BufferGeometry().setAttribute('position', points).setIndex(triangles)
}

// A world-space triangle hierarchy keeps openings intact even on a joined map.
// All queries are double-sided, including thin, single-plane shop walls.
export class CollisionWorld {
  constructor(root, ignorePattern) {
    this.tree = new MeshBVH(bakeTriangles(root, ignorePattern))
    this.bounds = this.tree.getBoundingBox(new THREE.Box3())
    this.blockers = []
  }

  cast(origin, direction, distance) {
    ray.set(origin, direction)
    let hit = this.tree.raycastFirst(ray, THREE.DoubleSide, .001, distance)
    for (const box of this.blockers) {
      if (!ray.intersectBox(box, contact)) continue
      const d = contact.distanceTo(origin)
      if (d >= .001 && d < (hit?.distance ?? distance)) {
        hit = { distance: d, point: contact.clone(), blocker: box }
      }
    }
    return this.doors?.intersect(ray,hit?.distance ?? distance) ?? hit
  }

  clear(feet, height) {
    body.start.copy(feet)
    body.end.copy(feet)
    body.start.y += stepUp + radius
    body.end.y += height - radius
    bounds.makeEmpty().expandByPoint(body.start).expandByPoint(body.end).expandByScalar(radius)
    if (this.doors?.blocked(feet)) return false
    if (this.blockers.some(box => bounds.intersectsBox(box))) return false
    return !this.tree.shapecast({
      intersectsBounds: box => box.intersectsBox(bounds),
      intersectsTriangle: triangle => triangle.closestPointToSegment(body) < radius - .0001,
    })
  }

  // Reject unsupported moves, including the edge of the level. Snap small
  // steps to the supporting triangle before checking headroom.
  ground(candidate, height) {
    candidate.y += stepUp
    const hit = this.cast(candidate, down, stepUp + stepDown)
    if (!hit?.face || Math.abs(hit.face.normal.y) < .62) return false
    candidate.y = hit.point.y
    return this.clear(candidate, height)
  }

  move(feet, dx, dz, height, actors = []) {
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / (radius * .4)))
    const attempt = (x, z) => {
      trial.copy(feet)
      trial.x += x
      trial.z += z
      if (!this.ground(trial, height)) return false
      for (const npc of actors) {
        if (npc.state === 'down') continue
        const other = npc.actor.position
        const next = trial.distanceToSquared(other)
        if (next < .45 ** 2 && next < feet.distanceToSquared(other)) return false
      }
      feet.copy(trial)
      return true
    }
    for (let i = 0; i < steps; i++) {
      if (!attempt(dx / steps, dz / steps)) {
        if (dx) attempt(dx / steps, 0)
        if (dz) attempt(0, dz / steps)
      }
    }
  }
}
