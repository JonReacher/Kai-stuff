import {zipSync} from 'fflate'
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

// Reverb generation and take selection must not consume the simulation's
// random stream. Even a muted game can initialize the audio context.
function audioRandom() {
  const seed=audioRandom.seed??0x61c88647
  audioRandom.seed=(Math.imul(seed,1664525)+1013904223)>>>0
  return audioRandom.seed/4294967296
}

export function nextTake(owner,key,count) {
  // Draw from the other takes. A different actor or surface shouldn't
  // change the order under the player's own feet.
  const last=owner.lastTake??={}
  let i=Math.floor(audioRandom()*(key in last?count-1:count))
  if(key in last&&i>=last[key])i++
  last[key]=i
  return i?key+(i+1):key
}

export function gunshot(sound,range=0,pan=0,inside=true,barrel,listenerInside=inside,id='g17') {
  let family='pistol',pitch=1
  switch(id){
    case 'g19': pitch=1.06;break
    case 'fn509': pitch=.96;break
    case 'custom9': pitch=1.03;break
    case 'mp7': case 'mac10': pitch=1.09;break
    case 'usp': case 'usp_v2': pitch=.93;break
    case 'revolver': family='heavy';pitch=1.14;break
    case 'm1911': family='heavy';break
    case 'deagle': family='heavy';pitch=.83;break
    case 'akm': case 'ak74': case 'scar': family='rifle';pitch=.91;break
    case 'ar15': case 'm4a1': case 'aug': case 'xm8': family='rifle';break
    case 'benelli': case 'm1897': family='shotgun';pitch=.93;break
  }
  const rate=pitch*(.982+audioRandom()*.036)
  // Suppressed takes retain the crack and moving parts. Reduce the muzzle
  // report and reflected energy without burying either under the reload.
  let level=2.16,cutoff=17500
  switch(barrel){
    case 'comp': level*=1.08;cutoff=20000;break
    case 'shortcan': level=1.31;cutoff=14900;break
    case 'longcan': level=1.05;cutoff=10800;break
    case 'shroud': level=1.17;cutoff=12700;break
  }
  const suppressed=barrel==='shortcan'||barrel==='longcan'||barrel==='shroud'
  const clip=suppressed?nextTake(sound,family+'Can',2):nextTake(sound,family,3)
  const gain=level/(1+range*.068)
  const top=1800+(cutoff-1800)/(1+range*.063)
  const room=(listenerInside?(sound.smallRoom?.22:.34):.025)*(suppressed?.69:1)
  // One take per trigger pull, including the quieter, darker wall returns.
  // Early returns follow the source, late reflections follow the listener.
  const delay=range/343
  sound.weapon(clip,gain,rate,pan,top,room,delay)
  if(inside){
    const first=sound.smallRoom?.011:.024
    sound.weapon(clip,gain*.145,rate,-pan*.5-.28,top*.43,0,delay+first)
    sound.weapon(clip,gain*.081,rate,pan*.36+.29,top*.26,0,delay+first*2.13)
  }else{
    sound.weapon(clip,gain*.043,rate,-pan*.34,top*.31,0,delay+.139)
  }
  if(!range&&id!=='revolver')sound.casing(0,.48,id==='benelli',.51+audioRandom()*.09)
}

// Cross cue points on the simulation clock. Pauses, interrupted reloads
// and individual shell feeds therefore need no timers or queued sounds.
export function reloadSounds(sound,id,total,remaining,dt,empty,range=0,pan=0) {
  if(range>=16)return
  function cue(at,key,level,rate=1){
    const timeLeft=total*(1-at)
    if(remaining<=timeLeft||remaining-dt>timeLeft)return
    sound.weapon(key,level*.64*(1-range/16),rate*(.98+audioRandom()*.04),pan,14500/(1+range*.11))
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

// The closest unobstructed pass is already selected once per volley.
export function incomingSound(session,pass,hit) {
  if(!pass&&!hit)return
  const {p,sound,timer}=session
  if(pass&&!hit){
    sound.weapon(nextTake(sound,'pass',2),.74*(1-pass.distance/2),1.12,pass.pan,16000,.04)
  }
  if(timer-p.lastIncoming<.85&&timer>=(p.ringUntil??0)){
    sound.ring()
    p.ringUntil=timer+1.55
  }
  p.lastIncoming=timer
}

export function footSurface(s,actor,upper=5.6) {
  if(s.barricade?.gym){
    const {l,r,t,b}=s.space.rooms[0]
    return actor.x>l&&actor.x<r&&actor.z>t&&actor.z<b?'wood':'tile'
  }
  if(s.barricade?.house)return actor.y<-.5?'pavement':'wood'
  if(s.lot)return shotIndoors(s,actor)?'tile':'pavement'
  if(actor.y>0&&actor.y<upper)return 'metal'
  return Math.abs(actor.x)>15.6?'wood':'tile'
}

export function incidentFootfall(sound,actor,surface,level,pan,fast,clear=true) {
  const clip=nextTake(actor,surface,surface==='tile'?6:5)
  const rate=(fast?1.065:1)*(.96+audioRandom()*.08)
  const top=clear?12900:1550
  const send=sound.inside?(clear?.13:.24):.018
  sound.weapon(clip,level*(fast?.78:1),rate,pan,top,send)
  if(fast)sound.weapon(nextTake(actor,'run',5),level*.57,rate,pan,top,send,.009)
}

export function incidentStride(p,x,z,sprint,slow=false) {
  const distance=Math.hypot(p.x-x,p.z-z)
  if(!distance)return false
  // Integrate actual travel after collision resolution. Start partway
  // into a stride so a short first movement still plants a foot.
  p.stride=(p.stride??.64)+distance/(slow?.84:sprint?1.65:1.25)
  if(p.stride<1)return false
  p.stride%=1
  return true
}

function playerSteps(s,x,z,sprint,slow) {
  const {sound,p}=s
  const court=s.barricade?.gym&&footSurface(s,p)==='wood'
  sound.environment(shotIndoors(s,p),!!s.lot?.restaurant&&!court)
  if(p.downed||!incidentStride(p,x,z,sprint,slow))return
  p.leftFoot=!p.leftFoot
  incidentFootfall(sound,p,footSurface(s,p,Oe),slow?.117:sprint?.405:.259,p.leftFoot?-.09:.09,sprint)
}

function incidentStep(s,actor,dt,suspect=false) {
  const p=s.p
  const moved=Math.hypot(actor.x-(actor.stepX??actor.x),actor.z-(actor.stepZ??actor.z))
  actor.stepX=actor.x
  actor.stepZ=actor.z
  if(moved<=dt*.16||actor.state==='down'||actor.state==='safe'||actor.ragdoll)return
  const fast=actor.speed>3.4
  actor.foot=(actor.foot??.35)-moved
  if(actor.foot>0)return
  actor.foot=fast?1.36:actor.speed>2?1.1:.78
  const range=Math.hypot(p.x-actor.x,p.z-actor.z,p.y-actor.y)
  const radius=suspect?15:9
  if(range>=radius)return
  const clear=s.space.clear(p,actor,p.head,1)
  const gain=(suspect?.28:.132)*(1-range/radius)*(clear?1:.48)
  incidentFootfall(s.sound,actor,footSurface(s,actor,Oe),gain,incidentPan(p,actor),fast,clear)
}

// Diffuse reflections start after the direct sound. Damping high frequencies
// in the tail keeps a burst from becoming a wash of white noise.
function roomReturn(ctx,bus,seconds) {
  const reverb=ctx.createConvolver()
  const impulse=ctx.createBuffer(2,Math.ceil(ctx.sampleRate*seconds),ctx.sampleRate)
  for(let ch=0;ch<2;ch++){
    const data=impulse.getChannelData(ch)
    let wall=0,energy=0
    for(let i=Math.round(ctx.sampleRate*.018);i<data.length;i++){
      wall+=.53*(audioRandom()*2-1-wall)
      data[i]=wall*Math.exp(-6*i/data.length)
      energy+=data[i]**2
    }
    const scale=.72/Math.sqrt(energy)
    for(let i=0;i<data.length;i++)data[i]*=scale
  }
  reverb.normalize=false
  reverb.buffer=impulse
  reverb.connect(bus)
  return reverb
}

// Unity gain until peaks approach the ceiling. Apply this once after the
// sliders, so simultaneous shots, dialogue and steps share the headroom.
export function peakCurve() {
  return Float32Array.from({length:4097},(_,i)=>{
    const x=(i/2048-1)*4
    return Math.abs(x)<.65?x:Math.sign(x)*(.65+.28*Math.tanh((Math.abs(x)-.65)/.28))
  })
}

class IncidentAudio {
  constructor(){
    this.enabled=true
    this.voices=new Set()
  }

  start(){
    if(!this.ctx){
      const ctx=this.ctx=new AudioContext()
      this.master=ctx.createGain()
      const limit=ctx.createWaveShaper()
      limit.curve=peakCurve()
      limit.oversample='2x'
      this.master.connect(limit).connect(ctx.destination)
      this.buses={voiceLevel:ctx.createGain(),effectLevel:ctx.createGain(),ambientLevel:ctx.createGain()}
      for(const node of Object.values(this.buses))node.connect(this.master)
      this.echo=roomReturn(ctx,this.buses.effectLevel,1.35)
      this.shortEcho=roomReturn(ctx,this.buses.effectLevel,.54)
      this.voiceRoom=roomReturn(ctx,this.buses.voiceLevel,1.06)
      this.set(this.enabled)
    }
    this.ctx.resume()
  }

  set(on){
    this.enabled=on
    if(!this.ctx)return
    const now=this.ctx.currentTime
    for(const [key,node] of Object.entries(this.buses))
      node.gain.setTargetAtTime(It[key]/100,now,.018)
    // The waveshaper's input spans +/-4 in mix units.
    this.master.gain.setTargetAtTime(on?.68/4:0,now,.012)
  }

  async decode(){
    const bytes=data=>Uint8Array.fromBase64?Uint8Array.fromBase64(data):Uint8Array.from(atob(data),c=>c.charCodeAt(0))
    // The release tests pin the bank to canonical mono PCM16 WAV. Copy at
    // its native rate so effects work even without a browser media decoder.
    const pcm=unpackEffects(_0(bytes(effectData)).delta)
    const bank=this.bank=this.ctx.createBuffer(1,(pcm.byteLength-44)/2,pcm.getUint32(24,true))
    const samples=bank.getChannelData(0)
    for(let i=0;i<samples.length;i++)samples[i]=pcm.getInt16(44+i*2,true)/32768
    this.dialogue=await this.ctx.decodeAudioData(bytes(voiceData).buffer).catch(()=>null)
    this.ambience={}
    for(const key of ['hall','street']){
      const [start,length]=weaponClips[key]
      const src=this.ctx.createBufferSource(),gain=this.ctx.createGain()
      src.buffer=bank
      src.loop=true
      src.loopStart=start
      src.loopEnd=start+length
      gain.gain.value=0
      src.connect(gain).connect(this.buses.ambientLevel)
      src.start(0,start)
      this.ambience[key]=gain.gain
    }
  }

  environment(inside,small){
    this.smallRoom=small
    if(this.inside===inside||!this.ambience)return
    this.inside=inside
    const now=this.ctx.currentTime
    this.ambience.hall.setTargetAtTime(inside?.047:0,now,.21)
    this.ambience.street.setTargetAtTime(inside?0:.086,now,.21)
  }

  track(source,...nodes){
    this.voices.add(source)
    source.onended=()=>{
      source.onended=null
      this.voices.delete(source)
      source.disconnect()
      for(const node of nodes)node.disconnect()
      if(this.announcement?.source===source)this.announcement=null
      if(this.speaker?.source===source)this.speaker=null
    }
  }

  reset(){
    for(const source of this.voices){
      source.stop()
      source.onended()
    }
    this.inside=undefined
    if(this.ambience)for(const gain of Object.values(this.ambience))
      gain.setTargetAtTime(0,this.ctx.currentTime,.06)
  }

  // Start and stop in buffer seconds, independent of pitch. No synthesized
  // attack or low-pass sweep over the heel strike or weapon transient.
  weapon(key,level,rate=1,pan=0,cutoff=16500,send=this.inside?.095:.012,delay=0){
    if(!this.enabled||!this.bank)return
    const ctx=this.ctx
    const [offset,duration]=weaponClips[key]
    const src=ctx.createBufferSource(),tone=ctx.createBiquadFilter()
    const gain=ctx.createGain(),stereo=ctx.createStereoPanner()
    src.buffer=this.bank
    src.playbackRate.value=rate
    tone.frequency.value=Math.min(cutoff,ctx.sampleRate*.48)
    tone.Q.value=-3
    gain.gain.value=level
    stereo.pan.value=pan
    src.connect(tone).connect(gain).connect(stereo)
    stereo.connect(key==='radio'?this.buses.voiceLevel:this.buses.effectLevel)
    if(send){
      const wet=ctx.createGain()
      wet.gain.value=send
      stereo.connect(wet).connect(this.smallRoom?this.shortEcho:this.echo)
      this.track(src,tone,gain,stereo,wet)
    }else this.track(src,tone,gain,stereo)
    src.start(ctx.currentTime+delay,offset,duration)
  }

  shot(...args){gunshot(this,...args)}
  click(){this.weapon('click',.33,.94+audioRandom()*.1)}
  radio(){this.weapon('radio',.25,1,0,3800,0)}
  door(key){this.weapon(key,key==='latch'?.38:.56,.92+audioRandom()*.11)}

  casing(range,pan,shell,delay=0){
    if(range>10)return
    const level=(shell?.053:.078)/(1+range*.45)
    this.weapon(nextTake(this,'case',3),level,(shell?.66:1)*(.93+audioRandom()*.14),pan,shell?3200:9100,.07,delay)
  }

  impact(range,pan){
    if(range>48)return
    this.weapon(nextTake(this,'impact',2),.53/(1+range*.072),.89+audioRandom()*.17,pan,
      14900/(1+range*.044),this.inside?.17:.02,range/343+range/550)
  }

  ring(){
    if(!this.enabled||!this.ctx)return
    const ctx=this.ctx,src=ctx.createOscillator(),gain=ctx.createGain(),now=ctx.currentTime
    src.frequency.value=3170
    gain.gain.setValueAtTime(0,now)
    gain.gain.linearRampToValueAtTime(.011,now+.09)
    gain.gain.exponentialRampToValueAtTime(.0001,now+1.34)
    src.connect(gain).connect(this.buses.effectLevel)
    this.track(src,gain)
    src.start(now)
    src.stop(now+1.35)
  }

  say(key,pan=0){
    const ctx=this.ctx
    if(!this.enabled||!this.dialogue)return
    if(key==='okay'){
      key+=De.enemy?.gender==='f'?'F':'M'
      pan=incidentPan(De.p,De.enemy)
    }
    const [offset,duration]=incidentLines[key]
    const pa=key==='pa',bus=pa?'announcement':'speaker',now=ctx.currentTime
    const last=this[bus]
    if(last){
      last.gain.gain.cancelScheduledValues(now)
      last.gain.gain.setTargetAtTime(0,now,.009)
      last.source.stop(now+.035)
    }
    const source=ctx.createBufferSource(),gain=ctx.createGain()
    source.buffer=this.dialogue
    const stereo=ctx.createStereoPanner(),tone=ctx.createBiquadFilter()
    tone.frequency.value=pa?3500:13400
    stereo.pan.value=pan*.78
    const level=pa?.61:key==='drop'?1.19:1
    gain.gain.setValueAtTime(0,now)
    gain.gain.linearRampToValueAtTime(level,now+.012)
    gain.gain.setValueAtTime(level,now+duration-.035)
    gain.gain.linearRampToValueAtTime(0,now+duration)
    const send=ctx.createGain()
    send.gain.value=pa?.42:this.inside?.14:.025
    source.connect(tone).connect(gain).connect(stereo).connect(this.buses.voiceLevel)
    stereo.connect(send).connect(this.voiceRoom)
    if(!pa&&this.announcement){
      const paGain=this.announcement.gain.gain
      paGain.cancelScheduledValues(now)
      paGain.setTargetAtTime(.1,now,.02)
      paGain.setTargetAtTime(.61,now+duration,.12)
    }
    this[bus]={source,gain}
    this.track(source,gain,stereo,tone,send)
    source.start(now,offset,duration)
  }
}

// Delta-code consecutive PCM16 samples before deflating so the standalone
// file fits under 100 MiB without resampling or dropping any game assets.
function packEffects(wav){
  const delta=Buffer.from(wav)
  for(let i=wav.length-2;i>44;i-=2)
    delta.writeUInt16LE((wav.readUInt16LE(i)-wav.readUInt16LE(i-2))&65535,i)
  return Buffer.from(zipSync({delta},{mtime:new Date(2000,0,1)})).toString('base64')
}

export function unpackEffects(delta){
  const pcm=new DataView(delta.buffer,delta.byteOffset,delta.byteLength)
  for(let i=46;i<pcm.byteLength;i+=2)
    pcm.setUint16(i,pcm.getUint16(i,true)+pcm.getUint16(i-2,true),true)
  return pcm
}

export function patchAudio(source) {
  const {replace,block,finish}=edit(source)
  const data=name=>readFileSync(new URL(name,import.meta.url),'base64')
  const json=name=>JSON.stringify(JSON.parse(readFileSync(new URL(name,import.meta.url))))
  block('class j0{constructor()', 'function $0(A,e,t)', [
    incidentPan,shotIndoors,unpackEffects,audioRandom,nextTake,gunshot,reloadSounds,incomingSound,footSurface,
    incidentFootfall,incidentStride,playerSteps,incidentStep,roomReturn,peakCurve,
    'const weaponClips = '+json('weapons.json')+';',
    'const incidentLines = '+json('dialogue.json')+';',
    'const effectData="'+packEffects(readFileSync(new URL('weapons.wav',import.meta.url)))+'";',
    'const voiceData="'+data('dialogue.mp3')+'";',
    IncidentAudio
  ].join('\n')+'\n')
  replace('const $n=new j0,','const $n=new IncidentAudio,')
  replace('n.loading=Math.max(0,n.loading-e)',
    'reloadSounds(this.sound,playerKit.gun.id,playerKit.reload,n.loading,e,!n.mag),n.loading=Math.max(0,n.loading-e)')
  replace('t.reloadTime=Math.max(0,t.reloadTime-e)',
    't.reloadTime>0&&reloadSounds(this.sound,t.gunId,sa[t.gunId].reload,t.reloadTime,e,true,s,incidentPan(n,t)),t.reloadTime=Math.max(0,t.reloadTime-e)')
  // Keep camera bob unchanged and measure audible contacts after collisions.
  replace('m=this.p.step;for(let E=0;E<g;E++)this.space.move', 'stepX=n.x,stepZ=n.z;for(let E=0;E<g;E++)this.space.move')
  block('Math.floor(m/Math.PI)!==Math.floor(n.step/Math.PI)&&this.sound.step',';const u=l*.46',
    'playerSteps(this,stepX,stepZ,c,a||t.aim)')
  replace('this.sound.click(),this.sound.sound("noise",.21,2100,320,.79,0,.1),this.sound.sound("sine",.12,635,635,.23)',
    'this.sound.door("latch")')
  replace('n.position.y=i.ground,n.rotation.x=Math.PI/2',
    'n.position.y=i.ground,n.rotation.x=Math.PI/2,this.sound.casing(ut(this.p,n.position),incidentPan(this.p,n.position),this.enemy?.gunId==="m1897")')
  replace('this.drop=null,this.sound.click()','this.drop=null,this.sound.weapon("shut",.26,1.4)')
  replace('sound:!0,difficulty:"Tactical"','sound:!0,voiceLevel:100,effectLevel:84,ambientLevel:80,difficulty:"Tactical"')
  replace('case"sound":return ce("sound",u.sound);',
    'case"sound":return ce("sound",u.sound)+pe("voiceLevel",C("Voices & radio","Voces y radio"),0,100)+pe("effectLevel",C("Effects","Efectos"),0,100)+pe("ambientLevel",C("Ambience","Ambiente"),0,100);')
  block('if(n.foot-=e,n.foot<=0){','}}seekCover(e){','incidentStep(this,n,e)')
  replace('this.sandbox?.update(this),this.civilians(e);',
    'this.sandbox?.update(this),this.civilians(e);if(this.enemy?.root.visible)incidentStep(this,this.enemy,e,true);')
  replace('this.lastRadio=1.6;let r=0;', 'this.lastRadio=1.6;this.sound.say("move");let r=0;')
  return finish()
}
