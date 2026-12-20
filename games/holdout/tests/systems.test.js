import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { advance, consume, defaults, guns, reload, tune, weapon } from '../src/arsenal.js'
import { body, trace, treat, vitals, wound, structures } from '../src/trauma.js'
import { solid, free, path, prepare, raycast } from '../src/navigation.js'
import { buildGun } from '../src/models.js'
import { release } from '../src/mesh.js'

test('Every catalog entry has valid geometry, selector, timing and capacity', () => {
  assert.equal(guns.length, 68)
  assert.equal(new Set(guns.map((g) => g.name)).size, guns.length)
  for (const [id, item] of guns.entries()) {
    const parts = defaults(item),
      g = tune(item, parts),
      w = weapon(id, parts)
    assert.ok(g.speed > 0 && g.pen > 0 && g.power > 0 && g.rpm > 0)
    assert.ok(g.modes.includes(w.mode))
    const { root } = buildGun(g, true)
    assert.ok(root.children.length >= 5)
    root.traverse((o) => {
      if (o.isMesh) {
        o.geometry.computeBoundingSphere()
        assert.ok(Number.isFinite(o.geometry.boundingSphere.radius))
      }
    })
    release(root)
    assert.ok(consume(w, g))
    assert.equal(w.mag, g.cap - 1)
    assert.ok(!consume(w, g))
    advance(w, 60 / g.rpm + 0.001, false)
    assert.ok(consume(w, g))
    const reserve = w.reserve
    assert.ok(reload(w))
    advance(w, w.duration + 0.01, false)
    if (g.shells) advance(w, w.duration + 0.01, false)
    assert.equal(w.mag, g.cap + Number(g.closed))
    assert.equal(w.reserve, reserve - 2 - Number(g.closed))
  }
})
test('Rate of fire, burst completion, partial reload and interruptible tube feed', () => {
  const id = guns.findIndex((g) => g.mode === 'Burst'),
    g = guns[id],
    w = weapon(id, defaults(g))
  for (let shots = 0; shots < 3; shots++) {
    assert.ok(consume(w, g))
    assert.equal(w.burst, 2 - shots)
    advance(w, 60 / g.rpm + 0.001, false)
  }
  assert.ok(w.cooldown > 0)
  w.reserve = 1
  reload(w)
  advance(w, 5, false)
  assert.equal(w.mag, g.cap - 2)
  assert.equal(w.reserve, 0)
  const j = guns.findIndex((g) => g.shells),
    p = weapon(j, defaults(guns[j]))
  p.mag = 0
  reload(p)
  assert.ok(!consume(p, guns[j]))
  advance(p, p.duration + 0.01, false)
  assert.equal(p.mag, 1)
  assert.ok(consume(p, guns[j]))
  assert.equal(p.reload, 0)
  assert.equal(tune(guns[j], p.parts, true).pellets, 1)
  assert.equal(tune(guns[j], p.parts).pellets, 9)
})
test('Directional hit layers, armor absorption, fracture and bleeding', () => {
  assert.equal(structures.length, 101)
  const actor = { angle: 0, x: 0, z: 0 },
    ray = new Vector3(0, 0, -1)
  const hit = (x, y) => trace(actor, new Vector3(x, y, 4), ray, 8)
  assert.equal(hit(1, 1), null)
  assert.equal(hit(0.095, 1.33).region.name, 'Chest')
  const a = body(),
    b = body(100)
  const entry = wound(a, hit(0.095, 1.33), 37, 1.28)
  assert.ok(entry.affected.includes('L lung'))
  const e = wound(b, hit(0.095, 1.33), 37, 1.28)
  assert.ok(e.absorbed > 0 && b.hp > a.hp && b.armor < 100)
  const leg = wound(a, hit(-0.1, 0.65), 38, 1.32)
  assert.ok(leg.affected.includes('R femur'))
  assert.ok(a.leg > 0.5)
  vitals(a, 1)
  assert.ok(a.blood < 100)
  const old = a.hp
  treat(a)
  assert.ok(a.hp > old && a.bleed === 0)
  actor.angle = Math.PI
  const reverse = wound(body(), hit(0.095, 1.33), 37, 1.28)
  assert.ok(reverse.affected.includes('R lung'))
})
test('Navigation routes through gaps and visibility differs from solid collision', () => {
  solid(0, 1, 0, 4, 2, 0.25).glass = true
  prepare()
  assert.ok(!free(0, 0))
  const route = path({ x: 0, z: -4 }, { x: 0, z: 4 })
  assert.ok(route.some((p) => Math.abs(p.x) > 2))
  assert.ok(route.every((p) => free(p.x, p.z)))
  const from = new Vector3(0, 1, -3),
    dir = new Vector3(0, 0, 1)
  assert.ok(raycast(from, dir, 6).what)
  assert.ok(!raycast(from, dir, 6, true).what)
})
