import * as THREE from 'three'
import { modelURLs } from './config.js'
import { loadModel } from './assets.js'
import { createLevel } from './level.js'
import { createPlayer } from './player.js'
import { createWeapons } from './weapons.js'
import { loadPeople } from './models/people.js'
import { createNPCs } from './npcs.js'
import { createPickups } from './pickups.js'
import { createPatrol } from './patrol.js'
import { patrolControls } from './controls.js'
import { setupMenu, report, playEffect, notify, settings } from './ui.js'

async function boot() {
  const ui = setupMenu()
  const screen = document.getElementById('screen')
  const renderer = new THREE.WebGLRenderer({ canvas: screen, antialias: true })
  const scene = new THREE.Scene()
  const assets = {}
  await Promise.all([
    document.fonts.load('900 128px "Barlow Condensed"').catch(() => {}),
    document.fonts.load('600 32px "Barlow Condensed"').catch(() => {}),
    ...Object.keys(modelURLs).map(async id => { assets[id] = await loadModel(id, report) }),
  ])

  const people = await loadPeople()
  if (people.length) report('hazmat',{source:'people.json',meshes:people.map(row=>row.name),clips:['Skeletal poses']})
  const level = createLevel(scene, assets.map)
  const player = createPlayer(screen, level, ui.setPlaying, notify, settings)
  const weapons = createWeapons(player.camera, assets)
  const npcs = createNPCs(scene, level, assets.hazmat,people)
  const pickups = createPickups(scene, level, assets.ammo)
  // This is also callable from the browser console with names from debug.
  window.toggleAttachment = weapons.toggleAttachment

  let titleScene = scene, titleLevel = level
  if (level.imported && !level.station) {
    titleScene = new THREE.Scene()
    titleLevel = createLevel(titleScene, null)
  }
  const menuCamera = new THREE.PerspectiveCamera(49, 16 / 9, .06, 140)
  function resize() {
    const aspect = innerWidth / innerHeight
    const height = Math.min(930, Math.round(innerHeight * Math.min(1.25,devicePixelRatio)))
    renderer.setSize(Math.round(height * aspect), height, false)
    player.camera.aspect = menuCamera.aspect = aspect
    player.camera.updateProjectionMatrix()
    const wide = aspect > 1.18
    menuCamera.fov = Math.max(39, THREE.MathUtils.radToDeg(2*Math.atan(.607/Math.max(.74,aspect))))
    if (titleLevel.station) {
      menuCamera.position.set(.58,.96,1.32)
      menuCamera.rotation.set(.052,wide ? -.03 : -.24,0,'YXZ')
    } else {
      menuCamera.position.set(-1.5,1,11.62)
      menuCamera.rotation.set(.047,wide ? -.196 : -.47,0,'YXZ')
    }
    menuCamera.updateProjectionMatrix()
  }
  resize()
  window.addEventListener('resize', resize)
  const readInput = patrolControls(screen, player)
  const marks = []
  const markGeometry = new THREE.IcosahedronGeometry(.029)
  const soot = new THREE.MeshBasicMaterial({color: 0x21172b})
  const patrol = createPatrol(level.world, npcs.actors, pickups, (event, point) => {
    playEffect(event)
    if (event !== 'fire') return
    weapons.fire()
    const camera = player.camera
    camera.rotation.x = Math.min(1.55, camera.rotation.x + (patrol.state.aiming ? .006 : .013))
    camera.rotation.y += (Math.random()-.5)*.008
    if (point) {
      const mark = marks.length < 42 ? new THREE.Mesh(markGeometry,soot) : marks.shift()
      mark.position.copy(point)
      scene.add(mark)
      marks.push(mark)
    }
  })
  let finishTime = 0
  ui.ready(restart => {
    if (restart || patrol.state.result) {
      patrol.reset()
      player.reset()
      for (const mark of marks) mark.removeFromParent()
      marks.length = 0
      finishTime = 0
    }
    player.start()
  })
  let step = 0
  let previous = performance.now()
  renderer.setAnimationLoop(now => {
    const dt = THREE.MathUtils.clamp((now - previous) / 1000, 0, .08)
    previous = now
    const time = now / 1000
    const input = readInput()
    const state = patrol.state
    if (player.playing) {
      const speed = state.result ? 0 : player.update(dt, input.aim && !state.reload, npcs.actors)
      input.speed = speed
      step += speed*dt
      if (step>1.62) { playEffect('step'); step = 0 }
      patrol.update(dt, player.camera, input)
      weapons.update(dt, speed, time, state)
      npcs.update(dt, player.camera)
    }
    if (state.result && finishTime < .75) {
      finishTime += player.playing ? dt : .75
      if (finishTime >= .75) {
        player.pause()
        ui.finish(state)
      }
    }
    if (player.free) return
    const active = player.playing ? level : titleLevel
    active.animate?.(time, dt, player.feet)
    const camera = player.playing ? player.camera : menuCamera
    active.reflect?.(renderer, camera)
    renderer.render(player.playing ? scene : titleScene, camera)
    if (player.playing) weapons.render(renderer)
    ui.update(now, player, pickups, state)
  })
}

boot().catch(error => {
  console.error(error)
  document.getElementById('message').textContent = 'Could not start patrol. Check WebGL 2 and the console.'
})
