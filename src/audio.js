// 程序化音效与爵士风 BGM（无外部音频文件）
export class Sfx {
  constructor() { this.ctx = null; this.musicOn = true; }
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    this.ctx = new AC(); this.out = this.ctx.createGain(); this.out.gain.value = 0.5; this.out.connect(this.ctx.destination);
    this.mg = this.ctx.createGain(); this.mg.gain.value = this.musicOn ? 0.5 : 0; this.mg.connect(this.out);
    const n = this.ctx.sampleRate * 0.2, b = this.ctx.createBuffer(1, n, this.ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; this.noise = b;
    this.beat = 0; this.next = this.ctx.currentTime + 0.1; setInterval(() => this.schedule(), 90);
  }
  setMusic(on) { this.musicOn = on; if (this.mg) this.mg.gain.setTargetAtTime(on ? 0.5 : 0, this.ctx.currentTime, 0.2); }
  tone(f, t, dur, type = 'triangle', vol = 0.2, dest) {
    if (!this.ctx) return; const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g); g.connect(dest || this.out); o.start(t); o.stop(t + dur + 0.02);
  }
  hat(t, vol, dur = 0.04) {
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(), f = this.ctx.createBiquadFilter(); s.buffer = this.noise; f.type = 'highpass'; f.frequency.value = 7000;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); s.connect(f); f.connect(g); g.connect(this.mg); s.start(t); s.stop(t + dur + 0.01);
  }
  schedule() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const spb = 60 / 92 / 2, M = n => 440 * Math.pow(2, (n - 69) / 12);
    const prog = [[50, [60, 64, 65, 69]], [43, [59, 62, 65, 69]], [48, [59, 62, 64, 67]], [45, [61, 64, 67, 72]]];
    const mel = [69, 0, 72, 74, 0, 72, 69, 0, 67, 0, 69, 0, 64, 0, 0, 0, 65, 0, 69, 72, 0, 74, 76, 0, 74, 0, 72, 0, 69, 0, 0, 0];
    if (this.next < this.ctx.currentTime - 0.5) this.next = this.ctx.currentTime + 0.05;
    while (this.next < this.ctx.currentTime + 0.25) {
      const b = this.beat, t = this.next + (b % 2 ? spb * 0.16 : 0), bar = Math.floor(b / 8) % 4, st = b % 8, [root, ch] = prog[bar];
      if (st === 0 || st === 3 || st === 5) for (const n of ch) this.tone(M(n), t, st === 0 ? 0.9 : 0.35, 'triangle', 0.045, this.mg);
      if (st === 0 || st === 4) this.tone(M(root - 12), t, 0.5, 'sine', 0.2, this.mg); else if (st === 3 || st === 6 || st === 7) this.tone(M(root - 12 + [0, 7, 10][st % 3]), t, 0.25, 'sine', 0.14, this.mg);
      this.hat(t, st % 2 ? 0.035 : 0.06); if (st === 2 || st === 6) this.hat(t, 0.09, 0.12);
      const m = mel[(Math.floor(b / 8) % 4) * 8 + st]; if (m && Math.floor(b / 32) % 2) this.tone(M(m + 12), t, 0.3, 'sine', 0.05, this.mg);
      this.beat++; this.next += spb;
    }
  }
  now() { return this.ctx ? this.ctx.currentTime : 0; }
  blip() { this.tone(880, this.now(), 0.04, 'square', 0.03); }
  click() { this.tone(520, this.now(), 0.07, 'square', 0.06); this.tone(1040, this.now() + 0.04, 0.08, 'square', 0.05); }
  swish() { if (!this.ctx) return; const t = this.now(), s = this.ctx.createBufferSource(), g = this.ctx.createGain(), f = this.ctx.createBiquadFilter(); s.buffer = this.noise; f.type = 'bandpass'; f.Q.value = 1.2; f.frequency.setValueAtTime(500, t); f.frequency.exponentialRampToValueAtTime(5000, t + 0.18); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.22, t + 0.05); g.gain.exponentialRampToValueAtTime(0.001, t + 0.2); s.connect(f); f.connect(g); g.connect(this.out); s.start(t); s.stop(t + 0.2); }
  deny() { this.tone(160, this.now(), 0.18, 'sawtooth', 0.08); }
  up() { [660, 880, 1320].forEach((f, i) => this.tone(f, this.now() + i * 0.07, 0.18, 'triangle', 0.12)); }
  fanfare() { [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, this.now() + i * 0.09, 0.35, 'square', 0.07)); }
  step() { if (!this.ctx) return; const s = this.ctx.createBufferSource(), g = this.ctx.createGain(), f = this.ctx.createBiquadFilter(); s.buffer = this.noise; f.type = 'lowpass'; f.frequency.value = 500; g.gain.setValueAtTime(0.1, this.now()); g.gain.exponentialRampToValueAtTime(0.001, this.now() + 0.07); s.connect(f); f.connect(g); g.connect(this.out); s.start(); s.stop(this.now() + 0.08); }
}
