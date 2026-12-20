import { Vector3, Box3, Ray } from 'three'
export const edge = 21
const step = 0.5,
  N = 85
export const blocks = []
export function solid(x, y, z, w, h, d, cost = Infinity) {
  const b = new Box3(
    new Vector3(x - w / 2, y - h / 2, z - d / 2),
    new Vector3(x + w / 2, y + h / 2, z + d / 2),
  )
  b.cost = cost
  blocks.push(b)
  return b
}
const hitPoint = new Vector3(),
  ray = new Ray()
export function raycast(start, dir, limit, see = false) {
  ray.set(start, dir)
  let what = null
  for (const b of blocks) {
    if (see && b.glass) continue
    if (!ray.intersectBox(b, hitPoint)) continue
    const dist = hitPoint.distanceTo(start)
    if (dist < limit) {
      limit = dist
      what = b
    }
  }
  return { distance: limit, what }
}
const walkable = []
export function free(x, z, r = 0.34) {
  if (Math.abs(x) > edge - r || Math.abs(z) > edge - r) return false
  for (const { min, max } of walkable)
    if (x > min.x - r && x < max.x + r && z > min.z - r && z < max.z + r) return false
  return true
}
export function move(a, dx, dz) {
  if (free(a.x + dx, a.z, 0.285)) a.x += dx
  if (free(a.x, a.z + dz, 0.285)) a.z += dz
}
const index = (x, z) => Math.round((x + edge) / step) + Math.round((z + edge) / step) * N
const coords = (i) => ({ x: (i % N) * step - edge, z: Math.floor(i / N) * step - edge })
const links = [],
  queue = new Int32Array(N * N),
  prev = new Int32Array(N * N)
export function prepare() {
  walkable.length = 0
  walkable.push(...blocks.filter((b) => b.min.y < 1.75 && b.max.y > 0.16))
  const open = Array.from({ length: N * N }, (_, i) => {
    const { x, z } = coords(i)
    return free(x, z)
  })
  for (let i = 0; i < open.length; i++) {
    links[i] = []
    if (!open[i]) continue
    for (const a of [0, -1, 1])
      for (const b of [0, -N, N]) {
        if ((a || b) && open[i + a + b] && open[i + a] && open[i + b]) links[i].push(i + a + b)
      }
  }
}
export function nearest(x, z, avoid = [], space = 0.85) {
  for (let r = 0; r < 12; r += 0.45)
    for (let a = 0; a < Math.PI * 2; a += 0.41 / (r + 0.05)) {
      const p = coords(
        index(
          Math.min(20.5, Math.max(-20.5, x + Math.sin(a) * r)),
          Math.min(20.5, Math.max(-20.5, z + Math.cos(a) * r)),
        ),
      )
      if (free(p.x, p.z) && avoid.every((b) => Math.hypot(b.x - p.x, b.z - p.z) > space)) return p
    }
  return null
}
// BFS on a shared collision grid, with no diagonals through closed corners.
export function path(a, b) {
  const source = nearest(a.x, a.z),
    dest = nearest(b.x, b.z)
  if (!source || !dest) return []
  const start = index(source.x, source.z),
    end = index(dest.x, dest.z)
  prev.fill(-1)
  prev[start] = start
  let head = 0,
    tail = 1
  queue[0] = start
  while (head < tail && prev[end] < 0) {
    const item = queue[head++]
    for (const next of links[item]) {
      if (prev[next] !== -1) continue
      prev[next] = item
      queue[tail++] = next
    }
  }
  if (prev[end] === -1) return []
  const result = []
  for (let i = end; i !== start; i = prev[i]) result.push(coords(i))
  if (Math.hypot(a.x - source.x, a.z - source.z) > 0.24) result.push(source)
  return result
}
