import { loadVoices } from './voice.js'
import * as THREE from 'three'
import { interiorCache } from './scenery/interior.js'
import { cases } from './cases.js'
import { buildCall } from './scenery/calls.js'
import { beam } from './torch.js'
import { framePacer, renderBudget } from './performance.js'
import { modelURLs } from './config.js'
import { loadModel } from './assets.js'
import { createLevel } from './level.js'
import { createPlayer } from './player.js'
import { createWeapons } from './weapons.js'
import { loadPeople, preparePeople } from './models/people.js'
import { createNPCs } from './npcs.js'
import { createPickups } from './pickups.js'
import { createPatrol } from './patrol.js'
import { patrolControls } from './controls.js'
import { setupMenu, report, playEffect, notify, settings } from './ui.js'

async function boot() {
  const ui=setupMenu()
  const voices=loadVoices()
  const screen = document.getElementById('screen')
  const renderer = new THREE.WebGLRenderer({ canvas: screen, antialias: false, powerPreference: 'high-performance' })
  let scene = new THREE.Scene()
  const assets = {}
  await Promise.all([
    document.fonts.load('900 128px "Barlow Condensed"').catch(() => {}),
    document.fonts.load('600 32px "Barlow Condensed"').catch(() => {}),
    ...Object.keys(modelURLs).map(async id => { assets[id] = await loadModel(id, report) }),
  ])

  const [people]=await Promise.all([loadPeople(),voices])
  preparePeople(people)
  if (people.length) report('hazmat',{source:'people.json',meshes:people.map(row=>row.name),clips:['Skeletal poses']})
  let level = createLevel(scene, assets.map)
  const player = createPlayer(screen, level, ui.setPlaying, notify, settings)
  const weapons = createWeapons(player.camera, assets)
  // Start compiling weapon programs while the shop and routes are prepared,
  // so the first click does not need to compile the view model.
  const weaponReady = weapons.prepare(renderer)
  let npcs = createNPCs(scene, level, assets.hazmat,people)
  let pickups = createPickups(scene, level, assets.ammo)
  // This is also callable from the browser console with names from debug.
  window.toggleAttachment = weapons.toggleAttachment

  let titleScene = scene, titleLevel = level
  if (level.imported && !level.station) {
    titleScene = new THREE.Scene()
    titleLevel = createLevel(titleScene, null)
  }
  const menuCamera = new THREE.PerspectiveCamera(49, 16 / 9, .06, 140)
  // Layer 1 is fine interior detail excluded only from the puddle pass.
  menuCamera.layers.enable(1)
  player.camera.layers.enable(1)
  const indoor = level.station && interiorCache(scene,level.root)
  menuCamera.layers.enable(2)
  player.camera.layers.enable(2)
  const budget = renderBudget()
  let quality
  function drawSize(height) {
    const width = Math.round(height * player.camera.aspect)
    if (screen.height !== height || screen.width !== width) renderer.setSize(width,height,false)
  }
  function resize() {
    const aspect = innerWidth / innerHeight
    player.camera.aspect = menuCamera.aspect = aspect
    quality = settings.quality
    const height = Math.round(innerHeight * Math.min(1.25,devicePixelRatio))
    drawSize(budget.resize(height,quality))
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
  const readInput = patrolControls(screen, player, settings)
  const maxMarks = 42
  const markTransform = new THREE.Matrix4()
  let markIndex = 0
  const markGeometry = new THREE.IcosahedronGeometry(.029)
  const soot = new THREE.MeshBasicMaterial({color: 0x21172b})
  const marks = new THREE.InstancedMesh(markGeometry,soot,maxMarks)
  marks.frustumCulled=false
  marks.count=0
  scene.add(marks)
  function effect(event, point) {
    playEffect(event)
    if (event !== 'fire') return
    weapons.fire()
    const camera = player.camera
    camera.rotation.x = Math.min(1.55, camera.rotation.x + (patrol.state.aiming ? .006 : .013))
    camera.rotation.y += (Math.random()-.5)*.008
    if (point) {
      marks.setMatrixAt(markIndex,markTransform.makeTranslation(point))
      marks.count = Math.min(maxMarks,marks.count+1)
      markIndex = (markIndex+1)%maxMarks
      marks.instanceMatrix.needsUpdate=true
    }
  }
  let patrol=createPatrol(level.world,npcs.actors,pickups,effect)
  const sessions=new Map([[0,{scene,level,patrol,npcs,pickups}]])
  let current=0
  // Build a call during its briefing. No geometry, textures or NPC rigs
  // are fetched on a door interaction or mid-patrol.
  function prepare(id) {
    if (sessions.has(id)) return
    const scene=new THREE.Scene()
    const level=buildCall(scene,id)
    const npcs=createNPCs(scene,level,assets.hazmat,people)
    const pickups=createPickups(scene,level,assets.ammo)
    const patrol=createPatrol(level.world,npcs.actors,pickups,effect)
    sessions.set(id,{scene,level,npcs,pickups,patrol})
    renderer.compileAsync(scene,player.camera).catch(console.warn)
  }
  let step = 0
  await weaponReady
  let finishTime = 0
  const pace=framePacer()
  let first=false
  ui.ready((restart,id=current) => {
    if (id!==current) {
      prepare(id)
      current=id
      const session=sessions.get(id)
      ;({scene,level,patrol,npcs,pickups}=session)
      scene.add(marks)
      player.setLevel(level)
      restart=true
    }
    if (restart || patrol.state.result || !first) {
      first=true
      settings.torch=settings.initialLight
      beam.value=settings.torch ? 1 : 0
      if (id===1) {
        const i=Math.floor(Math.random()*3)+2
        const j=npcs.actors.findIndex(n=>n.roles.includes('felon'))
        const target=npcs.actors[i], suspect=npcs.actors[j]
        const p=target.start.clone()
        target.start.copy(suspect.start)
        suspect.start.copy(p)
      }
      step = 0
      patrol.reset()
      player.reset()
      marks.count = markIndex = 0
      finishTime = 0
      setTimeout(()=>{
        if (!player.playing || current!==id) return
        notify(cases[id].cue)
        playEffect(id===7?'clear':id===1?'glass':id===2?'radio':id===6?'bell':'incoming')
      },380)
    }
    player.start()
  },prepare)
  let previous = 0, mode
  renderer.setAnimationLoop(now => {
    if (document.hidden || (player.free && !patrol.state.result)) {
      previous = 0
      return
    }
    if (quality !== settings.quality) resize()
    if (mode !== player.mode) {
      mode = player.mode
      previous = 0
    }
    if (!pace(now,player.playing && !settings.limit ? 0 : 30,!previous)) return
    const dt = previous ? THREE.MathUtils.clamp((now-previous)/1000,0,.1) : 1/60
    previous = now
    drawSize(budget.frame(now,player.playing,settings.limit))
    const time = now / 1000
    const input = readInput()
    const state = patrol.state
    if (player.playing) {
      const speed = state.result ? 0 : player.update(dt, input.aim && !state.reload, npcs.actors)
      input.feet=player.feet
      if (input.torch) {
        settings.torch=!settings.torch
        beam.value=settings.torch?1:0
        playEffect('ready')
      }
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
    const active = player.playing ? level : titleLevel
    active.animate?.(time, dt, player.feet)
    const camera = player.playing ? player.camera : menuCamera
    active.visibility?.(camera.position)
    active.root?.updateStock?.(camera,quality==='High')
    active.reflect?.(renderer, camera, now, player.playing)
    if (indoor && active.station) indoor(renderer,camera,player.playing && !beam.value)
    else renderer.render(player.playing ? scene : titleScene, camera)
    if (player.playing) weapons.render(renderer)
    ui.update(now, player, pickups, state)
  })
}

boot().catch(error => {
  console.error(error)
  document.getElementById('message').textContent = 'Could not start patrol. Check WebGL 2 and the console.'
})
