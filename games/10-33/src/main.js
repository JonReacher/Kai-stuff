import * as THREE from 'three'
import { modelURLs } from './config.js'
import { loadModel } from './assets.js'
import { createLevel } from './level.js'
import { createPlayer } from './player.js'
import { createWeapons } from './weapons.js'
import { createNPCs } from './npcs.js'
import { createPickups } from './pickups.js'
import { setupMenu, report, beep, notify } from './ui.js'

async function boot() {
  const ui = setupMenu()
  const screen = document.getElementById('screen')
  const renderer = new THREE.WebGLRenderer({ canvas: screen, antialias: false })
  const scene = new THREE.Scene()
  const assets = {}
  await Promise.all([
    document.fonts.load('16px "Press Start 2P"').catch(() => {}),
    ...Object.keys(modelURLs).map(async id => { assets[id] = await loadModel(id, report) }),
  ])

  const level = createLevel(scene, assets.map)
  const player = createPlayer(screen, level, ui.setPlaying, notify)
  const weapons = createWeapons(player.camera, assets)
  const npcs = createNPCs(scene, level, assets.hazmat)
  const pickups = createPickups(scene, level, assets.ammo)
  // This is also callable from the browser console with names from debug.
  window.toggleAttachment = weapons.toggleAttachment

  const menuCamera = new THREE.PerspectiveCamera(49, 16 / 9, .06, 140)
  function resize() {
    const aspect = innerWidth / innerHeight
    const height = aspect < 1 ? 560 : 360
    renderer.setSize(Math.round(height * aspect), height, false)
    player.camera.aspect = menuCamera.aspect = aspect
    player.camera.updateProjectionMatrix()
    if (level.imported) {
      menuCamera.position.copy(level.spawn)
      menuCamera.position.y += 1.7
      menuCamera.lookAt(level.focus.x, level.focus.y + 1.7, level.focus.z)
    } else {
      const portrait = aspect <= 1
      const fov = 2 * Math.atan(.81 / Math.max(aspect, 1.03))
      menuCamera.fov = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(fov), 48, 78)
      menuCamera.position.set(0, 1.78, portrait ? 16 : 14)
      menuCamera.rotation.set(portrait ? .124 : .047, portrait ? -.229 : 0, 0, 'YXZ')
    }
    menuCamera.updateProjectionMatrix()
  }
  resize()
  window.addEventListener('resize', resize)
  ui.ready(player.start)
  document.addEventListener('keydown', e => {
    if (player.playing && !e.repeat && e.code === 'KeyE' && pickups.collect(player.camera)) {
      beep(840)
      notify('+30 reserve ammo')
    }
  })

  let previous = performance.now()
  renderer.setAnimationLoop(now => {
    const dt = THREE.MathUtils.clamp((now - previous) / 1000, 0, .08)
    previous = now
    const time = now / 1000
    if (player.playing) {
      const speed = player.update(dt)
      weapons.update(dt, speed, time)
      npcs.update(dt)
    }
    level.animate?.(time)
    const camera = player.playing ? player.camera : menuCamera
    level.reflect?.(renderer, camera)
    renderer.render(scene, camera)
    if (player.playing) weapons.render(renderer)
    ui.update(now, player, pickups)
  })
}

boot().catch(error => {
  console.error(error)
  document.getElementById('message').textContent = 'Could not start patrol. Check WebGL 2 and the console.'
})
