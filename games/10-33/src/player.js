import * as THREE from 'three'
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js'

export function createPlayer(screen, level, setPlaying, notify) {
  const camera = new THREE.PerspectiveCamera(70, 16 / 9, .04, 140)
  camera.rotation.order = 'YXZ'
  const feet = level.spawn.clone()
  let eye = 1.64
  camera.position.copy(feet)
  camera.position.y += eye
  camera.lookAt(level.focus.x, camera.position.y, level.focus.z)
  const controls = new PointerLockControls(camera, screen)
  controls.pointerSpeed = .84
  const keys = new Set()
  const velocity = new THREE.Vector3()
  const direction = new THREE.Vector3()
  let playing = false, dragLook = false

  function change(active, drag = false) {
    playing = active
    dragLook = drag
    keys.clear()
    velocity.set(0, 0, 0)
    setPlaying(active)
  }

  function useDragLook() {
    if (playing) return
    change(true, true)
    notify('Mouse lock unavailable. Drag to look. Esc pauses.')
  }

  controls.addEventListener('lock', () => change(true))
  controls.addEventListener('unlock', () => change(false))
  document.addEventListener('pointerlockerror', useDragLook)
  screen.addEventListener('pointermove', e => {
    if (!dragLook || !e.buttons) return
    camera.rotation.y -= e.movementX * .004
    camera.rotation.x = THREE.MathUtils.clamp(camera.rotation.x - e.movementY * .004, -1.54, 1.54)
  })
  window.addEventListener('keydown', e => {
    if (!playing) return
    if (e.code === 'Escape') {
      if (dragLook) change(false)
      else controls.unlock()
    }
    keys.add(e.code)
  })
  window.addEventListener('keyup', e => keys.delete(e.code))
  window.addEventListener('blur', () => {
    keys.clear()
    if (controls.isLocked) controls.unlock()
    else if (dragLook) change(false)
  })

  return {
    camera, feet,
    get playing() { return playing },
    start() {
      if (!screen.requestPointerLock || !document.exitPointerLock) return useDragLook()
      // PointerLockControls listens for pointerlockchange. Request directly
      // to also catch browsers that return a rejected permission promise.
      try { screen.requestPointerLock()?.catch(useDragLook) } catch { useDragLook() }
    },
    pause() {
      if (controls.isLocked) controls.unlock()
      else change(false)
    },
    reset() {
      feet.copy(level.spawn)
      eye = 1.64
      camera.fov = 70
      camera.updateProjectionMatrix()
      camera.position.copy(feet)
      camera.position.y += eye
      camera.lookAt(level.focus.x, camera.position.y, level.focus.z)
      camera.updateMatrixWorld()
    },
    update(dt, aiming = false, actors) {
      controls.pointerSpeed = aiming ? .46 : .84
      camera.fov = THREE.MathUtils.damp(camera.fov, aiming ? 49 : 70, 16, dt)
      camera.updateProjectionMatrix()
      const crouching = keys.has('KeyC')
      const sprinting = keys.has('ShiftLeft') || keys.has('ShiftRight')
      const targetEye = crouching ? 1.02 : 1.64
      const nextEye = THREE.MathUtils.damp(eye, targetEye, 14, dt)
      if (nextEye < eye || level.world.clear(feet, nextEye + .16)) eye = nextEye
      const speed = aiming ? 1.55 : eye < 1.52 || crouching ? 1.75 : sprinting ? 6.2 : 3.35
      direction.set(keys.has('KeyD') - keys.has('KeyA'), 0, keys.has('KeyS') - keys.has('KeyW'))
      direction.normalize().applyAxisAngle(camera.up, camera.rotation.y).multiplyScalar(speed)
      velocity.lerp(direction, 1 - Math.exp(-13 * dt))
      level.world.move(feet, velocity.x * dt, velocity.z * dt, eye + .16, actors)
      camera.position.copy(feet)
      camera.position.y += eye
      camera.updateMatrixWorld()
      return velocity.length()
    },
  }
}
