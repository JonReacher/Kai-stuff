import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Tutorial} from './release/incident/tutorial.mjs'

function lesson(id, pad = false, touch = false) {
  const training = new Tutorial(Tutorial.stages.indexOf(id))
  const s = {
    timer: 0, losses: 0, called: 0, evacuated: 0, lot: id === 'entry',
    sandbox: {id, population: id === 'rescue' ? 7 : 0, hits: 0},
    p: {y: 0, head: 1.6, lean: 0, mag: 17, reserve: 68, shot: 0}
  }
  const bindings = {name: (key, controller) => (controller ? 'pad-' : 'key-') + key}
  let reviews = 0
  function tick() {
    return training.guide(s, bindings, pad, touch, 5.6, () => reviews++)
  }
  function check(expected) {
    tick()
    assert.equal(training.status, expected)
    assert.equal(reviews, 0)
    for (const time of [1, 2, 3]) {
      s.timer = time
      tick()
    }
    assert.equal(reviews, 1)
  }
  return {s, training, tick, check}
}

test('tutorial entry and movement require the simulated actions and use current bindings', () => {
  const entry = lesson('entry')
  assert.match(entry.tick(), /key-forward.*key-use/)
  entry.s.lot = null
  entry.check('passed')
  const move = lesson('cover', true)
  assert.match(move.tick(), /pad-crouch/)
  move.s.p.low = true
  assert.match(move.tick(), /pad-leanLeft/)
  move.s.p.lean = -.4
  move.check('passed')
  const touch = lesson('cover', false, true)
  touch.s.p.low = true
  assert.match(touch.tick(), /LOW/)
  touch.s.p.low = false
  touch.check('passed')
})

test('two floors requires reaching the upper gallery and opening the map', () => {
  const {s, training, tick, check} = lesson('floors')
  assert.match(tick(), /escalator/)
  s.p.y = 5.6
  assert.match(tick(), /key-map/)
  training.mapSeen = true
  check('passed')
})

test('a miss or an unfinished reload cannot complete the glass lesson', () => {
  const {s, tick, check} = lesson('glass')
  assert.match(tick(), /key-aim.*key-fire/)
  s.p.mag--
  assert.match(tick(), /paper target/)
  s.p.mag--
  s.sandbox.hits = 1
  assert.match(tick(), /key-reload/)
  s.p.loading = .6
  assert.match(tick(), /finish/)
  s.p.loading = 0
  s.p.mag = 17
  check('passed')
})

test('evacuation counts arrivals, surrender requires a confirmed result and firing requires a retry', () => {
  const rescue = lesson('rescue')
  rescue.s.evacuated = 4
  assert.match(rescue.tick(), /key-use/)
  rescue.s.called = 3
  assert.match(rescue.tick(), /4 \/ 7 safe/)
  rescue.s.evacuated = 7
  rescue.check('passed')
  for (const id of ['rescue', 'surrender']) {
    const failed = lesson(id)
    failed.s.p.shot = 1
    failed.check('retry')
  }
  const fresh = lesson('surrender', false, true)
  assert.match(fresh.tick(), /CALL/)
  fresh.s.result = 'Suspect surrendered'
  fresh.check('passed')
})
