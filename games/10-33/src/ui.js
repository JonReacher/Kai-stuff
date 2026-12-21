import { enableSheets } from './models/textures.js'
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
  context ??= new AudioContext({latencyHint:'interactive'})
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

export const settings = { sensitivity: 1, hud: true, quality: 'Auto' }
export function setupMenu() {
  for (const id of Object.keys(modelURLs)) {
    const item = document.createElement('div')
    item.id = 'asset-' + id
    item.textContent = id + ' • loading…'
    get('assets').append(item)
  }
  const menu = get('menu'), start = get('start')
  let page = 'home', chosen, onStart, ended = false, paused = false
  function buttons() {
    return [...get(page).querySelectorAll('button')].filter(el=> !el.hidden && !el.disabled)
  }
  function choose(el) {
    if (!el) return
    chosen?.classList.remove('selected')
    chosen = el
    chosen.classList.add('selected')
  }
  function show(id) {
    for (const name of ['home','help','prefs']) get(name).hidden = name!==id
    page = id
    choose(buttons()[0])
    document.activeElement?.blur()
  }
  for (const el of menu.querySelectorAll('button')) {
    el.onmouseenter = el.onfocus = () => { if (!el.disabled) choose(el) }
    el.addEventListener('click',()=>beep(410))
  }
  get('controls').onclick = () => show('help')
  get('settings').onclick = () => show('prefs')
  for (const el of menu.querySelectorAll('.return')) el.onclick = () => show('home')
  function value(id,text) { get(id).querySelector('span').textContent = text }
  function refresh() {
    value('sense', Math.round(settings.sensitivity*100)+'%')
    value('quality',settings.quality)
    value('audio',sound?'On':'Off')
    value('display',settings.hud?'On':'Off')
    value('inspect',get('debug').hidden?'Off':'On')
  }
  const sensitivity = dir => {
    const step = Math.round(settings.sensitivity*10)+dir
    settings.sensitivity = (step>20 ? 3 : step<3 ? 20 : step)/10
    refresh()
  }
  get('sense').onclick = () => sensitivity(1)
  get('quality').onclick = () => {
    const modes = ['Auto','Performance','High']
    settings.quality = modes[(modes.indexOf(settings.quality)+1)%modes.length]
    refresh()
  }
  get('audio').onclick = () => { sound=!sound; refresh() }
  get('display').onclick = () => { settings.hud=!settings.hud; refresh() }
  get('inspect').onclick = () => {
    get('debug').hidden=!get('debug').hidden
    frames=0
    last=performance.now()
    refresh()
  }
  refresh()
  start.onclick = () => onStart?.(false)
  get('restart').onclick = () => onStart?.(true)
  get('released').onclick = () => onStart?.(false)
  document.addEventListener('keydown', e => {
    if (e.code==='Backquote') { if (!e.repeat) get('inspect').click(); e.preventDefault(); return }
    if (menu.hidden || e.repeat) return
    const list = buttons()
    if (e.key==='Escape') {
      if (page!=='home') show('home')
      else if (paused) start.click()
    } else if (e.key==='ArrowDown' || e.key==='ArrowUp') {
      choose(list[(list.indexOf(chosen)+(e.key==='ArrowUp'?-1:1)+list.length)%list.length])
      beep(280)
    } else if (chosen===get('sense') && ['ArrowLeft','ArrowRight'].includes(e.key)) {
      sensitivity(e.key==='ArrowRight'?1:-1)
    } else if (e.key==='Enter' || e.code==='Space') chosen?.click()
    else return
    e.preventDefault()
  })
  const hp = get('unit').querySelector('b'), rounds = get('ammo').querySelector('b')
  const reserve = get('reserve'), weapon = get('weapon'), prompt = get('prompt')
  const progress = get('progress'), damage = get('damage'), reticle = get('reticle')
  const shown = {}
  let frames = 0, last = performance.now()
  return {
    ready(fn) {
      drawLogo()
      enableSheets(get('sheets'),get('picker'))
      onStart = fn
      start.disabled = false
      start.textContent = 'Start patrol'
      if (page==='home') choose(start)
    },
    finish(s) {
      ended = true
      paused = false
      get('result').querySelector('h2').textContent = s.result
      get('result').querySelector('p').textContent =
        `${s.arrests} detained   /   ${s.shots} shots   /   ${Math.round(s.time)}s`
      get('result').hidden = false
      get('title').hidden = get('restart').hidden = true
      start.textContent = 'New patrol'
      show('home')
    },
    setPlaying(mode) {
      frames = 0
      last = performance.now()
      menu.hidden = mode !== 'menu'
      get('hud').hidden = mode !== 'play'
      get('released').hidden = mode !== 'free'
      paused = mode==='menu' && !ended
      if (mode==='play') {
        ended = false
        get('title').hidden = false
        get('result').hidden = true
      }
      if (paused) {
        get('title').hidden = true
        get('result').hidden = false
        get('result').querySelector('h2').textContent = 'Paused'
        get('result').querySelector('p').textContent = 'Armed robbery  /  Protect the hostages'
        start.textContent = 'Resume'
        get('restart').hidden = false
        show('home')
      }
      document.activeElement?.blur()
      get('message').textContent = ''
    },
    update(now, player, pickups, state) {
      if (player.playing) {
        const hud = settings.hud
        if (shown.hud!==hud) {
          shown.hud = hud
          get('ammo').hidden = get('unit').hidden = !hud
        }
        if (reticle.hidden!==(!hud || state.aiming)) reticle.hidden = !hud || state.aiming
        if (shown.hp!==state.hp) {
          hp.textContent = shown.hp = state.hp
          get('health').style.setProperty('--hp',state.hp+'%')
        }
        if (shown.rounds!==state.rounds) rounds.textContent = shown.rounds = state.rounds
        if (shown.reserve!==pickups.reserve) reserve.textContent = shown.reserve = pickups.reserve
        if (shown.reload!==!!state.reload) {
          shown.reload = !!state.reload
          weapon.textContent = state.reload ? 'RELOADING' : 'AK-47'
        }
        if (shown.hurt!==state.hurtTime) {
          shown.hurt = state.hurtTime
          damage.style.opacity = state.hurtTime*2
        }
        if (shown.progress!==state.progress) {
          shown.progress = state.progress
          progress.hidden = !state.progress
          progress.firstElementChild.style.transform = 'scaleX('+state.progress+')'
        }
        const text = hud && !state.result ? state.prompt : ''
        if (shown.prompt!==text) prompt.textContent = shown.prompt = text
      }
      frames++
      if (get('debug').hidden || now - last < 400) return
      get('fps').textContent = Math.round(frames * 1000 / (now - last)) + ' FPS  /  ' + get('screen').height + 'p'
      get('position').textContent = 'XYZ  ' + player.feet.toArray().map(v => v.toFixed(2)).join('   ')
      frames = 0
      last = now
    },
  }
}

const samples = []
function makeSample(gun) {
  const count = Math.floor(context.sampleRate*(gun ? .53 : .135))
  const burst = context.createBuffer(1,count,context.sampleRate)
  const wave = burst.getChannelData(0)
  for (let i=0;i<count;i++) {
    const t=i/count
    wave[i]=((Math.random()-.5)+(gun?.31*Math.sin(185*t-102*t*t):0))*Math.exp(-t*6)
  }
  return burst
}

export function playEffect(type) {
  if (type === 'ammo') notify('+30 reserve ammo')
  if (!sound || !context) return
  if (type==='order' && window.speechSynthesis && speechSynthesis.getVoices().some(v=>v.lang.startsWith('en') && v.localService)) {
    const order = new SpeechSynthesisUtterance('Police! Hands up!')
    order.voice = speechSynthesis.getVoices().find(v=>v.lang.startsWith('en') && v.localService)
    order.pitch = .72
    order.rate = 1.25
    speechSynthesis.cancel()
    speechSynthesis.speak(order)
  }
  const tones = { clear: 410 }
  if (tones[type]) beep(tones[type])
  if (!['incoming','fire','reload','ready','cuffs','order','step'].includes(type)) return
  const gun = type === 'incoming' || type === 'fire'
  const burst = samples[gun ? 1 : 0] ??= makeSample(gun)
  const src = context.createBufferSource()
  const filter = context.createBiquadFilter()
  filter.type = gun || type==='step' ? 'lowpass' : 'highpass'
  filter.frequency.value = type==='step' ? 210 : type === 'incoming' ? 920 : 2450
  src.buffer = burst
  src.playbackRate.value = .98 + Math.random()*.04
  src.connect(filter).connect(context.destination)
  src.start()
}
