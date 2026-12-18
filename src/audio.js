class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  playTone(freq, duration, type = "square", volume = 0.08, slideTo = null) {
    if (this.muted) return;
    this.ensureContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    }

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  dash() {
    this.playTone(320, 0.14, "sawtooth", 0.07, 110);
  }

  rotate() {
    this.playTone(220, 0.06, "triangle", 0.07, 330);
  }

  pumpActivate() {
    this.playTone(180, 0.16, "square", 0.06, 440);
  }

  pickup() {
    this.playTone(440, 0.08, "sine", 0.08, 660);
  }

  deliver() {
    this.playTone(523.25, 0.1, "triangle", 0.09, 783.99);
    setTimeout(() => this.playTone(783.99, 0.14, "triangle", 0.08, 1046.5), 70);
  }

  hit() {
    this.playTone(140, 0.22, "sawtooth", 0.1, 45);
  }

  levelClear() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      setTimeout(() => this.playTone(n, 0.16, "triangle", 0.09), i * 85);
    });
  }
}

export const sfx = new SoundEngine();
