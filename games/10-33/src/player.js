import * as THREE from 'three'
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js'

export function createPlayer(screen, level, setPlaying, notify, settings) {
  const camera = new THREE.PerspectiveCamera(70, 16/9, .04, 140)
  camera.rotation.order = 'YXZ'
  const feet = level.spawn.clone()
  const controls = new PointerLockControls(camera, screen)
  const keys = new Set()
  const velocity = new THREE.Vector3(), direction = new THREE.Vector3()
  let eye = 1.64, mode = 'menu', pending = false, fallback = false
  let edge = 0
  const locked = () => document.pointerLockElement === screen
  function change(next) {
    mode = next
    controls.enabled = next === 'play'
    screen.style.cursor = controls.enabled ? 'none' : ''
    keys.clear()
    velocity.setScalar(0)
    edge = 0
    setPlaying(mode)
  }
  function release(next = 'menu') {
    pending = fallback = false
    change(next)
    if (locked()) document.exitPointerLock()
  }
  function denied() {
    if (!pending) return
    pending = false
    fallback = true
    change('play')
    notify('Mouse capture blocked. Move to the edge to turn.')
  }
  function start() {
    if (pending) return
    pending = true
    if (locked()) return capture()
    if (!screen.requestPointerLock || !document.exitPointerLock) return denied()
    try { screen.requestPointerLock()?.catch(denied) } catch { denied() }
  }
  function capture() {
    if (!pending && mode !== 'play') return document.exitPointerLock()
    pending = fallback = false
    change('play')
  }
  controls.addEventListener('lock', capture)
  controls.addEventListener('unlock', () => {
    if (mode === 'play' && !pending && !fallback) release()
  })
  document.addEventListener('pointerlockerror', denied)
  screen.addEventListener('mousemove', event => {
    if (!fallback || mode !== 'play') return
    const amount = .002 * controls.pointerSpeed
    camera.rotation.y -= event.movementX * amount
    camera.rotation.x = THREE.MathUtils.clamp(camera.rotation.x - event.movementY * amount, -1.54, 1.54)
    edge = event.clientX < 3 ? 1 : event.clientX > innerWidth-4 ? -1 : 0
  })
  window.addEventListener('keydown', e => {
    if (mode === 'menu') return
    if (e.code === 'AltLeft' || e.code === 'AltRight') {
      e.preventDefault()
      if (!e.repeat) mode === 'play' ? release('free') : start()
      return
    }
    if (e.code === 'Escape') return release()
    if (mode === 'play') keys.add(e.code)
  })
  window.addEventListener('keyup', e => {
    if (e.key === 'Alt' && mode !== 'menu') e.preventDefault()
    keys.delete(e.code)
  })
  window.addEventListener('blur', () => { if (mode !== 'menu' || pending) release() })
  function reset() {
    feet.copy(level.spawn)
    eye = 1.64
    camera.fov = 70
    camera.updateProjectionMatrix()
    camera.position.copy(feet).y += eye
    camera.lookAt(level.focus.x, camera.position.y, level.focus.z)
    camera.updateMatrixWorld()
  }
  reset()
  return {
    camera, feet, start, pause: () => release(), reset,
    get playing() { return mode === 'play' },
    get free() { return mode === 'free' },
    get mode() { return mode },
    update(dt, aiming = false, actors) {
      controls.pointerSpeed = (aiming ? .44 : .83) * settings.sensitivity
      if (fallback) camera.rotation.y += edge * dt * 2.8 * controls.pointerSpeed
      camera.fov = THREE.MathUtils.damp(camera.fov, aiming ? 46 : 70, 18, dt)
      camera.updateProjectionMatrix()
      const crouching = keys.has('KeyC')
      const sprinting = keys.has('ShiftLeft') || keys.has('ShiftRight')
      const nextEye = THREE.MathUtils.damp(eye, crouching ? 1.02 : 1.64, 14, dt)
      if (nextEye < eye || level.world.clear(feet, nextEye + .16)) eye = nextEye
      const speed = aiming ? 1.55 : eye < 1.52 || crouching ? 1.75 : sprinting ? 6.2 : 3.35
      direction.set(keys.has('KeyD') - keys.has('KeyA'), 0, keys.has('KeyS') - keys.has('KeyW'))
      direction.normalize().applyAxisAngle(camera.up, camera.rotation.y).multiplyScalar(speed)
      velocity.lerp(direction, 1 - Math.exp(-16 * dt))
      level.world.move(feet, velocity.x * dt, velocity.z * dt, eye + .16, actors)
      camera.position.copy(feet).y += eye
      camera.updateMatrixWorld()
      return velocity.length()
    },
  }
}
