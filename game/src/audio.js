// Sound, synthesized live with WebAudio: no audio files, no network.
// A soft thrust hum while burning, a ping while scanning, a chime on discovery.
// Created on the first user gesture; silent until then, and silent in headless runs.

export function createAudio() {
  const audio = {
    ctx: null,
    hum: null,
    humGain: null,
    enabled: false,
    ensure() {
      if (this.ctx) return;
      try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        this.ctx = new Ctx();
        this.enabled = true;
      } catch {
        this.ctx = null;
      }
    },
    resume() {
      this.ensure();
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    },
    setThrust(on) {
      if (!this.ctx || !this.enabled) return;
      try {
        if (on && !this.hum) {
          const osc = this.ctx.createOscillator();
          osc.type = 'sawtooth';
          osc.frequency.value = 52;
          const gain = this.ctx.createGain();
          gain.gain.value = 0.0;
          const filter = this.ctx.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.value = 320;
          osc.connect(filter);
          filter.connect(gain);
          gain.connect(this.ctx.destination);
          osc.start();
          gain.gain.linearRampToValueAtTime(0.05, this.ctx.currentTime + 0.1);
          this.hum = osc;
          this.humGain = gain;
        } else if (!on && this.hum) {
          const osc = this.hum;
          const gain = this.humGain;
          gain.gain.linearRampToValueAtTime(0.0, this.ctx.currentTime + 0.12);
          window.setTimeout(() => {
            try { osc.stop(); } catch { /* already stopped */ }
          }, 200);
          this.hum = null;
          this.humGain = null;
        }
      } catch { /* audio is decoration; never break the game */ }
    },
    blip(freq, seconds, type = 'sine', volume = 0.08) {
      if (!this.ctx || !this.enabled) return;
      try {
        const osc = this.ctx.createOscillator();
        osc.type = type;
        osc.frequency.value = freq;
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(volume, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + seconds);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + seconds);
      } catch { /* decoration only */ }
    },
    scanTick() { this.blip(880, 0.12, 'sine', 0.04); },
    discovered() {
      this.blip(523, 0.18, 'sine', 0.09);
      window.setTimeout(() => this.blip(784, 0.28, 'sine', 0.09), 120);
    },
    warning() { this.blip(196, 0.25, 'square', 0.05); },
  };
  window.addEventListener('pointerdown', () => audio.resume(), { once: true });
  window.addEventListener('keydown', () => audio.resume(), { once: true });
  return audio;
}
