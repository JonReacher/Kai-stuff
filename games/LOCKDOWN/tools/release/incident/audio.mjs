import {readFileSync} from 'node:fs'
import {edit} from '../laptop/edit.mjs'

// Forward is (-sin(yaw), -cos(yaw)). Project onto the listener's right axis.
export function incidentPan(listener, source) {
  const x = source.x-listener.x, z = source.z-listener.z
  return (x*Math.cos(listener.yaw)-z*Math.sin(listener.yaw))/Math.max(1.5,Math.hypot(x,z))
}

export function shotIndoors(session,shooter) {
  if(!session.lot)return true
  return !!session.lot.restaurant&&session.space.indoors(shooter)
}

// Sum gunfire and its reflections before a soft peak limit. This keeps
// overlapping bursts under control without compressing voices or footsteps.
function shotBus(ctx,impulse,effects) {
  const dry=ctx.createGain(),room=ctx.createConvolver(),limit=ctx.createWaveShaper()
  room.buffer=impulse
  room.connect(dry)
  dry.gain.value=.25
  const ceiling=1.33
  limit.curve=Float32Array.from({length:2049},(_,i)=>ceiling*Math.tanh((i/1024-1)*4/ceiling))
  limit.oversample='2x'
  dry.connect(limit).connect(effects)
  return {dry,room}
}

// One decoded buffer, with silent gaps between clips. Play each transient
// and its natural decay intact, without the synth's pitch or volume sweeps.
function weaponSample(sound,key,level,rate,pan,cutoff,send,delay=0,shot=false) {
  const ctx=sound.ctx
  if(!ctx||!sound.enabled)return
  if(!sound.weapons){
    // Keep a percussive fallback if the browser couldn't decode the bank.
    sound.sound('noise',level,cutoff,shot?380:1600,shot?.54:.14,pan,delay,send,.0006,shot?.018:.003,shot)
    return
  }
  const [offset,duration]=weaponClips[key]
  const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter()
  const gain=ctx.createGain(),stereo=ctx.createStereoPanner(),room=ctx.createGain()
  source.buffer=sound.weapons
  source.playbackRate.value=rate
  filter.type='lowpass'
  filter.frequency.value=Math.min(cutoff,ctx.sampleRate*.48)
  filter.Q.value=-3
  gain.gain.value=level
  stereo.pan.value=pan
  room.gain.value=send
  source.connect(filter).connect(gain).connect(stereo)
  stereo.connect(shot?sound.shots.dry:sound.buses.effectLevel)
  stereo.connect(room).connect(shot?sound.shots.room:sound.echo)
  sound.voices.add(source)
  source.onended=()=>{
    source.onended=null
    sound.voices.delete(source)
    for(const node of [source,filter,gain,stereo,room])node.disconnect()
  }
  const start=ctx.currentTime+delay
  source.start(start,offset)
  source.stop(start+duration/rate)
}

export function gunshot(sound,range=0,pan=0,inside=true,barrel,listenerInside=inside,id='g17') {
  let clip='pistol',pitch=1
  switch(id){
    case 'g19': pitch=1.06;break
    case 'fn509': pitch=.96;break
    case 'custom9': pitch=1.03;break
    case 'mac10': pitch=1.09;break
    case 'usp': case 'usp_v2': pitch=.93;break
    case 'revolver': clip='heavy';pitch=1.14;break
    case 'm1911': clip='heavy';break
    case 'deagle': clip='heavy';pitch=.83;break
    case 'akm': case 'ak74': case 'scar': clip='rifle';pitch=.91;break
    case 'ar15': case 'm4a1': case 'aug': case 'xm8': clip='rifle';break
    case 'benelli': case 'm1897': clip='shotgun';pitch=.93;break
  }
  const rate=pitch*(.976+Math.random()*.048)
  const distance=1/(1+range*.075)
  // Match the shorter pistol and rifle reports to the heavier samples.
  let level=clip==='pistol'?4.35:clip==='rifle'?3.9:3.4,cutoff=16500
  switch(barrel){
    case 'comp': level*=1.16;cutoff=20000;break
    case 'shortcan': level=.52;cutoff=4800;break
    case 'longcan': level=.32;cutoff=2100;break
    case 'shroud': level=.38;cutoff=3100;break
  }
  // Early reflections belong to the firing position. Across a window,
  // the longer reverb still follows the listener's surroundings.
  const gain=level*distance,room=listenerInside?.42:.045
  sound.weapon(clip,gain,rate,pan,cutoff*distance,room,0,true)
  if(inside){
    sound.weapon(clip,gain*.31,rate*.97,-pan*.6,cutoff*.39*distance,room,.032,true)
    sound.weapon(clip,gain*.16,rate*.93,pan*.4,cutoff*.19*distance,room,.083,true)
  }else{
    sound.weapon(clip,gain*.085,rate*.95,-pan*.4,cutoff*.22*distance,.04,.17,true)
  }
}

// Cross cue points on the simulation clock. Pauses, interrupted reloads
// and individual shell feeds therefore need no timers or queued sounds.
export function reloadSounds(sound,id,total,remaining,dt,empty,range=0,pan=0) {
  if(range>=16)return
  function cue(at,key,level,rate=1){
    const timeLeft=total*(1-at)
    if(remaining<=timeLeft||remaining-dt>timeLeft)return
    sound.weapon(key,level*(1-range/16),rate*(.98+Math.random()*.04),pan,14500/(1+range*.11),.1)
  }
  switch(id){
    case 'benelli':
      cue(.46,empty?'shell2':'shell',.8)
      break
    case 'm1897':
      cue(.12,'shell',.72)
      cue(.41,'shell2',.72)
      cue(.73,'slide',.68,.92)
      break
    case 'revolver':
      cue(.07,'open',.86)
      cue(.41,'brass',.83)
      cue(.81,'close',.79)
      break
    case 'ar15': case 'ak74': case 'akm': case 'm4a1': case 'aug': case 'scar': case 'xm8':
      cue(.1,'rifleOut',.64)
      cue(.56,'rifleIn',.82)
      if(empty)cue(.82,'bolt',.85,.92)
      break
    default:
      cue(.07,'magOut',.75)
      cue(.63,'magIn',.78)
      if(empty)cue(.78,'slide',.8,1.2)
  }
}

// A shell can send several pellets past the ear at once. The simulation
// calls this once per trigger pull with the closest unobstructed pass.
export function incomingSound(session,pass,hit) {
  if(!pass&&!hit)return
  const {p,sound,timer}=session
  if(pass&&!hit){
    const level=1-pass.distance/2
    const side=pass.pan
    sound.sound('noise',.63*level,14300,2400,.083,side,.012,.08)
    sound.sound('whiz',.96*level,5100,480,.245,side,.018,.04)
    sound.sound('sine',.079*level,2150,340,.19,side,.021,.02)
  }
  // Two close rounds constitute suppression. A quiet, slowly fading tone
  // cannot stack with itself, even under sustained automatic fire.
  if(timer-p.lastIncoming<.85&&timer>=(p.ringUntil??0)){
    sound.sound('sine',.024,3260,3130,1.45,0,.045,0,.07,.23)
    p.ringUntil=timer+1.55
  }
  p.lastIncoming=timer
}

export function incidentFootfall(sound, surface, gain, pan) {
  // The asset pack has only four Stone clips. Use the clips that actually
  // decoded, even if a browser failed to load one in the middle of a set.
  const choices = sound.steps?.[surface]
  if (!choices?.length) return sound.sound('noise',gain*.24,720,155,.12,pan)
  let index = Math.floor(Math.random()*choices.length)
  if (choices[index] === sound.lastContact) index = (index+1)%choices.length
  sound.lastContact = choices[index]
  sound.sound(sound.lastContact,gain,7500,1100,.88,pan)
}

export function incidentStride(p, x, z, sprint) {
  const distance = Math.hypot(p.x-x,p.z-z)
  if (!distance) return false
  p.stride = (p.stride ?? 0) + distance*(sprint ? 2.77 : 3.76)
  if (p.stride < Math.PI) return false
  p.stride %= Math.PI
  return true
}

function incidentStep(s, actor, dt, suspect = false) {
  const p = s.p
  const moved = Math.hypot(actor.x-(actor.stepX ?? actor.x),actor.z-(actor.stepZ ?? actor.z))
  actor.stepX = actor.x
  actor.stepZ = actor.z
  if (moved < dt*.16 || actor.state === 'down' || actor.state === 'safe') return
  // Distance, not wall time, drives contacts. Don't play steps for a blocked actor.
  actor.foot = (actor.foot ?? .35) - moved
  if (actor.foot > 0) return
  actor.foot = actor.speed > 3.4 ? 1.1 : .87
  const range = Math.hypot(p.x-actor.x,p.z-actor.z,p.y-actor.y)
  if (range >= (suspect ? 13 : 9)) return
  const surface = actor.y>0 && actor.y<Oe ? 'Stairs' : actor.y>=Oe ? 'Metal' : Math.abs(actor.x)>15.6 ? 'Wood' : 'Stone'
  const clear = s.space.clear(p,actor,p.head,1)
  const gain = (suspect ? .29 : .19)*(1-range/(suspect ? 14 : 10))*(clear?1:.38)
  s.sound.step(surface,gain,incidentPan(p,actor))
}

function incidentVoice(key, pan=0) {
  const ctx = this.ctx
  if (!ctx || !this.enabled || !this.dialogue) return
  if (key === 'okay') {
    key += De.enemy?.gender === 'f' ? 'F' : 'M'
    pan = incidentPan(De.p,De.enemy)
  }
  const [offset, duration] = incidentLines[key]
  const pa = key === 'pa'
  const bus = pa ? 'announcement' : 'speaker'
  const now = ctx.currentTime
  const last = this[bus]
  if (last) {
    last.gain.gain.setTargetAtTime(0,now,.009)
    last.source.stop(now+.035)
  }
  const source = ctx.createBufferSource(), gain = ctx.createGain()
  source.buffer = this.dialogue
  const stereo = ctx.createStereoPanner(), tone = ctx.createBiquadFilter()
  tone.type = 'lowpass'
  tone.frequency.value = pa ? 2900 : 10800
  stereo.pan.value = pan*.78
  const level = pa ? .41 : key === 'drop' ? 1.2 : 1
  gain.gain.setValueAtTime(0,now)
  gain.gain.linearRampToValueAtTime(level,now+.012)
  gain.gain.setValueAtTime(level,now+duration-.035)
  gain.gain.linearRampToValueAtTime(0,now+duration)
  const send = ctx.createGain()
  send.gain.value = pa ? .56 : .12
  source.connect(tone).connect(gain).connect(stereo).connect(this.buses.voiceLevel)
  stereo.connect(send).connect(this.voiceRoom)
  if (!pa && this.announcement) {
    const paGain = this.announcement.gain.gain
    paGain.cancelScheduledValues(now)
    paGain.setTargetAtTime(.08,now,.02)
    paGain.setTargetAtTime(.41,now+duration,.12)
  }
  this[bus] = {source,gain}
  this.voices.add(source)
  source.onended = () => {
    source.onended = null
    if (this[bus]?.source === source) this[bus] = null
    this.voices.delete(source)
    for (const node of [source,gain,stereo,tone,send]) node.disconnect()
  }
  source.start(now,offset,duration)
}

function incidentMix(sound) {
  if (!sound.buses) return
  for (const [key,node] of Object.entries(sound.buses))
    node.gain.setTargetAtTime(It[key]/100,sound.ctx.currentTime,.018)
}

export function patchAudio(source) {
  const {replace,block,finish}=edit(source)
  const clips=JSON.parse(readFileSync(new URL('dialogue.json',import.meta.url)))
  const weapons=readFileSync(new URL('weapons.wav',import.meta.url),'base64')
  const weaponClips=JSON.parse(readFileSync(new URL('weapons.json',import.meta.url)))
  const mp3=readFileSync(new URL('dialogue.mp3',import.meta.url),'base64')
  replace('class j0{constructor()', [
    incidentPan, shotIndoors, shotBus, weaponSample, gunshot, reloadSounds, incomingSound, incidentFootfall, incidentStride, incidentStep, incidentVoice, incidentMix,
    'const weaponClips = '+JSON.stringify(weaponClips)+';',
    'const incidentLines = '+JSON.stringify(clips)+';',
    'class j0{weapon(...args){weaponSample(this,...args)}say(key,pan){incidentVoice.call(this,key,pan)}constructor()'
  ].join('\n'))
  replace('this.master.connect(e.destination),this.echo=e.createConvolver();',
    `this.master.connect(e.destination);
    this.buses = {voiceLevel:e.createGain(),effectLevel:e.createGain(),ambientLevel:e.createGain()}
    for(const node of Object.values(this.buses))node.connect(this.master)
    this.echo=e.createConvolver();this.voiceRoom=e.createConvolver();`)
  replace('this.echo.buffer=t,this.echo.connect(this.master)',
    'this.shots=shotBus(e,t,this.buses.effectLevel),this.voiceRoom.buffer=t,this.voiceRoom.connect(this.buses.voiceLevel),this.echo.buffer=t,this.echo.connect(this.buses.effectLevel)')
  replace('i.connect(s).connect(r).connect(this.master)','i.connect(s).connect(r).connect(this.buses.ambientLevel)')
  replace('async decode(){await Promise.all(Object.entries(uh)',`async decode(){
    try {
      const data=Uint8Array.from(atob("${weapons}"), c=>c.charCodeAt(0))
      this.weapons=await this.ctx.decodeAudioData(data.buffer)
    } catch { /* weaponSample falls back to filtered noise. */ }
    try {
      const bytes=Uint8Array.from(atob("${mp3}"), c=>c.charCodeAt(0))
      this.dialogue=await this.ctx.decodeAudioData(bytes.buffer)
    } catch { /* Keep captions and effects on browsers without MP3 decoding. */ }
    await Promise.all(Object.entries(uh)`)
  replace('}catch{}}))}reset(){for(const e of this.voices)', `}catch{}}))
    this.steps={}
    for(const surface of ['Stone','Stairs','Wood','Metal'])
      this.steps[surface]=Object.keys(this.buffers).filter(name=>name.startsWith(surface)).sort()
    }reset(){for(const e of this.voices)`)
  block('step(e,t,n=0){const i=e+', 'shot(e=0,t=0){', 'step(e,t,n=0){incidentFootfall(this,e,t,n)}')
  block('shot(e=0,t=0){','click(e=0){','shot(...args){gunshot(this,...args)}')
  replace('sound(e,t,n,i,s,r=0,o=0,l=.11){','sound(e,t,n,i,s,r=0,o=0,l=.11,attack=.007,hold=0,shot=false){')
  replace('h=e==="noise",f=this.buffers[e]','h=e==="noise"||e==="whiz",f=this.buffers[e]')
  replace('p.type="lowpass",d.connect(p)', 'p.type=e==="whiz"?"bandpass":"lowpass",d.connect(p)')
  replace('g.gain.linearRampToValueAtTime(t,c+.007),','g.gain.linearRampToValueAtTime(t,c+attack),hold&&g.gain.setValueAtTime(t,c+attack+hold),')
  replace('n.loading=Math.max(0,n.loading-e)',
    'reloadSounds(this.sound,playerKit.gun.id,playerKit.reload,n.loading,e,!n.mag),n.loading=Math.max(0,n.loading-e)')
  replace('t.reloadTime=Math.max(0,t.reloadTime-e)',
    't.reloadTime>0&&reloadSounds(this.sound,t.gunId,sa[t.gunId].reload,t.reloadTime,e,true,s,incidentPan(n,t)),t.reloadTime=Math.max(0,t.reloadTime-e)')
  // Keep the camera and movement unchanged. Trigger audio after collisions.
  replace('m=this.p.step;for(let E=0;E<g;E++)this.space.move', 'stepX=n.x,stepZ=n.z;for(let E=0;E<g;E++)this.space.move')
  replace('Math.floor(m/Math.PI)!==Math.floor(n.step/Math.PI)&&this.sound.step',
    'incidentStride(n,stepX,stepZ,c)&&this.sound.step')
  replace('set(e){this.enabled=e,this.ctx&&this.master','set(e){incidentMix(this);this.enabled=e,this.ctx&&this.master')
  replace('m.connect(this.master),m.connect(u).connect(this.echo)',
    'm.connect(shot?this.shots.dry:this.radioTone?this.buses.voiceLevel:this.buses.effectLevel),m.connect(u).connect(shot?this.shots.room:this.radioTone?this.voiceRoom:this.echo)')
  replace('radio(){this.sound("noise",.09','radio(){this.radioTone=true;this.sound("noise",.09')
  replace('this.sound("sine",.06,890,889,.14,0,.14)','this.sound("sine",.06,890,889,.14,0,.14);this.radioTone=false')
  replace('sound:!0,difficulty:"Tactical"','sound:!0,voiceLevel:100,effectLevel:84,ambientLevel:80,difficulty:"Tactical"')
  replace('case"sound":return ce("sound",u.sound);',
    `case"sound":return ce("sound",u.sound)+pe("voiceLevel",C("Voices & radio","Voces y radio"),0,100)+pe("effectLevel",C("Effects","Efectos"),0,100)+pe("ambientLevel",C("Ambience","Ambiente"),0,100);`)
  block('if(n.foot-=e,n.foot<=0){','}}seekCover(e){','incidentStep(this,n,e)')
  replace('this.sandbox?.update(this),this.civilians(e);',
    'this.sandbox?.update(this),this.civilians(e);if(this.enemy?.root.visible)incidentStep(this,this.enemy,e,true);')
  replace('this.lastRadio=1.6;let r=0;', 'this.lastRadio=1.6;this.sound.say("move");let r=0;')
  return finish()
}
