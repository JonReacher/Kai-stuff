import { makeRoutes } from '../src/navigation.js'
import assert from 'node:assert/strict'
import test from 'node:test'
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js'
import { modelURLs } from '../src/config.js'
import { applyPSXStyle, fitModel, loadModel } from '../src/assets.js'
import { CollisionWorld } from '../src/collision.js'
import { planMap } from '../src/level.js'
import { createNPCs } from '../src/npcs.js'
import { createPickups } from '../src/pickups.js'
import { configureAttachments, createWeapons } from '../src/weapons.js'

const point = (...args) => new THREE.Vector3(...args)
function block(parent, name, size, at) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size))
  mesh.position.set(...at)
  mesh.name = name
  parent.add(mesh)
  return mesh
}

test('PSX filter reaches every map on shared and multi-material meshes', () => {
  const textures = Array.from({ length: 3 }, () => new THREE.Texture())
  const scene = new THREE.Group()
  const mesh = block(scene, 'Mesh', [1, 1, 1], [0, 0, 0])
  mesh.material = [
    new THREE.MeshStandardMaterial({ map: textures[0], normalMap: textures[1] }),
    new THREE.MeshStandardMaterial({ map: textures[0], roughnessMap: textures[2] }),
  ]
  applyPSXStyle(scene)
  for (const texture of textures) {
    assert.equal(texture.magFilter, THREE.NearestFilter)
    assert.equal(texture.minFilter, THREE.NearestFilter)
    assert.equal(texture.generateMipmaps, false)
    assert.equal(texture.version, 1)
  }
})

test('no tunneling, no unsupported floor, wall sliding, low ceiling crouch', () => {
  const root = new THREE.Group()
  block(root, 'Floor', [10, .1, 10], [0, -.05, 0])
  const wall = block(root, 'Wall', [.01, 3, 10], [1, 1.5, 0])
  wall.geometry = wall.geometry.toNonIndexed()
  block(root, 'Beam', [1, .35, 3], [-1.5, 1.58, 0])
  const world = new CollisionWorld(root)
  const feet = point(0, 0, 0)
  world.move(feet, 8, 2, 1.8)
  assert.ok(feet.x > .6 && feet.x < .74)
  assert.ok(Math.abs(feet.z - 2) < 1e-5)
  world.move(feet, 0, 8, 1.8)
  assert.ok(feet.z <= 5 && feet.z > 4.88)
  assert.ok(Math.abs(feet.y) < .001)
  feet.set(0, 0, 0)
  world.move(feet, -1.5, 0, 1.8)
  assert.ok(feet.x > -1)
  world.move(feet, -.83, 0, 1.18)
  assert.ok(feet.x < -1.4)
  assert.equal(world.clear(feet, 1.8), false)
})

test('layout finds a counter and four grounded indoor actors with an offset map', () => {
  const root = new THREE.Group()
  root.position.set(20, 4, -13)
  block(root, 'Pavement', [26, .16, 26], [0, -.08, 0])
  block(root, 'Roof', [10, .15, 8], [0, 3, -5])
  block(root, 'Counter', [3, 1, .8], [-2, .5, -5])
  const world = new CollisionWorld(root)
  const layout = planMap(root, world, {})
  assert.ok(layout.pickups[0].distanceTo(point(18, 5, -18)) < .01)
  assert.equal(layout.people.length, 4)
  for (const p of layout.people) {
    assert.ok(p.z <= -14 && p.z >= -22 && Math.abs(p.y - 4) < .01)
    assert.ok(world.clear(p, 1.8))
  }
})

test('attachments default to one magazine, one stock, no optics, and switch exclusively', () => {
  const root = new THREE.Group()
  const parts = ['Receiver', 'Scope1', 'Red_Dot', 'Mag02', 'Mag_Default', 'StockA', 'WoodStock']
  for (const name of parts) block(root, name, [1, 1, 1], [0, 0, 0])
  const toggle = configureAttachments(root)
  const visible = () => root.children.filter(m => m.visible).map(m => m.name)
  assert.deepEqual(visible(), ['Receiver', 'Mag_Default', 'WoodStock'])
  toggle('Scope1')
  toggle('Red_Dot', true)
  toggle('Mag02')
  assert.deepEqual(visible(), ['Receiver', 'Red_Dot', 'Mag02', 'WoodStock'])
  assert.equal(toggle('Nonexistent'), false)
})

test('hidden attachments do not shift the visible rifle rig and arms start idle', () => {
  const root = new THREE.Group()
  const arms = block(root, 'Arms', [1, 1, 1], [0, 0, 0])
  const hidden = block(root, 'Hidden', [2, 2, 2], [300, 0, 0])
  hidden.visible = false
  const item = fitModel(root, { size: 1 })
  assert.equal(item.children[0].scale.x, 1)
  const clips = ['Reload', 'Armature|Idle'].map(name => new THREE.AnimationClip(name, 1, []))
  const weapons = createWeapons(new THREE.PerspectiveCamera(), { arms: { root, clips } })
  assert.equal(arms.frustumCulled, false)
  assert.equal(weapons.mixer.existingAction(clips[1]).isRunning(), true)
})

test('NPC rigs get independent bones, clip clocks, and mixers', () => {
  const root = new THREE.Group()
  const geo = new THREE.BoxGeometry()
  const count = geo.attributes.position.count
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(count * 4), 4))
  const weights = new THREE.Float32BufferAttribute(new Float32Array(count * 4), 4)
  for (let i = 0; i < count; i++) weights.setX(i, 1)
  geo.setAttribute('skinWeight', weights)
  const bone = new THREE.Bone()
  const skin = new THREE.SkinnedMesh(geo)
  skin.add(bone)
  skin.bind(new THREE.Skeleton([bone]))
  root.add(skin)
  const clips = [new THREE.AnimationClip('Idle', 1, [])]
  const level = { people: [point(), point(2, 0, 0)], patrolAxis: point(1, 0, 0) }
  const { actors: [first, second] } = createNPCs(new THREE.Scene(), level, { root, clips })
  assert.notEqual(first.mixer, second.mixer)
  const skeletonOf = actor => actor.mixer.getRoot().children[0].skeleton
  assert.notEqual(skeletonOf(first).bones[0], skeletonOf(second).bones[0])
  first.mixer.update(.2)
  assert.equal(second.mixer.time, 0)
})

test('F pickup requires range, aim and line of sight and adds reserve once', () => {
  const scene = new THREE.Scene()
  const root = new THREE.Group()
  block(root, 'AmmoBox', [1, .5, .7], [0, 0, 0])
  const wall = new THREE.Group()
  block(wall, 'Wall', [8, 4, .1], [0, 0, 1])
  const level = { world: new CollisionWorld(wall), pickups: [point(0, 0, 0)] }
  const items = createPickups(scene, level, { root })
  const camera = new THREE.PerspectiveCamera()
  camera.position.set(0, .1, 2)
  assert.equal(items.collect(camera), false)
  camera.position.z = -4
  camera.lookAt(0, .1, 0)
  assert.equal(items.collect(camera), false)
  camera.position.z = -1
  camera.lookAt(1, .1, 0)
  assert.equal(items.collect(camera), false)
  camera.lookAt(0, .1, 0)
  assert.equal(items.collect(camera), true)
  assert.equal(items.collect(camera), false)
  assert.equal(items.reserve, 90)
  assert.equal(scene.children.length, 0)
})

test('variant folders hide extra stocks and mesh names switch whole groups', () => {
  const rifle = new THREE.Group()
  const stocks = new THREE.Group()
  stocks.name = 'Stocks'
  rifle.add(stocks)
  const variants = ['Type01', 'Type02'].map(name => {
    const group = new THREE.Group()
    group.name = name
    stocks.add(group)
    block(group, name + '_part', [1, 1, 1], [0, 0, 0])
    return group
  })
  const toggle = configureAttachments(rifle)
  assert.deepEqual(variants.map(v => v.visible), [true, false])
  assert.equal(toggle('Type02_part'), true)
  assert.deepEqual(variants.map(v => v.visible), [false, true])
})

test('all five absent assets use their own fallback without reading any files', async t => {
  const failed = async () => { throw new Error('Missing asset') }
  const gltf = t.mock.method(GLTFLoader.prototype, 'loadAsync', failed)
  const fbx = t.mock.method(FBXLoader.prototype, 'loadAsync', failed)
  t.mock.method(console, 'warn', () => {})
  const reports = []
  for (const id of Object.keys(modelURLs)) {
    const result = await loadModel(id, (slot, info) => reports.push([slot, info]))
    assert.equal(result, null)
  }
  assert.deepEqual(reports, Object.keys(modelURLs).map(id => [id, null]))
  assert.deepEqual(gltf.mock.calls.map(call => call.arguments[0]),
    ['/models/map.glb', '/models/arms.glb', '/models/ammo.glb', '/models/hazmat.glb'])
  assert.deepEqual(fbx.mock.calls.map(call => call.arguments[0]), ['/models/ak2.fbx'])
})

test('the route planner finds a walkable path around a shelf', () => {
  const scene = new THREE.Group()
  block(scene, 'Floor', [16,.1,16], [0,-.05,0])
  block(scene, 'Shelf', [.7,2,3], [0,1,0])
  const world = new CollisionWorld(scene)
  const start = point(-2,0,0), end = point(2,0,0)
  const route = makeRoutes({world, people:[start, end]})
  const path = route(start, p => -p.distanceTo(end))
  assert.ok(path.length>5 && path.some(p=>Math.abs(p.z)>1.74))
  assert.ok(path.at(-1).distanceTo(end)<.4)
  assert.ok(path.every(p=>world.clear(p,1.78)))
})
