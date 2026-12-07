// Lantern League — every sound is synthesized with WebAudio: no audio
// files, no network. A kick thump, a pass tick, the referee's whistle,
// and a crowd that swells when the ball crosses the line.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.cheerGain = null;
  }

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      // A looping crowd bed, very quiet, so the stadium never feels dead.
      const len = this.ctx.sampleRate * 2;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * 0.35;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 480;
      filter.Q.value = 0.6;
      this.cheerGain = this.ctx.createGain();
      this.cheerGain.gain.value = 0.012;
      src.connect(filter).connect(this.cheerGain).connect(this.ctx.destination);
      src.start();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.cheerGain) this.cheerGain.gain.value = muted ? 0 : 0.012;
  }

  // Short filtered noise burst: the thump of a boot on the ball.
  kick(power = 1) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, t);
    osc.frequency.exponentialRampToValueAtTime(55, t + 0.09);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.5 * power, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.13);
  }

  // A light tick for a pass.
  pass() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(660, t);
    osc.frequency.exponentialRampToValueAtTime(440, t + 0.05);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.16, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.07);
  }

  // The referee's whistle: a piercing two-tone peep. `blasts` peeps.
  whistle(blasts = 1) {
    if (!this.ctx || this.muted) return;
    for (let i = 0; i < blasts; i++) {
      const t = this.ctx.currentTime + i * 0.32;
      for (const f of [2350, 2480]) {
        const osc = this.ctx.createOscillator();
        osc.type = 'square';
        osc.frequency.value = f;
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.09, t + 0.02);
        gain.gain.setValueAtTime(0.09, t + 0.2);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.27);
        osc.connect(gain).connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + 0.28);
      }
    }
  }

  // The crowd erupts: the bed swells, then settles back down.
  cheer() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    this.cheerGain.gain.cancelScheduledValues(t);
    this.cheerGain.gain.setValueAtTime(this.cheerGain.gain.value, t);
    this.cheerGain.gain.linearRampToValueAtTime(0.16, t + 0.25);
    this.cheerGain.gain.exponentialRampToValueAtTime(0.012, t + 2.6);
  }
}
