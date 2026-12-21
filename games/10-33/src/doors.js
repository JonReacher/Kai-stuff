import * as THREE from 'three'

const ray = new THREE.Ray(), local = new THREE.Vector3(), hit = new THREE.Vector3()
const size = new THREE.Vector3()
const turn = Math.PI / 2

// The leaf, its hit volume and its movement blocker share the very same hinge.
// Only moving leaves need their matrices refreshed.
export class Hinges {
  leaves = []
  add(parent, leaf, name) {
    const bounds = new THREE.Box3().setFromObject(leaf)
    const pivot = new THREE.Group()
    const center = bounds.getCenter(new THREE.Vector3())
    const axis = bounds.getSize(size).x >= size.z ? 'x' : 'z'
    pivot.position.copy(center)
    pivot.position[axis] = bounds.min[axis]
    pivot.add(leaf)
    parent.add(pivot)
    leaf.position.sub(pivot.position)
    pivot.name = name
    const door = {
      hinge: new THREE.Vector3(), name, pivot, axis, center, radius: size[axis] + .45,
      bounds: bounds.translate(leaf.position), inverse: new THREE.Matrix4(),
      opening: 0, goal: 0, slow: false,
    }
    this.leaves.push(door)
    this.rotate(door,0)
    return door
  }
  rotate(d,angle) {
    d.opening = angle
    d.pivot.rotation.y = angle
    d.pivot.updateWorldMatrix(true,false)
    d.hinge.setFromMatrixPosition(d.pivot.matrixWorld)
    d.inverse.copy(d.pivot.matrixWorld).invert()
  }
  reset() {
    for (const d of this.leaves) {
      d.goal = 0
      d.slow = false
      this.rotate(d,0)
    }
  }
  toggle(d,p) {
    if (d.goal) d.goal = 0
    else {
      d.pivot.parent.worldToLocal(local.copy(p))
      const sign = d.axis === 'x' ? local.z - d.center.z : d.center.x - local.x
      d.goal = Math.sign(d.opening || sign || 1)*turn
    }
    d.slow = false
  }
  overlaps(d,p,r=.27) {
    const hinge = d.hinge
    if (Math.abs(p.x-hinge.x)>d.radius || Math.abs(p.z-hinge.z)>d.radius ||
        p.y+1.8 < d.center.y+d.bounds.min.y || p.y > d.center.y+d.bounds.max.y) return false
    local.copy(p).applyMatrix4(d.inverse)
    local.y=0
    return d.bounds.distanceToPoint(local) < r
  }
  blocked(p) {
    for (const d of this.leaves) if (this.overlaps(d,p)) return d
  }
  intersect(probe,nearest) {
    let result
    for (const d of this.leaves) {
      if (probe.distanceSqToPoint(d.hinge) > d.radius*d.radius+2) continue
      ray.copy(probe).applyMatrix4(d.inverse)
      if (!ray.intersectBox(d.bounds,hit)) continue
      const distance = ray.origin.distanceTo(hit)
      if (distance<.001 || distance>=nearest) continue
      nearest=distance
      result={distance,point:probe.at(distance,new THREE.Vector3()),door:d}
    }
    return result
  }
  update(dt,feet,actors) {
    for (const d of this.leaves) {
      if (d.goal===d.opening) continue
      const last=d.opening, amount=dt*(d.slow ? .85 : 3.9)
      const next=last+THREE.MathUtils.clamp(d.goal-last,-amount,amount)
      this.rotate(d,next)
      if (this.overlaps(d,feet) || actors.some(n=>n.state!=='down' && this.overlaps(d,n.actor.position))) {
        this.rotate(d,last)
      }
    }
  }
}
