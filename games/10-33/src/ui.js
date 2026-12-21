import { reloadTime } from './patrol.js'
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
  title.textContent = info?.source ?? modelURLs[id].split('/').pop()
  entry.replaceChildren(title)
  if (info) {
    entry.append('Meshes • ' + info.meshes.join(', ') + '\nClips • ' + (info.clips.join(', ') || 'none'))
  } else {
    entry.append('Built-in model')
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
  let onStart, ended = false
  const select = index => {
    selected = index
    buttons.forEach((button, i) => button.classList.toggle('selected', i === selected))
  }
  const showControls = show => {
    help.hidden = !show
    get('result').hidden = show || !ended
    get('options').hidden = show
    get('title').hidden = show || ended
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
    finish(s) {
      ended = true
      get('result').querySelector('h2').textContent = s.result
      get('result').querySelector('p').textContent =
        `${s.arrests} detained   /   ${s.shots} shots   /   ${Math.round(s.time)}s`
      showControls(false)
      start.textContent = 'New patrol'
    },
    setPlaying(active) {
      menu.hidden = active
      get('hud').hidden = !active
      if (active) {
        ended = false
        showControls(false)
      }
      if (!ended) start.textContent = 'Resume patrol'
      select(0)
      document.activeElement.blur()
      get('message').textContent = ''
    },
    update(now, player, pickups, state) {
      if (player.playing) {
        const prompt = state.result || state.prompt
        get('unit').querySelector('b').textContent = state.hp
        get('ammo').querySelector('b').textContent = state.rounds
        get('weapon').textContent = state.reload ? 'RELOAD' : 'AK-47'
        get('objective').querySelector('span').textContent = state.solved + '/' + state.total
        get('damage').style.opacity = state.hurtTime * 2
        get('threat').hidden = !state.warning
        if (state.warning) get('threat').textContent = state.warning
        get('reticle').classList.toggle('hit', state.hitTime > 0)
        get('reticle').classList.toggle('hostile', !!state.focus?.armed && state.focus.state === 'watch')
        get('progress').hidden = !state.progress && !state.reload
        get('progress').firstElementChild.style.width = (state.progress || (1-state.reload/reloadTime))*100 + '%'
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

export function playEffect(type) {
  if (type === 'ammo') notify('+30 reserve ammo')
  if (type === 'cuffs') notify('Suspect detained')
  if (type === 'order') notify('Police! Hands up!')
  if (!sound || !context) return
  const tones = { order: 178, down: 116, cuffs: 665, clear: 920, ammo: 772, ready: 340 }
  if (tones[type]) beep(tones[type])
  if (!['incoming','fire','reload','ready','cuffs'].includes(type)) return
  const gun = type === 'incoming' || type === 'fire'
  const duration = gun ? .29 : .115
  const count = Math.floor(context.sampleRate*duration)
  const burst = context.createBuffer(1,count,context.sampleRate)
  const wave = burst.getChannelData(0)
  for (let i=0; i<count; i++) {
    const t = i/count
    wave[i] = ((Math.random()-.5) + (gun ? .31*Math.sin(185*t-102*t*t) : 0)) * Math.exp(-t*6)
  }
  const src = context.createBufferSource()
  const filter = context.createBiquadFilter()
  filter.type = gun ? 'lowpass' : 'highpass'
  filter.frequency.value = type === 'incoming' ? 920 : 2450
  src.buffer = burst
  src.connect(filter).connect(context.destination)
  src.start()
}
