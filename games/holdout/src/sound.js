// Synthetic audio, generated once per sample rate. No network requests.
let context, master, noise, filter
export function unlock() {
  if (!window.AudioContext) return
  if (!context) {
    context = new AudioContext()
    master = context.createGain()
    const limiter = context.createDynamicsCompressor()
    master.connect(limiter)
    limiter.connect(context.destination)
    noise = context.createBuffer(1, context.sampleRate, context.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    filter = context.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 14000
    filter.connect(master)
  }
  if (context.state === 'suspended') context.resume()
}
export function volume(v) {
  if (master) master.gain.value = v
}
function pulse(frequency, duration, amp, delay = 0, kind = 'noise', pan = 0) {
  if (!context || !master.gain.value) return
  const t = context.currentTime + delay,
    env = context.createGain()
  let src
  if (kind === 'noise') {
    src = context.createBufferSource()
    src.buffer = noise
    const b = context.createBiquadFilter()
    b.type = 'lowpass'
    b.frequency.value = frequency
    src.connect(b)
    b.connect(env)
  } else {
    src = context.createOscillator()
    src.type = kind
    src.frequency.setValueAtTime(frequency, t)
    src.frequency.exponentialRampToValueAtTime(frequency * 0.37, t + duration)
    src.connect(env)
  }
  env.gain.setValueAtTime(amp, t)
  env.gain.exponentialRampToValueAtTime(0.0001, t + duration)
  if (pan) {
    const p = context.createStereoPanner()
    p.pan.value = pan
    env.connect(p)
    p.connect(filter)
  } else env.connect(filter)
  src.start(t, kind === 'noise' ? Math.random() * 0.25 : 0)
  src.stop(t + duration)
}
export function shot(g, v = 1, pan = 0) {
  const quiet = g.muzzle === 2,
    loud = v * (quiet ? 0.29 : g.muzzle === 1 ? 1.17 : 1)
  const mass = g.power / 50 + (g.pellets > 1 ? 1.1 : 0)
  pulse(quiet ? 1550 : 9400, 0.19, loud * 1.5, 0, 'noise', pan)
  pulse(quiet ? 420 : 860, 0.43, loud * 1.04, 0.006, 'noise', pan)
  pulse(156 - mass * 31, 0.26, loud * 0.87, 0.002, 'triangle', pan)
  pulse(2000, 0.41, loud * 0.27, 0.073, 'noise', -pan)
  pulse(4100, 0.048, v * 0.23, 0.062, 'noise', pan)
  pulse(1550, 0.15, v * 0.023, 0.29, 'sine', 0.41)
}
export function click() {
  pulse(1900, 0.052, 0.19)
  pulse(590, 0.065, 0.1, 0.016, 'sine')
}
export function clack() {
  pulse(3300, 0.083, 0.38)
  pulse(632, 0.127, 0.51, 0.038)
  pulse(6400, 0.065, 0.19, 0.102)
}
export function step() {
  pulse(390, 0.22, 0.42)
  pulse(1500, 0.11, 0.044, 0.04)
}
export function hit() {
  pulse(270, 0.16, 0.61, 0, 'triangle')
  pulse(1600, 0.085, 0.32)
}
export function hurt() {
  pulse(77, 0.56, 0.55, 0, 'sine')
  pulse(605, 0.33, 0.39)
}
