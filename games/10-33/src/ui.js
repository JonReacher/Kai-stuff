import { cases } from './cases.js'
import { setupVoices, commandVoice, silence } from './voice.js'
import { enableSheets } from './models/textures.js'
import { drawLogo } from './logo.js'
import { modelURLs } from './config.js'

const get = id => document.getElementById(id)
let messageTimer
export function notify(text,ms=3000) {
  clearTimeout(messageTimer)
  get('message').textContent = text
  messageTimer = setTimeout(() => { get('message').textContent = '' }, ms)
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

export const settings = { sensitivity: 1, hud: true, quality: 'High', limit:true, torch:false, initialLight:false, single:false }
export function setupMenu() {
  for (const id of Object.keys(modelURLs)) {
    const item = document.createElement('div')
    item.id = 'asset-' + id
    item.textContent = id + ' • loading…'
    get('assets').append(item)
  }
  const menu = get('menu'), start = get('start')
  let page = 'home', chosen, onStart, ended = false, paused = false
  let current=0, selected=0, prepare
  let cleared=[]
  try { cleared=JSON.parse(localStorage.getItem('10-33.records')||'[]') } catch {}
  if (!Array.isArray(cleared)) cleared=[]
  const list=cases.slice(0,7).map((mission,i)=>{
    const el=document.createElement('button')
    el.textContent='0'+(i+1)+'   /   '+mission.name
    el.append(document.createElement('span'))
    el.onclick=()=>brief(i)
    get('caseList').append(el)
    return el
  })
  function files(){
    list.forEach((el,i)=>{el.lastChild.textContent=cleared[i] ? 'CLEARED' : cases[i].date.split(' ')[0]+' '+cases[i].date.split(' ')[1]})
    show('cases')
    choose(list[current]??list[0])
  }
  function brief(i){
    selected=i
    const c=cases[i]
    get('when').textContent=c.date+'   /   1997'
    get('where').textContent=c.address
    get('callName').textContent=c.name
    get('story').textContent=c.brief
    get('lead').textContent=cleared[i] ? c.lead : 'Resolve every threat and secure each civilian.'
    get('deploy').disabled=!onStart
    show('briefing')
    prepare?.(i)
  }
  setupVoices(notify,()=>sound)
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
    const title= id==='briefing'?selected:current
    get('location').textContent=cases[title].address+'   /   '+cases[title].date+'   /   1997'
    for (const name of ['home','help','prefs','cases','briefing','voicePage','gear']) get(name).hidden = name!==id
    page = id
    choose(buttons()[0])
    document.activeElement?.blur()
  }
  for (const el of menu.querySelectorAll('button')) {
    el.onmouseenter = el.onfocus = () => { if (!el.disabled) choose(el) }
    el.addEventListener('click',()=>beep(410))
  }
  get('files').onclick=files
  get('next').onclick=()=>brief(current+1)
  get('equipment').onclick=()=>{ refresh(); show('gear') }
  get('trigger').onclick=()=>{ settings.single=!settings.single; refresh() }
  get('light').onclick=()=>{ settings.initialLight=!settings.initialLight; refresh() }
  get('training').onclick=()=>brief(7)
  get('deploy').onclick=()=>{
    if (!onStart) return
    current=selected
    onStart(true,current)
  }
  get('listBack').onclick=()=>selected===7?show('home'):files()
  get('voices').onclick=()=>show('voicePage')
  get('voiceBack').onclick=()=>{silence();show('prefs')}
  get('controls').onclick = () => show('help')
  get('settings').onclick = () => show('prefs')
  for (const el of menu.querySelectorAll('.return')) el.onclick = () => show('home')
  function value(id,text) { get(id).querySelector('span').textContent = text }
  function refresh() {
    value('sense', Math.round(settings.sensitivity*100)+'%')
    value('quality',settings.quality)
    value('limit',settings.limit?'30 FPS':'Off')
    value('trigger',settings.single?'Single':'Automatic')
    value('light',settings.initialLight?'On':'Off')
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
  get('limit').onclick=()=>{ settings.limit=!settings.limit; refresh() }
  get('audio').onclick = () => { sound=!sound; if(!sound) silence(); refresh() }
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
    if (e.code==='F3') { if (!e.repeat) get('inspect').click(); e.preventDefault(); return }
    if (e.code==='Backquote' && paused) {
      e.preventDefault()
      e.stopPropagation()
      if (!e.repeat) start.click()
      return
    }
    if (menu.hidden || e.repeat) return
    const list = buttons()
    if (e.key==='Escape') {
      if (page!=='home') show('home')
      silence()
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
    ready(fn,build) {
      prepare=build
      if (page==='briefing') {get('deploy').disabled=false; prepare(selected); choose(get('deploy'))}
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
      const pass=s.result==='Scene secure'
      get('next').hidden=!pass || current>=6
      if (pass) {
        cleared[current]=true
        try { localStorage.setItem('10-33.records',JSON.stringify(cleared)) } catch {}
      }
      get('result').querySelector('h2').textContent = s.result
      get('result').querySelector('p').textContent =
        `Arrests ${s.arrests}   /   Safe ${s.safe}   /   Shots ${s.shots}\nWeapons ${s.evidence}   /   Reports ${s.reports}   /   ${Math.round(s.time)}s`+(pass?'\n'+cases[current].lead:'')
      get('result').hidden = false
      get('title').hidden = get('restart').hidden = true
      start.textContent = 'Replay call'
      show('home')
    },
    setPlaying(mode) {
      silence()
      frames = 0
      last = performance.now()
      menu.hidden = mode !== 'menu'
      get('hud').hidden = mode !== 'play'
      get('released').hidden = mode !== 'free'
      paused = mode==='menu' && !ended
      if (mode==='play') {
        get('next').hidden=true
        ended = false
        get('title').hidden = false
        get('result').hidden = true
      }
      if (paused) {
        get('title').hidden = true
        get('result').hidden = false
        get('result').querySelector('h2').textContent = 'Paused'
        get('result').querySelector('p').textContent = cases[current].name+'  /  '+cases[current].address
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
      silence()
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
  if (type==='order') return commandVoice(notify,sound)
  if (type==='ammo') notify('+30 reserve ammo')
  if (type==='evidence') notify('Weapon logged')
  if (type==='report') notify('Dispatch  /  Medical requested')
  if (!sound || !context) return
  const tones = { clear:410, report:620, evidence:310, radio:890 }
  if (tones[type]) beep(tones[type])
  if (type==='bell') {
    const osc=context.createOscillator(), gain=context.createGain()
    osc.frequency.value=310
    const t=context.currentTime
    gain.gain.setValueAtTime(.15,t)
    gain.gain.exponentialRampToValueAtTime(.0001,t+2.3)
    osc.connect(gain).connect(context.destination)
    osc.start(t); osc.stop(t+2.3)
    return
  }
  if (!['incoming','fire','reload','ready','cuffs','step','door','glass','radio'].includes(type)) return
  const gun = type === 'incoming' || type === 'fire'
  const burst = samples[gun ? 1 : 0] ??= makeSample(gun)
  const src = context.createBufferSource()
  const filter = context.createBiquadFilter()
  filter.type = gun || type==='step' ? 'lowpass' : 'highpass'
  filter.frequency.value = type==='step' ? 210 : type === 'incoming' ? 920 : 2450
  src.buffer = burst
  src.playbackRate.value = (type==='door'?.52:type==='glass'?.37:.98) + Math.random()*.04
  src.connect(filter).connect(context.destination)
  src.start()
}
