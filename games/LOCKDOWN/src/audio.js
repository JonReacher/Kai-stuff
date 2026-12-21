import {sounds} from './assets.js'
export class Sound{
 constructor(){this.enabled=true;this.buffers={};this.voices=new Set()}
 start(){
  if(!this.ctx){
   const ctx=this.ctx=new AudioContext()
   this.master=ctx.createGain();this.master.connect(ctx.destination)
   this.echo=ctx.createConvolver()
   const ir=ctx.createBuffer(2,ctx.sampleRate*1.8,ctx.sampleRate)
   for(let i=0;i<2;i++){
    const data=ir.getChannelData(i)
    for(let j=0;j<data.length;j++)data[j]=(Math.random()*2-1)*Math.pow(1-j/data.length,4)
   }
   this.echo.buffer=ir
   this.echo.connect(this.master)
   this.noise=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate)
   let d=this.noise.getChannelData(0)
   for(let j=0;j<d.length;j++)d[j]=Math.random()*2-1
   let ambient=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain()
   ambient.buffer=this.noise;ambient.loop=true;filter.frequency.value=220
   gain.gain.value=.25;ambient.connect(filter).connect(gain).connect(this.master);ambient.start()
  }
  this.ctx.resume();this.set(this.enabled)
 }
 async decode(){
  await Promise.all(Object.entries(sounds).map(async ([k,v])=>{
   try{this.buffers[k]=await this.ctx.decodeAudioData(v.buffer.slice(v.byteOffset,v.byteOffset+v.byteLength))}catch{}
  }))
 }
 reset(){
  for(const source of this.voices){source.stop();source.onended?.()}
 }
 set(on){this.enabled=on;if(this.ctx)this.master.gain.setTargetAtTime(on?.68:0,this.ctx.currentTime,.025)}
 sound(type,level,freq,end,duration,pan=0,delay=0,echo=.11){
  if(!this.ctx||!this.enabled)return
  let c=this.ctx,start=c.currentTime+delay,noise=type==='noise',file=this.buffers[type]
  const src=noise||file?c.createBufferSource():c.createOscillator(), gain=c.createGain(),stereo=c.createStereoPanner()
  stereo.pan.value=pan
  let f
  if(noise||file){
   src.buffer=file||this.noise
   if(file)src.playbackRate.value=.95+Math.random()*.12
   f=c.createBiquadFilter();f.type='lowpass';src.connect(f);f.connect(gain)
  }else{src.type=type;src.connect(gain);f=src}
  f.frequency.setValueAtTime(freq,start);f.frequency.exponentialRampToValueAtTime(end,start+duration)
  gain.gain.setValueAtTime(.001,start);gain.gain.linearRampToValueAtTime(level,start+.007);gain.gain.exponentialRampToValueAtTime(.0001,start+duration)
  const send=c.createGain();send.gain.value=echo
  gain.connect(stereo);stereo.connect(this.master);stereo.connect(send).connect(this.echo)
  this.voices.add(src)
  src.onended=()=>{
   src.onended=null;this.voices.delete(src)
   src.disconnect();gain.disconnect();stereo.disconnect();send.disconnect()
   if(f!==src)f.disconnect()
  }
  src.start(start);src.stop(start+duration+.05)
 }
 step(surface,level,pan=0){
  const name=surface+(1+Math.floor(Math.random()*5))
  this.sound(this.buffers[name]?name:'noise',level,7500,1100,.88,pan)
 }
 shot(dist=0,pan=0){
  const k=1/(1+dist*.047)
  this.sound('noise',1.55*k,11000*k,285,.49,pan,0,.56)
  this.sound('sine',1.3*k,162,34,.31,pan,0,.52)
  this.sound('noise',.69*k,2700,100,.86,pan,.052,.62)
  this.sound('noise',.32*k,9000*k,100,.45,-pan,.14,.48)
 }
 click(delay=0){
  this.sound('noise',.28,6500,840,.127,0,delay)
  this.sound('triangle',.18,540,144,.095,0,delay)
 }
 radio(){
  this.sound('noise',.09,5200,3600,.25)
  this.sound('sine',.08,1200,1190,.13,0,.05)
  this.sound('sine',.06,890,889,.14,0,.14)
 }
}
