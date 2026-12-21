import * as THREE from 'three'

// Sample the shop floor with the same standing capsule used for movement.
// Flood costs let actors compare reachable positions on either side of shelves.
export function makeRoutes(level) {
  const { world, people } = level
  if (level.upper) {
    const layers=[false,true].map(upper=>makeRoutes({world,people:people.filter(p=>(p.y>2)===upper)}))
    return (p,score,limit)=>layers[p.y>2 ? 1 : 0](p,score,limit)
  }
  // Bake reachability with all doorways clear. Movement still uses live leaves.
  const doors = world.doors
  world.doors = null
  const nodes = [], cells = new Map()
  const bounds = new THREE.Box3().setFromPoints(people)
  const v = new THREE.Vector3()
  const step = .43, floor = people[0].y
  bounds.expandByScalar(3.3)
  for (let i=0; i<90; i++) for (let j=0; j<90; j++) {
    const x = bounds.min.x+i*step, z = bounds.min.z+j*step
    if (x>bounds.max.x || z>bounds.max.z) continue
    v.set(x,floor,z)
    if (!world.ground(v,1.78) || Math.abs(v.y-floor)>.2) continue
    const node = { p: v.clone(), links: [], cost: Infinity, from: null }
    for (const [a,b] of [[0,-1],[-1,0],[-1,-1],[-1,1]]) {
      const other = cells.get((i+a)*100+j+b)
      if (!other || (a && b && (!cells.has((i+a)*100+j) || !cells.has(i*100+j+b)))) continue
      v.lerpVectors(node.p,other.p,.5)
      if (!world.clear(v,1.78)) continue
      other.links.push(node)
      node.links.push(other)
    }
    cells.set(i*100+j,node)
    nodes.push(node)
  }
  world.doors = doors
  const queue = []
  return (position, score, limit = 8) => {
    let first, closest = 1.1
    for (const node of nodes) {
      node.cost = Infinity
      const d = node.p.distanceToSquared(position)
      if (d < closest) { closest = d; first = node }
    }
    if (!first) return []
    first.from = null
    first.cost = 0
    queue.length = 0
    queue.push(first)
    let best, value = -Infinity
    for (const current of queue) {
      const s = score(current.p,current.cost,value)
      if (s > value) { best = current; value = s }
      if (current.cost >= limit) continue
      for (const next of current.links) {
        if (next.cost !== Infinity) continue
        next.cost = current.cost + step
        next.from = current
        queue.push(next)
      }
    }
    const path = []
    for (let node = best; node && node!==first; node=node.from) path.push(node.p)
    return path.reverse()
  }
}
