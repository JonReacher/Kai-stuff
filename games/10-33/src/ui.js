import { drawLogo } from './logo.js'
import { modelURLs } from './config.js'

const get = id => document.getElementById(id)
let messageTimer
export function notify(text) {
  clearTimeout(messageTimer)
  get('message').textContent = text
  messageTimer = setTimeout(() => { get('message').textContent = '' }, 3000)
}

export function report(id, info) {
  const entry = get('asset-' + id)
  const title = document.createElement('h3')
  title.textContent = modelURLs[id].split('/').pop()
  entry.replaceChildren(title)
  if (info) {
    entry.append('Meshes • ' + info.meshes.join(', ') + '\nClips • ' + (info.clips.join(', ') || 'none'))
  } else {
    entry.append('Box fallback')
  }
}

let sound = true, context
export function beep(frequency = 440) {
  if (!sound || !window.AudioContext) return
  context ??= new AudioContext()
  const osc = context.createOscillator()
  const gain = context.createGain()
  const now = context.currentTime
  osc.type = 'square'
  osc.frequency.value = frequency
  gain.gain.setValueAtTime(.034, now)
  gain.gain.exponentialRampToValueAtTime(.0001, now + .16)
  osc.connect(gain).connect(context.destination)
  osc.start()
  osc.stop(now + .16)
}

export function setupMenu() {
  drawLogo()
  for (const id of Object.keys(modelURLs)) {
    const item = document.createElement('div')
    item.id = 'asset-' + id
    item.textContent = id + ' • loading…'
    get('assets').append(item)
  }
  const start = get('start')
  const buttons = [start, get('controls')]
  const help = get('help')
  const menu = get('menu')
  const debug = get('debug')
  let selected = 0
  let onStart
  const select = index => {
    selected = index
    buttons.forEach((button, i) => button.classList.toggle('selected', i === selected))
  }
  const showControls = show => {
    help.hidden = !show
    get('options').hidden = get('title').hidden = show
    if (!show) select(0)
  }
  buttons.forEach((button, i) => {
    button.onmouseenter = button.onfocus = () => select(i)
  })
  start.onclick = () => {
    beep(590)
    if (onStart) onStart()
    else notify('Loading station…')
  }
  get('controls').onclick = () => { beep(); showControls(true) }
  get('back').onclick = () => { beep(); showControls(false) }
  get('audio').onclick = () => {
    sound = !sound
    get('audio').setAttribute('aria-pressed', String(sound))
    get('audio').querySelector('span').textContent = sound ? 'on' : 'off'
    beep()
  }
  const toggleDebug = () => { debug.hidden = !debug.hidden }
  get('inspect').onclick = toggleDebug
  document.addEventListener('keydown', e => {
    if (e.repeat) return
    if (e.code === 'Backquote' || e.key === '~') { toggleDebug(); e.preventDefault() }
    if (menu.hidden) return
    if (e.code === 'Escape') {
      if (!debug.hidden) toggleDebug()
      else showControls(false)
    }
    if (!help.hidden) return
    if (e.code === 'ArrowUp' || e.code === 'ArrowDown') {
      e.preventDefault()
      select(1 - selected)
      buttons[selected].focus()
      beep(330)
    } else if (e.code === 'Enter' && document.activeElement.tagName !== 'BUTTON') {
      e.preventDefault()
      buttons[selected].click()
    }
  })

  let frames = 0, last = performance.now()
  return {
    ready(fn) { onStart = fn },
    setPlaying(active) {
      menu.hidden = active
      get('hud').hidden = !active
      start.textContent = 'Resume patrol'
      select(0)
      document.activeElement.blur()
      get('message').textContent = ''
    },
    update(now, player, pickups) {
      if (player.playing) {
        const prompt = pickups.target(player.camera) ? 'Press E to pick up ammo' : ''
        if (get('prompt').textContent !== prompt) get('prompt').textContent = prompt
        get('reserve').textContent = pickups.reserve
      }
      frames++
      if (now - last < 400) return
      get('fps').textContent = Math.round(frames * 1000 / (now - last)) + ' FPS'
      get('position').textContent = 'XYZ  ' + player.feet.toArray().map(v => v.toFixed(2)).join('   ')
      frames = 0
      last = now
    },
  }
}
