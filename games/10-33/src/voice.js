const commands=[
  'LAPD! Get on the ground!',
  'Get on the ground now!',
  'LAPD! Get on the ground and put your hands where I can see them!',
]
const get=id=>document.getElementById(id)
const takes=new Map()
let mode='Commands', index=0, playing
function localVoice() {
  const voices=window.speechSynthesis?.getVoices().filter(v=>v.lang.startsWith('en') && v.localService) ?? []
  return voices.find(v=>/David|Mark|George|Alex/i.test(v.name)) ?? voices[0]
}
export function silence() {
  if (playing) { playing.pause(); playing.currentTime=0 }
  window.speechSynthesis?.cancel()
}
export function commandVoice(notify,sound) {
  silence()
  const slot=index++%3
  const human=mode==='Voice-over'
  const line=human ? 'Sir! Drop your weapon, put your hands on your head, and get down on the ground!' : commands[slot]
  notify(line,slot===2 || human ? 4300 : 2650)
  if (!sound) return
  const speak=()=>{
    const voice=localVoice()
    if (!voice || !window.SpeechSynthesisUtterance) return
    const order=new SpeechSynthesisUtterance(line.replace('LAPD','L A P D'))
    order.voice=voice
    order.pitch=.84
    order.rate=1.14
    speechSynthesis.speak(order)
  }
  const audio=human ? get('voice-over') : mode==='System' ? null : takes.get(slot) ?? get('command-'+(slot+1))
  if (!audio) return speak()
  playing=audio
  audio.play().catch(e=>{ if (e.name!=='AbortError') speak() })
}
export function setupVoices(notify,enabled) {
  localVoice()
  const choices=['Commands','System']

  const refresh=()=>{
    get('voiceMode').querySelector('span').textContent=mode
    get('voices').querySelector('span').textContent=mode
    get('voiceImport').querySelector('span').textContent=takes.size+' / 3'
  }
  get('voiceMode').onclick=()=>{
    silence()
    if (get('voice-over') && !choices.includes('Voice-over')) choices.push('Voice-over')
    mode=choices[(choices.indexOf(mode)+1)%choices.length]
    refresh()
  }
  get('voiceImport').onclick=()=>get('voicePicker').click()
  get('voicePicker').onchange=async e=>{
    const files=Array.from(e.target.files)
    e.target.value=''
    let added=0
    for (const file of files) {
      const match=/^command-([123])\.(wav|mp3|ogg)$/i.exec(file.name)
      if (!match) continue
      const slot=Number(match[1])-1
      const url=URL.createObjectURL(file)
      const take=new Audio()
      const ok=await new Promise(resolve=>{
        take.oncanplay=()=>resolve(true)
        take.onerror=()=>resolve(false)
        take.src=url
        take.load()
      })
      if (!ok) { URL.revokeObjectURL(url); continue }
      if (takes.has(slot)) URL.revokeObjectURL(takes.get(slot).src)
      takes.set(slot,take)
      added++
    }
    mode='Commands'
    index=0
    notify(added ? 'Voice takes loaded  /  '+added : 'Use command-1, command-2 or command-3 with a supported audio extension.')
    refresh()
  }
  get('listen').onclick=()=>commandVoice(notify,enabled())
  refresh()
}

// Preload optional local audio with the other assets. The single-file build
// supplies these audio elements directly, so it never requests a URL.
export async function loadVoices() {
  if (get('command-1')) return
  try {
    const r=await fetch('/models/voices.json')
    if (!r.ok || !r.headers.get('Content-Type')?.includes('json')) return
    const clips=await r.json()
    for (const name of ['command-1','command-2','command-3','voice-over']) {
      if (!clips[name]) continue
      const el=new Audio('data:audio/mpeg;base64,'+clips[name])
      el.id=name
      document.body.append(el)
    }
  } catch { /* System speech and captions are available without a pack. */ }
}
