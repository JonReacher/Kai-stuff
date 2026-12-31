import test from 'node:test'
import assert from 'node:assert/strict'
import {surrender} from './release/incident/surrender.mjs'

function scene(id, difficulty = 'Tactical') {
  const lines = []
  return {
    enemy: {state:'stand'}, p:{ads:1}, settings:{difficulty}, command:0,
    sandbox:id ? {id} : null, timer:0, lines, sound:{say:key=>lines.push(key)},
    radio(){}, resolve(safe){assert.equal(safe,true); this.enemy.state='safe'},
    hold(frames, pressed=true, focused=true) {
      while (frames--) {
        this.timer += 1/60
        surrender.call(this, focused ? this.enemy : null, pressed, 'F', 1/60)
      }
    }
  }
}

test('Surrender lesson always lowers the weapon and finishes peacefully', t => {
  t.mock.method(Math, 'random', () => 0)
  const s = scene('surrender')
  s.hold(30)
  assert.ok(s.enemy.lower > 0 && s.enemy.lower < 1)
  s.hold(30)
  assert.equal(s.enemy.lower,1)
  assert.equal(s.enemy.feintedAt,undefined)
  s.hold(12)
  assert.equal(s.enemy.state,'safe')
  assert.deepEqual(s.lines,['drop','okay'])
})

test('Breaking focus cancels a command without rerolling the response', t => {
  const random = t.mock.method(Math,'random',() => .01)
  const s = scene()
  s.hold(25)
  s.hold(1,true,false)
  assert.equal(s.command,0)
  assert.equal(s.enemy.lower,0)
  s.hold(61)
  assert.equal(random.mock.callCount(),1)
  assert.equal(s.enemy.reversing,true)
})

test('Holding through a feint cannot suppress the response, and a new order can succeed', t => {
  t.mock.method(Math,'random',() => 0)
  const s = scene('free')
  s.hold(61)
  assert.match(s.prompt,/coming up/)
  assert.equal(s.enemy.lower,1)
  assert.equal(s.command,0)
  s.hold(20)
  assert.ok(s.enemy.lower < .5)
  s.hold(90)
  assert.match(s.prompt,/Release/)
  assert.equal(s.enemy.lower,0)
  assert.equal(s.command,0)
  assert.equal(s.enemy.state,'stand')
  s.hold(1,false)
  s.hold(72)
  assert.equal(s.enemy.state,'safe')
})

test('Assisted gives a longer warning and a lower chance of a feint', t => {
  const random = t.mock.method(Math,'random',() => .15)
  const typical = scene(), easier = scene(null,'Assisted')
  typical.hold(72)
  easier.hold(72)
  assert.equal(typical.enemy.reversing,true)
  assert.equal(easier.enemy.state,'safe')
  random.mock.mockImplementation(() => .05)
  const slow = scene(null,'Assisted')
  slow.hold(72)
  assert.ok(slow.enemy.raiseUntil > typical.enemy.raiseUntil)
})
