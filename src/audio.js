/**
 * Zero-dependency Web Audio API synthesized sound effects for Get Evie.
 */
export class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.noiseBuffer = null;
    try {
      this.muted = localStorage.getItem('getEvie_muted') === '1';
    } catch {
      this.muted = false;
    }
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this._createNoiseBuffer();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    try {
      localStorage.setItem('getEvie_muted', this.muted ? '1' : '0');
    } catch {
      // ignore storage failure
    }
    return this.muted;
  }

  _createNoiseBuffer() {
    if (!this.ctx) return;
    const length = this.ctx.sampleRate * 1.0;
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  _canPlay() {
    return !this.muted && this.ctx && this.ctx.state === 'running';
  }

  /** Juicy mud puddle splash! intensity: 0.5 (small) -> 1.4 (giant pit) */
  splash(intensity = 1) {
    if (!this._canPlay()) return;
    const t = this.ctx.currentTime;
    const dur = 0.22 + intensity * 0.12;

    // Squelchy filtered noise burst
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(520 + intensity * 260, t);
      filter.frequency.exponentialRampToValueAtTime(160, t + dur);
      filter.Q.value = 1.6;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(Math.min(0.32, 0.16 * intensity), t + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

      src.connect(filter).connect(gain).connect(this.ctx.destination);
      src.start(t);
      src.stop(t + dur + 0.02);
    }

    // Bubbly cartoon ploop
    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220 + intensity * 70, t);
    osc.frequency.exponentialRampToValueAtTime(480 + intensity * 90, t + 0.07);
    osc.frequency.exponentialRampToValueAtTime(130, t + 0.18);
    og.gain.setValueAtTime(0.14 * Math.min(1.2, intensity), t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.19);
    osc.connect(og).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.2);
  }

  /** Cheerful playful doodle bark */
  bark() {
    if (!this._canPlay()) return;
    const t = this.ctx.currentTime;
    [0, 0.11].forEach((offset, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const base = idx === 0 ? 340 : 410;
      osc.frequency.setValueAtTime(base, t + offset);
      osc.frequency.exponentialRampToValueAtTime(base * 1.48, t + offset + 0.035);
      osc.frequency.exponentialRampToValueAtTime(base * 0.72, t + offset + 0.09);

      gain.gain.setValueAtTime(0.001, t + offset);
      gain.gain.linearRampToValueAtTime(0.15, t + offset + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.095);

      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t + offset);
      osc.stop(t + offset + 0.1);
    });
  }

  /** Zoomie Dash zip! */
  zoomie() {
    if (!this._canPlay()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1400;

    osc.frequency.setValueAtTime(240, t);
    osc.frequency.exponentialRampToValueAtTime(920, t + 0.17);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.11, t + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);

    osc.connect(filter).connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.24);
  }

  /** Vigorous wet dog Mud Shake spray */
  mudShake() {
    if (!this._canPlay()) return;
    const t = this.ctx.currentTime;
    for (let i = 0; i < 4; i++) {
      const o = i * 0.065;
      if (this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 600 + i * 180;
        filter.Q.value = 2.2;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.18, t + o);
        g.gain.exponentialRampToValueAtTime(0.001, t + o + 0.07);
        src.connect(filter).connect(g).connect(this.ctx.destination);
        src.start(t + o);
        src.stop(t + o + 0.08);
      }
    }
    this.splash(1.25);
  }

  /** Towel Lunge whoosh */
  towelLunge() {
    if (!this._canPlay()) return;
    const t = this.ctx.currentTime;
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(900, t);
      filter.frequency.exponentialRampToValueAtTime(260, t + 0.16);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.16, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      src.connect(filter).connect(gain).connect(this.ctx.destination);
      src.start(t);
      src.stop(t + 0.19);
    }
  }

  /** Successful towel wipe clean */
  wipeClean() {
    if (!this._canPlay()) return;
    const t = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t + i * 0.055);
      g.gain.setValueAtTime(0.001, t + i * 0.055);
      g.gain.linearRampToValueAtTime(0.13, t + i * 0.055 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.055 + 0.14);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(t + i * 0.055);
      osc.stop(t + i * 0.055 + 0.15);
    });
  }

  /** Treat toss whistle */
  treatToss() {
    if (!this._canPlay()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, t);
    osc.frequency.exponentialRampToValueAtTime(760, t + 0.11);
    osc.frequency.exponentialRampToValueAtTime(520, t + 0.22);
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.23);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.24);
  }

  /** Jesse escalating frustration grumble / steam whistle (stage 1..4) */
  frustration(stage = 2) {
    if (!this._canPlay()) return;
    const t = this.ctx.currentTime;
    if (stage >= 3) {
      // Cartoon teapot steam whistle!
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(780, t);
      osc.frequency.exponentialRampToValueAtTime(1280, t + 0.26);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.1, t + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.36);
    } else {
      // Cartoon annoyed grumble
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 480;
      osc.frequency.setValueAtTime(175, t);
      osc.frequency.linearRampToValueAtTime(135, t + 0.12);
      osc.frequency.linearRampToValueAtTime(160, t + 0.2);
      g.gain.setValueAtTime(0.09, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(filter).connect(g).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.25);
    }
  }

  /** Comical cartoon knee-twang + ouch for Jesse's "Ow my peg!" */
  owMyPeg() {
    if (!this._canPlay()) return;
    const t = this.ctx.currentTime;

    // Quick knee spring twang
    const twang = this.ctx.createOscillator();
    const tg = this.ctx.createGain();
    twang.type = 'sawtooth';
    twang.frequency.setValueAtTime(320, t);
    twang.frequency.exponentialRampToValueAtTime(140, t + 0.09);
    twang.frequency.exponentialRampToValueAtTime(240, t + 0.14);
    tg.gain.setValueAtTime(0.09, t);
    tg.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    twang.connect(tg).connect(this.ctx.destination);
    twang.start(t);
    twang.stop(t + 0.18);

    // Expressive cartoon "Owww!" pitch bend
    const ouch = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    ouch.type = 'triangle';
    ouch.frequency.setValueAtTime(420, t + 0.08);
    ouch.frequency.exponentialRampToValueAtTime(260, t + 0.34);
    og.gain.setValueAtTime(0.001, t + 0.08);
    og.gain.linearRampToValueAtTime(0.14, t + 0.12);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
    ouch.connect(og).connect(this.ctx.destination);
    ouch.start(t + 0.08);
    ouch.stop(t + 0.38);
  }

  /** Turbo pickup chime */
  powerup() {
    if (!this._canPlay()) return;
    const t = this.ctx.currentTime;
    [587.3, 783.99, 1046.5].forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t + i * 0.05);
      g.gain.setValueAtTime(0.12, t + i * 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.05 + 0.14);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(t + i * 0.05);
      osc.stop(t + i * 0.05 + 0.16);
    });
  }

  /** Meltdown fanfare (dramatic steam + trombone-ish cascade) */
  meltdown() {
    if (!this._canPlay()) return;
    const t = this.ctx.currentTime;
    // Steam whistle peak
    const w = this.ctx.createOscillator();
    const wg = this.ctx.createGain();
    w.type = 'sine';
    w.frequency.setValueAtTime(720, t);
    w.frequency.exponentialRampToValueAtTime(1520, t + 0.45);
    wg.gain.setValueAtTime(0.12, t);
    wg.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
    w.connect(wg).connect(this.ctx.destination);
    w.start(t);
    w.stop(t + 0.58);

    // Cheerful chaos chord
    [392, 493.88, 587.33, 783.99].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t + 0.15 + i * 0.07);
      g.gain.setValueAtTime(0.12, t + 0.15 + i * 0.07);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.72);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(t + 0.15 + i * 0.07);
      osc.stop(t + 0.75);
    });
  }

  /** Clean victory fanfare */
  victory() {
    if (!this._canPlay()) return;
    const t = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t + i * 0.09);
      g.gain.setValueAtTime(0.14, t + i * 0.09);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.09 + 0.35);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(t + i * 0.09);
      osc.stop(t + i * 0.09 + 0.36);
    });
  }

  countdownTick(urgent = false) {
    if (!this._canPlay()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = urgent ? 880 : 620;
    g.gain.setValueAtTime(0.08, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.08);
  }

  buttonTap() {
    if (!this._canPlay()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(680, t + 0.045);
    g.gain.setValueAtTime(0.08, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.055);
  }
}
