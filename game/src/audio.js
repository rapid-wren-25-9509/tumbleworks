// WebAudio synth sounds only — no audio files. Every effect is a short
// oscillator or filtered-noise burst, created on first user gesture.

export class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
  }

  /** Call from any user gesture; browsers need a gesture before audio runs. */
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.22;
      this.master.connect(this.ctx.destination);
    } catch {
      this.ctx = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  _tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  _noise(dur, vol, lowFreq) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowFreq;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t0);
  }

  /** A wooden thunk when a part is placed. */
  place() { this._tone(140, 0.09, 'sine', 0.5, 70); this._noise(0.05, 0.25, 900); }

  /** A click when the toolbar selection changes. */
  click() { this._tone(660, 0.05, 'square', 0.12); }

  /** A soft pop when a part is deleted. */
  remove() { this._tone(320, 0.08, 'sine', 0.3, 140); }

  /** A thud when the wrecking ball lands a hit; `hard` scales with impact. */
  thud(hard) {
    const v = Math.min(1, 0.35 + hard * 0.6);
    this._tone(90, 0.16, 'sine', v, 45);
    this._noise(0.12, v * 0.5, 500);
  }

  /** A crash burst when parts collide hard during the test. */
  crash(hard) {
    const v = Math.min(0.9, 0.25 + hard * 0.5);
    this._noise(0.28, v, 1400);
    this._tone(70, 0.2, 'sine', v * 0.7, 40);
  }

  /** A balloon pop. */
  pop() { this._tone(900, 0.07, 'square', 0.25, 180); this._noise(0.06, 0.3, 3000); }

  /** A bomb explosion: deep boom plus noise. */
  boom() {
    this._tone(55, 0.5, 'sine', 0.9, 28);
    this._noise(0.5, 0.8, 800);
  }

  /** A short whoosh as the ball swings in. */
  whoosh() { this._noise(0.35, 0.25, 1200); }

  /** A three-note win fanfare. */
  fanfare() {
    [523, 659, 784, 1047].forEach((f, i) => {
      setTimeout(() => this._tone(f, 0.22, 'triangle', 0.35), i * 110);
    });
  }

  /** A two-note sad trombone for a total collapse. */
  sadTrombone() {
    [330, 262, 196].forEach((f, i) => {
      setTimeout(() => this._tone(f, 0.3, 'sawtooth', 0.12), i * 170);
    });
  }
}
