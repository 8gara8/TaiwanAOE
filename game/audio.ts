// Tiny WebAudio synth for SFX. No assets required.

type Sfx = "select" | "build" | "attack" | "explosion" | "train" | "error";

export class Audio {
  private ctx: AudioContext | null = null;
  private muted = false;

  private ensure(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
    return this.ctx;
  }

  setMuted(m: boolean) {
    this.muted = m;
  }

  isMuted() {
    return this.muted;
  }

  // Unlock audio on a user gesture.
  resume() {
    this.ensure();
  }

  private beep(
    freq: number,
    dur: number,
    type: OscillatorType,
    gain: number,
    slideTo?: number,
  ) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(gain, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  play(sfx: Sfx) {
    switch (sfx) {
      case "select":
        this.beep(660, 0.06, "square", 0.05);
        break;
      case "build":
        this.beep(440, 0.12, "triangle", 0.06, 880);
        break;
      case "train":
        this.beep(520, 0.1, "sine", 0.06, 720);
        break;
      case "attack":
        this.beep(180, 0.05, "sawtooth", 0.05);
        break;
      case "explosion":
        this.beep(90, 0.25, "sawtooth", 0.09, 40);
        break;
      case "error":
        this.beep(160, 0.12, "square", 0.05, 110);
        break;
    }
  }
}
