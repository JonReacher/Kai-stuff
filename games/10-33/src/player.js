import * as THREE from 'three'
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js'

export function createPlayer(screen, level, setPlaying, notify, settings) {
  const camera = new THREE.PerspectiveCamera(70, 16/9, .04, 140)
  camera.rotation.order = 'YXZ'
  const feet = level.spawn.clone()
  const controls = new PointerLockControls(camera, screen)
  const keys = new Set(), taps = new Set()
  const down = code => keys.has(code) || taps.has(code)
  const velocity = new THREE.Vector3(), direction = new THREE.Vector3()
  let eye = 1.64, mode = 'menu', pending = false, fallback = false
  let edge = 0, lean = 0
  const lateral = new THREE.Vector3()
  const locked = () => document.pointerLockElement === screen
  function change(next) {
    mode = next
    controls.enabled = next === 'play'
    screen.style.cursor = controls.enabled ? 'none' : ''
    keys.clear()
    taps.clear()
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
    if (mode === 'play' && !pending && !fallback) release('free')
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
    if (e.code === 'Backquote') {
      e.preventDefault()
      if (!e.repeat) release()
      return
    }
    if (mode === 'play' && !e.repeat) {
      keys.add(e.code)
      taps.add(e.code)
    }
  })
  window.addEventListener('keyup', e => {
    if (e.key === 'Alt' && mode !== 'menu') e.preventDefault()
    keys.delete(e.code)
  })
  window.addEventListener('blur', () => { if (mode !== 'menu' || pending) release() })
  function reset() {
    feet.copy(level.spawn)
    lean = 0
    eye = 1.64
    camera.fov = 70
    camera.updateProjectionMatrix()
    camera.position.copy(feet).y += eye
    camera.lookAt(level.focus.x, camera.position.y, level.focus.z)
    camera.updateMatrixWorld()
  }
  reset()
  return {
    camera, feet, start, setLevel(next) { level=next; reset() }, pause: () => release(), reset,
    get playing() { return mode === 'play' },
    get free() { return mode === 'free' },
    get mode() { return mode },
    update(dt, aiming = false, actors) {
      controls.pointerSpeed = (aiming ? .44 : .83) * settings.sensitivity
      if (fallback) camera.rotation.y += edge * dt * 2.8 * controls.pointerSpeed
      const target = aiming ? 46 : 70
      if (camera.fov!==target) {
        camera.fov = THREE.MathUtils.damp(camera.fov,target,26,dt)
        if (Math.abs(camera.fov-target)<.01) camera.fov=target
        camera.updateProjectionMatrix()
      }
      const crouching = down('KeyC')
      const sprinting = down('ShiftLeft') || down('ShiftRight')
      const goal = crouching ? 1.02 : 1.64
      if (eye!==goal) {
        const nextEye = Math.abs(eye-goal)<.001 ? goal : THREE.MathUtils.damp(eye, goal, 19, dt)
        if (nextEye < eye || level.world.clear(feet, nextEye + .16)) eye = nextEye
      }
      const speed = aiming ? 1.55 : eye < 1.52 || crouching ? 1.75 : sprinting ? 6.2 : 3.35
      direction.set(down('KeyD') - down('KeyA'), 0, down('KeyS') - down('KeyW'))
      const side = Number(down('KeyE')) - Number(down('KeyQ'))
      taps.clear()
      direction.normalize().applyAxisAngle(camera.up, camera.rotation.y).multiplyScalar(speed)
      const braking = direction.dot(velocity) <= 0
      velocity.lerp(direction, 1 - Math.exp(-(braking ? 48 : 32)*dt))
      if (velocity.lengthSq()<.0001) velocity.setScalar(0)
      else level.world.move(feet,velocity.x*dt,velocity.z*dt,eye+.16,actors)
      camera.position.copy(feet).y += eye
      lean = THREE.MathUtils.damp(lean,side*.405,17,dt)
      if (Math.abs(lean)<.0005) lean=0
      if (lean) {
        const sign = Math.sign(lean), yaw = camera.rotation.y
        lateral.set(Math.cos(yaw)*sign,0,-Math.sin(yaw)*sign)
        const hit = level.world.cast(camera.position,lateral,Math.abs(lean)+.115)
        if (hit) lean=sign*Math.min(Math.abs(lean),Math.max(0,hit.distance-.115))
        camera.position.addScaledVector(lateral,Math.abs(lean))
        camera.position.y -= .15*Math.abs(lean)
      }
      camera.rotation.z = -.38*lean
      camera.updateMatrixWorld()
      return velocity.length()
    },
  }
}
