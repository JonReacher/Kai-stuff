// All voices are synthesized locally. A shared scale keeps train and passenger
// events in key with the slower, independently scheduled ambient layer.
const scale = [0, 2, 4, 7, 9];
const note = (i) => 146.8324 * 2 ** (Math.floor(i / 5) + scale[((i % 5) + 5) % 5] / 12);

export class Sound {
  constructor(prefs) {
    this.prefs = prefs;
    this.ctx = null;
    this.limits = {};
    this.live = false;
    this.step = 0;
    this.next = 0;
    this.voices = 0;
  }
  unlock() {
    if (!this.ctx) {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return;
      try {
        const c = (this.ctx = new Context());
        const master = c.createDynamicsCompressor();
        master.threshold.value = -16;
        master.ratio.value = 5;
        master.connect(c.destination);
        this.effects = c.createGain();
        this.bed = c.createGain();
        this.effects.connect(master);
        this.bed.connect(master);
        // A filtered stereo echo gives each little bell a soft tail.
        const delay = c.createDelay(2),
          filter = c.createBiquadFilter(),
          send = c.createGain();
        delay.delayTime.value = 0.334;
        filter.frequency.value = 1700;
        send.gain.value = 0.165;
        this.effects.connect(send);
        this.bed.connect(send);
        send.connect(delay).connect(filter).connect(master);
        filter.connect(send);
        const buffer = c.createBuffer(1, Math.floor(c.sampleRate * 0.22), c.sampleRate);
        const samples = buffer.getChannelData(0);
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
        this.noise = buffer;
        this.apply();
      } catch {
        this.ctx = null;
        return;
      }
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }
  apply() {
    const c = this.ctx,
      p = this.prefs;
    if (!c) return;
    this.effects.gain.setTargetAtTime(p.muted ? 0 : p.sound, c.currentTime, 0.025);
    this.bed.gain.setTargetAtTime(p.muted || !this.live ? 0 : p.music, c.currentTime, 0.09);
  }
  playing(value) {
    if (this.live === value) return;
    this.live = value;
    this.next = 0;
    this.apply();
  }
  hide() {
    this.playing(false);
    this.ctx?.suspend().catch(() => {});
  }
  tone(index, volume, duration, offset = 0, type = 'sine', music = false, attack = 0.014, detune = 0) {
    const c = this.ctx;
    if (!c || this.voices >= 38 || this.prefs.muted || !(music ? this.prefs.music : this.prefs.sound)) return;
    const start = c.currentTime + offset,
      stop = start + duration;
    const voice = c.createOscillator(),
      amp = c.createGain();
    voice.type = type;
    voice.frequency.value = note(index);
    voice.detune.value = detune;
    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.exponentialRampToValueAtTime(volume, start + attack);
    amp.gain.exponentialRampToValueAtTime(0.0001, stop);
    voice.connect(amp).connect(music ? this.bed : this.effects);
    voice.start(start);
    voice.stop(stop + 0.02);
    this.voices++;
    voice.onended = () => {
      voice.disconnect();
      amp.disconnect();
      this.voices--;
    };
  }
  brush(volume, music = false) {
    const c = this.ctx;
    if (!c || this.voices >= 32) return;
    const src = c.createBufferSource(),
      f = c.createBiquadFilter(),
      g = c.createGain();
    f.type = 'bandpass';
    f.frequency.value = music ? 2500 : 850;
    src.buffer = this.noise;
    g.gain.setValueAtTime(volume, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.2);
    src
      .connect(f)
      .connect(g)
      .connect(music ? this.bed : this.effects);
    src.start();
  }
  event(name, data = {}) {
    const c = this.ctx;
    if (!c || c.state !== 'running' || this.prefs.muted || !this.prefs.sound) return;
    const throttle = { arrival: 0.29, pickup: 0.14, delivery: 0.15, warning: 3, ui: 0.05, wait: 0.6 };
    if ((this.limits[name] ?? -10) + (throttle[name] ?? 0.09) > c.currentTime) return;
    this.limits[name] = c.currentTime;
    const type = (data.station?.type ?? 0) % 5;
    switch (name) {
      case 'arrival':
        this.brush(0.094);
        this.tone(type, 0.045, 0.36);
        break;
      case 'pickup':
        this.tone(5 + (data.riders[0].dest % 5), 0.059, 0.255);
        break;
      case 'delivery':
        this.tone(type + 7, 0.091, 0.895);
        this.tone(type + 10, 0.042, 0.56, 0.09);
        break;
      case 'edit':
        this.tone(2, 0.1, 0.68, 0, 'triangle');
        this.tone(5 + ((data.slot ?? 0) % 4), 0.085, 0.74, 0.09);
        break;
      case 'station':
        this.tone(type + 2, 0.077, 0.85);
        this.tone(type + 5, 0.078, 1.55, 0.14);
        this.tone(type + 7, 0.052, 1.46, 0.21);
        break;
      case 'award':
        for (let i = 0; i < 4; i++) this.tone(3 + 2 * i, 0.105, 1.7, 0.14 * i);
        break;
      case 'warning':
        this.tone(2, 0.095, 0.62, 0, 'triangle');
        this.tone(1, 0.089, 0.8, 0.33, 'triangle');
        break;
      case 'failure':
        this.tone(0, 0.125, 2.2);
        this.tone(-2, 0.11, 2.4, 0.3);
        this.tone(-5, 0.14, 3.0, 0.57);
        break;
      case 'select':
      case 'fleet':
        this.tone(8, 0.074, 0.48);
        this.tone(5, 0.047, 0.65, 0.075);
        break;
      case 'ui':
        this.tone(6, 0.044, 0.19, 0, 'sine', false, 0.005);
        break;
    }
  }
  music(game) {
    const c = this.ctx;
    if (
      !c ||
      c.state !== 'running' ||
      !this.live ||
      !this.prefs.music ||
      this.prefs.muted ||
      c.currentTime < this.next
    )
      return;
    const intensity = Math.min(1, game.s.trains.length / 9);
    const beat = this.step++ % 32;
    this.next = c.currentTime + 0.84 - intensity * 0.17;
    const root = [0, 3, 1, 4][Math.floor(beat / 8)];
    if (beat % 8 === 0) {
      this.tone(root - 5, 0.13, 8.4, 0, 'sine', true, 1.15, -3);
      this.tone(root, 0.068, 7.7, 0.12, 'sine', true, 1.43, 4);
      this.tone(root + 3, 0.04, 7.1, 0.2, 'triangle', true, 1.8);
    }
    if (beat % 4 === 2 || (intensity > 0.3 && beat % 4 === 0)) {
      this.tone(root + 3 + ((game.s.score + beat) % 5), 0.052, 2.4, 0.04, 'sine', true, 0.08);
    }
    if (intensity > 0.48 && beat % 4 === 3) this.brush(0.062, true);
    if (intensity > 0.63 && beat % 2 === 0) this.tone(root - 3, 0.054, 0.43, 0, 'sine', true, 0.03);
  }
}
